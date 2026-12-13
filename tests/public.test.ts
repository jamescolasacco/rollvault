import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { setupDatabase } from "./database";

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
    assert.equal(markup.split(path).length - 1, 1, "one pinned card, no duplicate");
    assert.ok(markup.includes(`/u/${username}/a/${listed.id}`), "the archive link survives pinning");
    assert.ok((await archiveMarkup(listed.id)).includes(path));
    const meta = await roll.generateMetadata(rollProps);
    assert.deepEqual(meta.openGraph?.images, [{ url: "/uploads/cover.webp" }]);
    assert.equal(meta.robots, undefined);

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
