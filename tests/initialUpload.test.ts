import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import { earlierDay } from "../lib/photoCapture";
import { startInitialUpload, takeInitialUpload, uploadInputs, type UploadInput } from "../components/vault/initialUpload";

const photos = () => [10, 11, 2, 1, 3, 4].map(n =>
  new File(["scan"], `scan_${n}.jpg`, { type: "image/jpeg" }));

function browser(t: TestContext) {
  const requests: Upload[] = [];
  const timers: (() => void)[] = [];
  const discarded: string[] = [];
  class Upload {
    body!: FormData;
    status = 0;
    response: { staged: boolean; dateTaken?: string | null } = { staged: true };
    upload: { onprogress: (event: object) => void } = { onprogress() {} };
    onloadend!: () => void;
    aborted = false;
    open(method: string, path: string) {
      assert.equal(method, "POST");
      assert.equal(path, "/api/upload/stage");
    }
    send(body: FormData) { this.body = body; requests.push(this); }
    abort() { this.aborted = true; this.onloadend(); }
    async finish(status = 200) { this.status = status; this.onloadend(); await setImmediate(); }
  }
  Object.defineProperty(globalThis, "XMLHttpRequest", { configurable: true, value: Upload });
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    setTimeout: (fn: () => void) => timers.push(fn),
  } });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "XMLHttpRequest");
    Reflect.deleteProperty(globalThis, "window");
  });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (options.method === "DELETE" && options.keepalive) discarded.push(url);
    return new Response(null, { status: 204 });
  });
  return { requests, discarded, expire: () => timers.forEach(fn => fn()) };
}

test("date previews follow capture day and keep the original batch across a handoff", async t => {
  const { requests } = browser(t);
  const previews: (string | null)[] = [];
  const selection = startInitialUpload(photos(), day => previews.push(earlierDay(previews.at(-1) ?? null, day)));
  for (const [i, day] of [[2, null], [1, "2025-01-01"], [0, "2024-02-29"], [3, "2026-01-02"]] as const) {
    requests[i].response.dateTaken = day;
    await requests[i].finish();
  }
  assert.deepEqual(previews, [null, "2025-01-01", "2024-02-29", "2024-02-29"]);
  selection.handOff("collection", []);
  const batch = takeInitialUpload("collection");
  assert.ok(batch && batch.items.every(item => item.batchId === batch.batchId));
  const extra = uploadInputs(photos());
  assert.notEqual(extra[0].batchId, batch.batchId);
  assert.ok(extra.every(item => item.batchId === extra[0].batchId));
  for (const request of requests.slice(4)) await request.finish();
  assert.equal(previews.length, 4);
});

test("early creation hands off existing requests once, keeping filename slots and late completions", async t => {
  const { requests, discarded, expire } = browser(t);
  let ready = 0;
  const selection = startInitialUpload([...photos(), new File([], "empty.jpg")], () => ready++);
  assert.deepEqual(requests.map(r => (r.body.get("file") as File).name), ["scan_1.jpg", "scan_2.jpg", "scan_3.jpg"]);
  await requests[1].finish();
  const form = new FormData();
  selection.writeTo(form);
  const attached = String(requests[1].body.get("uploadId"));
  assert.deepEqual(JSON.parse(String(form.get("ready"))), [{ uploadId: attached, orderIndex: 1 }]);
  assert.ok([...form.values()].every(value => typeof value === "string"));
  // The first file finishes while the server action saves the second.
  await requests[0].finish();
  requests[2].upload.onprogress({ lengthComputable: true, loaded: 2, total: 5 });
  selection.handOff("roll", [attached]);
  selection.cancel(); // The new-roll form unmounts.
  assert.equal(takeInitialUpload("unrelated"), undefined);
  const batch = takeInitialUpload("roll");
  assert.ok(batch);
  assert.equal(takeInitialUpload("roll"), undefined);
  assert.equal(batch.batchId, form.get("batchId"));
  assert.deepEqual(batch.items.slice(0, 3).map(item => item.orderIndex), [2, 3, 4]);
  assert.equal(batch.items[0].stage?.progress, 40);
  assert.equal(batch.items.find(item => item.error)?.orderIndex, -1);
  assert.equal(batch.items.find(item => item.orderIndex === 5)?.file.name, "scan_11.jpg");
  assert.ok(!batch.items.some(item => item.localId === attached));
  expire();
  assert.ok(!requests.some(request => request.aborted));
  assert.deepEqual(discarded, []);
  await Promise.all(requests.slice(2).map(request => request.finish()));
  for (const slot of [0, 2, 3, 4]) {
    const item: UploadInput | undefined = batch.items.find(entry => entry.orderIndex === slot);
    assert.equal(item?.localId, requests[slot].body.get("uploadId"));
    assert.equal(await item?.stage?.done, true);
  }
  assert.equal(ready, 2);
  assert.equal(requests.length, 5, "the editor owns the unsent sixth file");
});

test("the picker learns when early uploads stop short of the full selection", async t => {
  const { requests } = browser(t);
  let ready = 0;
  let settled = 0;
  startInitialUpload([...photos().slice(0, 2), new File([], "empty.jpg")], () => ready++, () => settled++);
  await requests[0].finish();
  assert.equal(settled, 0);
  await requests[1].finish();
  await setImmediate();
  assert.deepEqual([ready, settled], [2, 1]);
});

test("clearing the picker stops workers and discards the batch once", async t => {
  const { requests, discarded } = browser(t);
  const selection = startInitialUpload(photos(), () => assert.fail("cancelled"));
  selection.cancel();
  selection.cancel();
  await setImmediate();
  assert.equal(requests.length, 3);
  assert.ok(requests.every(request => request.aborted));
  assert.deepEqual(discarded, [`/api/upload/stage?batchId=${requests[0].body.get("batchId")}`]);
});

test("an unclaimed handoff expires and aborts outstanding transfers", t => {
  const { requests, discarded, expire } = browser(t);
  const selection = startInitialUpload(photos(), () => {});
  selection.handOff("abandoned", []);
  expire();
  assert.equal(takeInitialUpload("abandoned"), undefined);
  assert.ok(requests.every(request => request.aborted));
  assert.equal(discarded.length, 1);
});
