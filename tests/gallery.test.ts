import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEMO_FRAMES } from "../app/demo/demoData";
import { RollStripView } from "../components/gallery/RollStripView";
import { linkedFrame, panLimit, swipeStep } from "../components/gallery/navigation";

test("frame links are one-based and reject missing, stale and malformed frames", () => {
  assert.equal(linkedFrame("#frame-2", 5), 1);
  assert.equal(linkedFrame("#frame-5", 5), 4);
  assert.equal(linkedFrame("#frame-1", 0), null);
  for (const hash of ["", "#other", "#frame-0", "#frame-6", "#frame--1", "#frame-2x", "#frame-2.5"]) {
    assert.equal(linkedFrame(hash, 5), null);
  }
});

test("swipes follow deliberate horizontal movement and ignore taps or vertical gestures", () => {
  assert.equal(swipeStep({ x: -90, y: 30 }, 0), 1);
  assert.equal(swipeStep({ x: 90, y: 0 }, -450), -1);
  assert.equal(swipeStep({ x: 25, y: 3 }, 450), -1);
  assert.equal(swipeStep({ x: 25, y: 3 }, 80), 0);
  assert.equal(swipeStep({ x: -7, y: 3 }, -1000), 0);
  assert.equal(swipeStep({ x: -90, y: 200 }, -500), 0);
});

test("panning cannot move a zoomed photo outside the viewport", () => {
  assert.equal(panLimit(360, 360, 2.4), 252);
  assert.equal(panLimit(240, 680, 2.4), 0);
});

test("server-rendered strips have one tabbable frame and handle empty rolls", () => {
  const render = (photos: typeof DEMO_FRAMES) =>
    renderToStaticMarkup(createElement(RollStripView, { photos, rollTitle: "Example" }));
  assert.equal(render([]), "");
  const markup = render(DEMO_FRAMES);
  const frames = markup.match(/<button[^>]*aria-haspopup="dialog"[^>]*>/g);
  assert.ok(frames);
  assert.equal(frames.length, DEMO_FRAMES.length);
  assert.match(frames[0], /tabindex="0"/);
  for (const button of frames.slice(1)) assert.match(button, /tabindex="-1"/);
  assert.equal(render(DEMO_FRAMES.slice(0, 1)).match(/<button[^>]*disabled/g)?.length, 2);
});
