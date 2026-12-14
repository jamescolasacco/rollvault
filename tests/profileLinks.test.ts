import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  detectSocialPlatform, MAX_PROFILE_LINKS, parseProfileLinks, PROFILE_PLATFORMS,
  profileLinkHref, profileLinkItems, readProfileLinks,
} from "../lib/profileLinks";
import { setupDatabase } from "./database";

test("profile URLs, handles and saved values round trip without share parameters", () => {
  const examples = [
    ["instagram", "https://www.instagram.com/night.walks/?igsh=abc", "instagram.com/night.walks"],
    ["threads", "threads.net/@night.walks", "threads.com/@night.walks"],
    ["tiktok", "@night.walks", "tiktok.com/@night.walks"],
    ["youtube", "youtube.com/@nightwalks?si=test", "youtube.com/@nightwalks"],
    ["youtube", "youtube.com/channel/UC1234567890123456789012", "youtube.com/channel/UC1234567890123456789012"],
    ["x", "twitter.com/night_walks", "x.com/night_walks"],
    ["bluesky", "@night.bsky.social", "bsky.app/profile/night.bsky.social"],
    ["facebook", "facebook.com/profile.php?id=123456", "facebook.com/123456"],
    ["flickr", "flickr.com/people/123@N01/", "flickr.com/photos/123@N01"],
    ["vsco", "vsco.co/night/gallery", "vsco.co/night"],
    ["500px", "night", "500px.com/p/night"],
    ["glass", "night", "glass.photo/night"],
    ["vero", "night", "vero.co/night"],
    ["behance", "night", "behance.net/night"],
    ["pinterest", "night", "pinterest.com/night"],
    ["linkedin", "linkedin.com/in/night-walks/", "linkedin.com/in/night-walks"],
    ["github", "night-walks", "github.com/night-walks"],
    ["soundcloud", "night-walks", "soundcloud.com/night-walks"],
    ["spotify", "1234567890123456789012", "open.spotify.com/artist/1234567890123456789012"],
    ["spotify", "open.spotify.com/user/nightwalks?si=test", "open.spotify.com/user/nightwalks"],
  ];
  assert.deepEqual(new Set(examples.map(([id]) => id)), new Set(PROFILE_PLATFORMS.map(p => p.id).filter(id => id !== "website")));
  for (const [platform, value, expected] of examples) {
    const result = parseProfileLinks([{ platform, value }], false);
    assert.ok("links" in result, value);
    const href = profileLinkHref(result.links[0]);
    assert.equal(href, "https://" + expected);
    assert.equal(detectSocialPlatform(href), platform);
    assert.deepEqual(parseProfileLinks(result.links, false), result);
    assert.deepEqual(readProfileLinks(JSON.stringify(result.links), "PRO"), result.links);
  }
});

test("compact labels distinguish accounts that share a platform or website", () => {
  const first = { platform: "instagram", value: "studio" };
  const site = { platform: "website", value: "https://www.studio.example/work" };
  const single = profileLinkItems([site, first]);
  assert.deepEqual(single.map(item => item.label), ["studio.example", "Instagram"]);
  assert.equal(single[1].description, "Instagram · studio");
  const repeat = profileLinkItems([first, site, { ...first, value: "film" }, { ...site, value: "https://studio.example/about" }]);
  assert.deepEqual(repeat.map(item => item.label), [
    "Instagram · studio", "studio.example/work", "Instagram · film", "studio.example/about",
  ]);
});

test("invalid links, non-profile paths and duplicate destinations are rejected", () => {
  const instagram = (value: string) => ({ platform: "instagram", value });
  for (const value of [
    "https://instagram.com.evil.example/name", "https://instagram.com@other.example/name",
    "https://l.instagram.com/?u=https://other.example", "https://instagram.com/p/post",
    "https://instagram.com/%2Fbad", "https://instagram.com/accounts", "instagram.com/",
    "https://instagram.com:8000/name", "name?param", "name#other", ".", "", "x".repeat(1025),
  ]) assert.ok("error" in parseProfileLinks([instagram(value)], false), value);
  for (const value of ["javascript:alert(1)", "data:text/html,hey", "ftp://example.com", "//example.com",
    "https://a@b.example", "https://invalid host", "https://bad\\path", "https://exa\nmple.com/"]) {
    assert.ok("error" in parseProfileLinks([{ platform: "website", value }], true), value);
  }
  for (const input of [null, 1, {}, [null], [instagram("@film"), instagram("instagram.com/FILM")],
    [{ platform: "constructor", value: "test" }], [{ platform: "facebook", value: "facebook.com/l.php?u=https://example.com" }],
    Array.from({ length: MAX_PROFILE_LINKS + 1 }, (_, i) => instagram("name" + i))]) {
    assert.ok("error" in parseProfileLinks(input, false));
  }
  assert.equal(detectSocialPlatform("https://example.com"), undefined);
  assert.deepEqual(readProfileLinks("invalid", "ADMIN"), []);
});

