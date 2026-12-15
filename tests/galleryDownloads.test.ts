import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PhotoDownload } from "../components/gallery/Lightbox";
import { RollStripView } from "../components/gallery/RollStripView";
import type { GalleryPhoto } from "../components/gallery/types";

const photo: GalleryPhoto = {
  id: "one", url: "/uploads/full.webp", displayUrl: "/uploads/display.webp",
};
const render = (frame: GalleryPhoto) => renderToStaticMarkup(createElement(PhotoDownload, { photo: frame }));

test("the download action only offers the current frame's authorized JPG", () => {
  assert.equal(render(photo), "");
  assert.equal(render({ ...photo, downloadUrl: null }), "");
  const link = render({ ...photo, downloadUrl: "/api/photos/one/download" });
  assert.match(link, /<a [^>]*href="\/api\/photos\/one\/download"/);
  assert.match(link, / download=""/);
  assert.match(link, /aria-label="Download [^"]*JPG"/);
  assert.doesNotMatch(link, /\.webp/);
});

test("the strip never preloads an original when downloads are enabled", () => {
  const downloadUrl = "/api/photos/one/download";
  const strip = renderToStaticMarkup(createElement(RollStripView, {
    rollTitle: "Roll", photos: [{ ...photo, downloadUrl }],
  }));
  assert.ok(strip.includes("Open frame 1"));
  assert.ok(!strip.includes(downloadUrl));
});
