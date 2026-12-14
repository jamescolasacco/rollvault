import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteHeader } from "../components/SiteHeader";
import { GalleryHeader } from "../components/gallery/GalleryHeader";
import { AuthShell } from "../app/(auth)/AuthShell";
import ProfileLoading from "../app/u/[username]/loading";
import ArchiveLoading from "../app/u/[username]/a/[id]/loading";
import RollLoading from "../app/u/[username]/[slug]/loading";

test("account and gallery headers keep one home link before the controls, including during loading", () => {
  const back = { href: "/u/photographer", label: "@photographer" };
  const viewer = renderToStaticMarkup(createElement(GalleryHeader, { back }));
  const home = /<a [^>]*aria-label="RollVault home"[^>]*>.*?<\/a>/g;
  const [logo] = renderToStaticMarkup(createElement(SiteHeader)).match(home) ?? [];
  assert.ok(logo);
  assert.match(logo, /href="\/"/);
  assert.match(logo, /src="\/logo\.svg\?v=[a-f0-9]{12}"/);
  assert.match(logo, /width="116" height="24"/);
  for (const header of [
    viewer,
    renderToStaticMarkup(createElement(GalleryHeader)),
    renderToStaticMarkup(AuthShell({ title: "Log in", children: null })),
    ...[ProfileLoading, ArchiveLoading, RollLoading].map(component => renderToStaticMarkup(createElement(component))),
  ]) {
    assert.deepEqual(header.match(home), [logo]);
    assert.equal(header.indexOf("<a "), header.indexOf(logo));
  }
  assert.ok(viewer.includes(back.href));
  assert.ok(viewer.includes(back.label));
  assert.match(viewer, /Share — copy link/);
});