test("profile saves and public links use the owner's current tier, even after a downgrade", async (t) => {
  await setupDatabase(t);
  const auth = createRequire(import.meta.url)("next-auth/next");
  const id = "photographer";
  t.mock.method(auth, "getServerSession", async () => ({ user: { id, emailVerified: true, tier: "ADMIN" } }));
  const { prisma } = await import("../lib/prisma");
  const { PATCH } = await import("../app/api/user/route");
  const profile = await import("../app/u/[username]/page");
  const page = async () => renderToStaticMarkup(await profile.default({ params: Promise.resolve({ username: id }) }));
  const save = (body: object) => PATCH(new Request("http://localhost/api/user", {
    method: "PATCH", body: JSON.stringify(body),
  }));
  const tier = (tier: string) => prisma.user.update({ where: { id }, data: { tier } });
  const social = { platform: "instagram", value: "@nightwalks" };
  const website = { platform: "website", value: "portfolio.example/work" };
  try {
    const owner = await prisma.user.create({ data: { id, username: id, password: "stub", email: "test@example.com", emailVerified: true } });
    await t.test("roll order is saved independently and invalid values reject the entire edit", async () => {
      assert.equal(owner.profileRollOrder, "created");
      for (const profileRollOrder of ["oldest", "created", "newest"]) {
        const result = await save({ profileRollOrder });
        assert.equal(result.status, 200);
        assert.equal((await result.json()).user.profileRollOrder, profileRollOrder);
      }
      for (const profileRollOrder of ["bad", null, { set: "created" }]) {
        assert.equal((await save({ profileRollOrder, bio: "Not saved" })).status, 400);
      }
      const stored = await prisma.user.findUniqueOrThrow({ where: { id }, select: { profileRollOrder: true, bio: true } });
      assert.deepEqual(stored, { profileRollOrder: "newest", bio: null });
    });
    assert.doesNotMatch(await page(), /Profile links/);
    for (const level of ["FREE", "PRO"]) {
      await tier(level);
      const denied = await save({ tier: "ADMIN", bio: "Not saved", links: [social, website] });
      assert.equal(denied.status, 403);
      assert.doesNotMatch(await page(), /Not saved|instagram.com|portfolio.example/);
    }
    assert.equal((await save({ links: [social] })).status, 200);
    assert.equal((await save({ links: [{ ...social, value: "https://other.example/name" }] })).status, 400);
    assert.match(await page(), /href="https:\/\/instagram.com\/nightwalks"/);
    await tier("ADMIN");
    const second = { platform: "instagram", value: "https://instagram.com/studio/?igsh=abc" };
    const saved = await save({ links: [social, website, second] });
    assert.equal(saved.status, 200);
    const { user } = await saved.json();
    const night = { ...social, value: "nightwalks" };
    const site = { ...website, value: "https://" + website.value };
    const studio = { ...second, value: "studio" };
    assert.deepEqual(user.links, [night, site, studio]);
    assert.ok(!("profileLinks" in user) && !("password" in user));
    assert.equal((await save({ bio: "Hello" })).status, 200);
    const published = await page();
    assert.match(published, /href="https:\/\/portfolio.example\/work"/);
    assert.match(published, /rel="noopener noreferrer nofollow ugc"/);

    // Moving the second Instagram account to the front changes only link order.
    const reordered = await save({ links: [second, social, website] });
    assert.equal(reordered.status, 200);
    const expected = [studio, night, site];
    assert.deepEqual((await reordered.json()).user.links, expected);
    const stored = await prisma.user.findUniqueOrThrow({ where: { id }, select: { profileLinks: true, bio: true } });
    assert.deepEqual(JSON.parse(stored.profileLinks!), expected);
    assert.equal(stored.bio, "Hello");
    const markup = await page();
    const hrefs = [...markup.matchAll(/href="(https:\/\/(?:instagram\.com|portfolio\.example)\/[^"]+)"/g)];
    assert.deepEqual(hrefs.map((match) => match[1]), expected.map(profileLinkHref));

    await tier("FREE");
    const downgraded = await page();
    assert.doesNotMatch(downgraded, /portfolio.example/);
    assert.match(downgraded, /instagram.com\/nightwalks/);
    const cleared = await save({ links: [] });
    assert.equal(cleared.status, 200);
    const clearedUser = (await cleared.json()).user;
    assert.deepEqual(clearedUser.links, []);
    assert.equal(clearedUser.bio, "Hello");
    assert.equal(clearedUser.profileRollOrder, "newest");
    assert.doesNotMatch(await page(), /Profile links/);
    assert.match(await page(), /Hello/);
  } finally {
    await prisma.$disconnect();
  }
});
