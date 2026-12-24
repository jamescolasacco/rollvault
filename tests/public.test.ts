import assert from "node:assert/strict";
import test from "node:test";
import { missingPublicPage } from "../lib/publicPath";
import { renderToStaticMarkup } from "react-dom/server";
import { setupDatabase } from "./database";

test("a capitalized public link reaches the lowercase username and anything else is not found", () => {
  const digest = (username: string, path?: string) => {
    try {
      missingPublicPage(username, path);
    } catch (error) {
      return (error as { digest: string }).digest;
    }
  };
  assert.match(digest("Cola", "/a/1") ?? "", /^NEXT_REDIRECT;.*;\/u\/cola\/a\/1;/);
  assert.match(digest("cola") ?? "", /404/);
});

test("profile, archive links and roll previews agree on what is listed", async (t) => {
  await setupDatabase(t);
  const { prisma } = await import("../lib/prisma");
  const profile = await import("../app/u/[username]/page");
  const archive = await import("../app/u/[username]/a/[id]/page");
  const roll = await import("../app/u/[username]/[slug]/page");
  const username = "photographer";
  const profileProps = { params: Promise.resolve({ username }) };
  const archiveProps = (id: string) => ({ params: Promise.resolve({ username, id }) });
  const rollProps = { params: Promise.resolve({ username, slug: "dusk" }) };
  const profileMarkup = async () => renderToStaticMarkup(await profile.default(profileProps));
  const archiveMarkup = async (id: string) => renderToStaticMarkup(await archive.default(archiveProps(id)));
  const path = '/u/photographer/dusk';
  try {
    const user = await prisma.user.create({
      data: { email: "photo@example.com", username, password: "stub", emailVerified: true },
    });
    const userId = user.id;
    const member = await prisma.roll.create({
      data: {
        userId, title: "Dusk", slug: "dusk", pinOrder: 1,
        coverImage: "/uploads/cover.webp",
        photos: { create: { url: "/uploads/one.webp", orderIndex: 0 } },
      },
    });
    const rolls = { connect: { id: member.id } };
    const listed = await prisma.archive.create({ data: { userId, title: "Published", rolls } });
    const markup = await profileMarkup();
    assert.doesNotMatch(markup, />Photographer</);
    for (const bio of ["   ", "Film and digital"]) {
      await prisma.user.update({ where: { id: userId }, data: { bio } });
      const html = await profileMarkup();
      assert.equal(html.includes("whitespace-pre-line"), Boolean(bio.trim()));
      assert.equal((await profile.generateMetadata(profileProps)).description, bio.trim() || undefined);
      if (bio.trim()) assert.ok(html.includes(bio));
    }
    assert.equal(markup.split(path).length - 1, 1, "one pinned card, no duplicate");
    assert.ok(markup.includes(`/u/${username}/a/${listed.id}`), "the archive link survives pinning");
    assert.ok((await archiveMarkup(listed.id)).includes(path));
    const meta = await roll.generateMetadata(rollProps);
    assert.deepEqual(meta.openGraph?.images, [{ url: "/uploads/cover.webp" }]);
    assert.equal(meta.robots, undefined);

    await t.test("profile and archive roll dates use export and development days, keeping pins first", async () => {
      const series = await prisma.archive.create({ data: { userId, title: "Series" } });
      const dates = [
        { slug: "export", isDigital: true, dateTaken: new Date("2019-02-01"), dateDeveloped: new Date("2025-06-07") },
        { slug: "film", dateDeveloped: new Date("2023-01-02") },
        { slug: "tie", dateDeveloped: new Date("2025-06-07") },
        { slug: "undated", isDigital: true, dateTaken: new Date("2026-02-01") },
      ];
      for (const [i, data] of dates.entries()) {
        for (const archived of [false, true]) {
          const slug = archived ? `series-${data.slug}` : data.slug;
          await prisma.roll.create({ data: {
            ...data, userId, slug, title: slug, createdAt: new Date(Date.UTC(2026, 4, i + 1)),
            archives: archived ? { connect: { id: series.id } } : undefined,
          } });
        }
      }
      const cards = (html: string) => Array.from(html.matchAll(/href="\/u\/photographer\/([\w-]+)"/g), m => m[1]);
      const expectOrder = async (order: string[]) => {
        const page = await profileMarkup();
        const archived = order.map(slug => `series-${slug}`);
        assert.deepEqual(cards(page), ["dusk", ...order, ...archived]);
        assert.deepEqual(cards(await archiveMarkup(series.id)), archived);
        assert.equal(page.match(/<time\b[^>]* datetime="2025-06-07"/gi)?.length, 4);
        assert.equal(page.match(/<time\b[^>]* datetime="2023-01-02"/gi)?.length, 2);
        assert.doesNotMatch(page, /2019-02-01|2026-02-01/);
      };
      assert.equal(user.profileRollOrder, "newest");
      await expectOrder(["tie", "export", "film", "undated"]);
      await prisma.user.update({ where: { id: userId }, data: { profileRollOrder: "created" } });
      await expectOrder(["undated", "tie", "film", "export"]);
      await prisma.user.update({ where: { id: userId }, data: { profileRollOrder: "oldest" } });
      await expectOrder(["film", "tie", "export", "undated"]);
      await prisma.user.update({ where: { id: userId }, data: { profileRollOrder: "unknown" } });
      await expectOrder(["tie", "export", "film", "undated"]);
    });

    const unlisted = await prisma.archive.create({
      data: { userId, title: "By link", rolls, showOnProfile: false },
    });
    assert.ok(!(await profileMarkup()).includes(path));
    assert.ok(!(await archiveMarkup(listed.id)).includes(path));
    assert.ok((await archiveMarkup(unlisted.id)).includes(path));
    assert.deepEqual((await roll.generateMetadata(rollProps)).robots, { index: false, follow: false });
    assert.deepEqual((await archive.generateMetadata(archiveProps(unlisted.id))).robots, { index: false, follow: false });

    await prisma.roll.update({ where: { id: member.id }, data: { showOnProfile: false } });
    assert.ok(!(await archiveMarkup(unlisted.id)).includes(path));
    assert.match(renderToStaticMarkup(await roll.default(rollProps)), /Open frame 1 full screen/);
  } finally {
    await prisma.$disconnect();
  }
});
