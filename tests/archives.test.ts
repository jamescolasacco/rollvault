import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { setupDatabase } from "./database";

function request(method: string, body?: unknown) {
  return new Request("http://localhost/", { method, body: JSON.stringify(body) });
}

test("archive membership and pins stay consistent across profile changes", async (t) => {
  await setupDatabase(t);
  // Only stub the login session. Exercise the actual handlers and relation writes.
  const nextAuth = createRequire(import.meta.url)("next-auth/next") as typeof import("next-auth/next");
  t.mock.method(nextAuth, "getServerSession", async () => ({
    user: { id: "owner", emailVerified: true },
  }));
  const { prisma } = await import("../lib/prisma");
  const { POST } = await import("../app/api/archives/route");
  const { PATCH, DELETE } = await import("../app/api/archives/[id]/route");
  const { PUT } = await import("../app/api/user/pinned/route");
  const { PUBLIC_ROLL_FILTER } = await import("../lib/rollPins");
  try {
    for (const id of ["owner", "other"]) {
      await prisma.user.create({
        data: { id, username: id, email: `${id}@example.com`, emailVerified: true, password: "unused" },
      });
    }
    await prisma.roll.createMany({
      data: ["a", "b", "c", "d", "foreign"].map((id) => ({
        id, title: id, userId: id === "foreign" ? "other" : "owner",
      })),
    });
    await prisma.photo.create({ data: { rollId: "a", url: "/demo/1.webp" } });
    const created = await POST(request("POST", { title: "  Trips ", showOnProfile: false }));
    assert.equal(created.status, 201);
    const { archive } = await created.json();
    assert.equal(archive.title, "Trips");
    assert.equal(archive.showOnProfile, false);
    const context = { params: Promise.resolve({ id: archive.id }) };
    const edit = async (body: unknown) => (await PATCH(request("PATCH", body), context)).status;
    const pin = async (ids: string[], previousPins?: string[]) => (await PUT(request("PUT", {
      updates: ids.map((id, i) => ({ id, pinOrder: i + 1 })), previousPins,
    }))).status;
    const pinned = async () => (await prisma.roll.findMany({
      where: { pinOrder: { not: null } }, orderBy: { pinOrder: "asc" }, select: { id: true, pinOrder: true },
    })).map((roll) => [roll.id, roll.pinOrder]);

    await t.test("malformed and mixed-owner edits fail without changing the collection", async () => {
      assert.equal(await edit({ showOnProfile: "false" }), 400);
      assert.equal(await edit({ previousVisibility: true, addRollIds: ["a"] }), 409);
      assert.equal(await edit({ addRollIds: ["a"], removeRollIds: ["a"] }), 400);
      assert.equal(await edit({ addRollIds: ["a", "foreign"], showOnProfile: true }), 409);
      const stored = await prisma.archive.findUniqueOrThrow({ where: { id: archive.id }, include: { rolls: true } });
      assert.equal(stored.showOnProfile, false);
      assert.deepEqual(stored.rolls, []);
    });

    await t.test("a partial pin update cannot collide, overwrite newer pins, or exceed three", async () => {
      const untouched = await prisma.roll.findUniqueOrThrow({ where: { id: "d" } });
      assert.equal(await pin(["foreign"]), 403);
      assert.equal(await pin(["a", "b", "c"], []), 200);
      assert.equal(await pin(["d"]), 400);
      assert.equal(await pin(["b", "a", "c"], []), 409);
      assert.equal(await pin(["b", "a", "c"], ["a", "b", "c"]), 200);
      assert.deepEqual(await pinned(), [["b", 1], ["a", 2], ["c", 3]]);
      assert.deepEqual(await prisma.roll.findUnique({ where: { id: "d" } }), untouched);
    });

    await t.test("unlisting compacts pins without overwriting individual roll preferences", async () => {
      assert.equal(await edit({ addRollIds: ["a"] }), 200);
      assert.deepEqual(await pinned(), [["b", 1], ["c", 2]]);
      assert.equal(await pin(["b", "c", "a"]), 400);
      assert.equal(await prisma.roll.count({ where: { id: "a", ...PUBLIC_ROLL_FILTER } }), 0);
      assert.equal(await edit({ removeRollIds: ["a"], addRollIds: ["d"] }), 200);
      assert.equal(await prisma.roll.count({ where: { id: "a", ...PUBLIC_ROLL_FILTER } }), 1);
      assert.equal(await edit({ showOnProfile: true, addRollIds: ["a", "b"] }), 200);
      assert.equal(await edit({ showOnProfile: false }), 200);
      assert.deepEqual(await pinned(), [["c", 1]]);
    });

    await t.test("deleting the grouping preserves rolls and photos", async () => {
      assert.equal((await DELETE(request("DELETE"), context)).status, 204);
      assert.equal(await prisma.roll.count({ where: { userId: "owner" } }), 4);
      assert.equal(await prisma.photo.count({ where: { rollId: "a" } }), 1);
      assert.equal(await prisma.roll.count({ where: { id: "a", ...PUBLIC_ROLL_FILTER } }), 1);
    });
  } finally {
    await prisma.$disconnect();
  }
});
