import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AuthShell } from "../app/(auth)/AuthShell";
import { DEMO_FRAMES } from "../app/demo/demoData";
import PrivacyPage from "../app/privacy/page";
import { SampleRoll } from "../app/SampleRoll";

test("the homepage preview starts on the first demo frame with one selected thumbnail", () => {
  const preview = renderToStaticMarkup(createElement(SampleRoll));
  assert.match(preview, /href="\/demo#frame-1"/);
  assert.equal(preview.match(/aria-pressed="/g)?.length, DEMO_FRAMES.length);
  assert.equal(preview.match(/aria-pressed="true"/g)?.length, 1);
  for (const frame of DEMO_FRAMES) {
    assert.ok(frame.caption && preview.includes(frame.caption));
  }
});

test("the account forms link to a public notice explaining unlisted links and early uploads", () => {
  const form = renderToStaticMarkup(AuthShell({ title: "Create account", children: null }));
  assert.match(form, /href="\/privacy"/);
  const policy = renderToStaticMarkup(createElement(PrivacyPage));
  assert.match(policy, /<time dateTime="\d{4}-\d{2}-\d{2}"/i);
  assert.match(policy, /direct link.*without signing in/i);
  assert.match(policy, /uploading.*before you finish/i);
});
