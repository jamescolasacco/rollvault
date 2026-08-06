/**
 * Development seed.
 *
 * Creates a verified account with realistic rolls, frames and archives so the
 * app can be exercised end to end locally. The real signup flow requires an
 * emailed verification code through Resend, which makes manual QA of every
 * authenticated surface impossible without this.
 *
 *   npx tsx scripts/seed-dev.ts
 *
 * Refuses to run against NODE_ENV=production.
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFile } from "fs/promises";
import { join } from "path";
import { processImage } from "../lib/images";

const prisma = new PrismaClient();

const USERNAME = "demo";
const EMAIL = "demo@rollvault.test";
const PASSWORD = "DarkroomDemo!2026";

const SOURCE_IMAGES = [1, 2, 3, 4, 5].map((n) =>
  join(process.cwd(), "public", "demo", `${n}.webp`)
);

const ROLLS = [
  {
    title: "Summer in Kyoto",
    description: "Shot over ten days walking Gion at golden hour.",
    filmStock: "Fujifilm Superia 400",
    camera: "Canon AE-1",
    lens: "50mm f/1.4",
    iso: 400,
    lab: "Rapid Photo",
    frames: 5,
    pin: 1,
  },
  {
    title: "Pacific Coast",
    description: "Highway 1, mostly at dusk.",
    filmStock: "Kodak Portra 400",
    camera: "Pentax K1000",
    lens: "28mm f/2.8",
    iso: 400,
    lab: "The Darkroom",
    frames: 4,
    pin: 2,
  },
  {
    title: "Outer Landscapes",
    description: "Contrast tests on a very grey week.",
    filmStock: "Ilford HP5 Plus",
    camera: "Nikon FM2",
    lens: "35mm f/2",
    iso: 400,
    lab: null,
    frames: 5,
    pin: null,
  },
  {
    title: "London Streets",
    description: null,
    filmStock: "Cinestill 800T",
    camera: "Leica M6",
    lens: "35mm f/1.4",
    iso: 800,
    lab: "Aperture Works",
    frames: 3,
    pin: null,
  },
  {
    title: "Unexposed Roll",
    description: "Loaded but not yet developed — exercises the empty state.",
    filmStock: "Kodak Gold 200",
    camera: null,
    lens: null,
    iso: 200,
    lab: null,
    frames: 0,
    pin: null,
  },
];

function slug() {
  return Array.from({ length: 18 }, () =>
    Math.floor(Math.random() * 36).toString(36)
  ).join("");
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("seed-dev refuses to run with NODE_ENV=production");
  }

  console.log(`Seeding @${USERNAME}...\n`);

  const existing = await prisma.user.findUnique({
    where: { username: USERNAME },
    select: { id: true },
  });

  if (existing) {
    // Cascades to rolls and photos, so re-seeding is idempotent.
    await prisma.user.delete({ where: { id: existing.id } });
    console.log("  removed previous seed user");
  }

  const user = await prisma.user.create({
    data: {
      email: EMAIL,
      username: USERNAME,
      password: await bcrypt.hash(PASSWORD, 10),
      emailVerified: true,
      tier: "FREE",
      bio: "Analog photographer. Mostly 35mm, mostly at dusk.",
    },
  });

  const buffers = await Promise.all(SOURCE_IMAGES.map((path) => readFile(path)));

  const createdRolls: { id: string; title: string }[] = [];

  for (const spec of ROLLS) {
    const roll = await prisma.roll.create({
      data: {
        userId: user.id,
        slug: slug(),
        title: spec.title,
        description: spec.description,
        filmStock: spec.filmStock,
        camera: spec.camera,
        lens: spec.lens,
        iso: spec.iso,
        lab: spec.lab,
        pinOrder: spec.pin,
        dateDeveloped: new Date(
          Date.now() - Math.floor(Math.random() * 240) * 24 * 60 * 60 * 1000
        ),
      },
    });

    for (let i = 0; i < spec.frames; i += 1) {
      const processed = await processImage(buffers[i % buffers.length]);
      await prisma.photo.create({
        data: {
          rollId: roll.id,
          url: processed.url,
          displayUrl: processed.displayUrl,
          thumbUrl: processed.thumbUrl,
          width: processed.width,
          height: processed.height,
          blurDataUrl: processed.blurDataUrl,
          orderIndex: i,
          caption: i === 0 ? "First frame off the roll." : null,
        },
      });
    }

    createdRolls.push({ id: roll.id, title: roll.title });
    console.log(`  ${spec.title} — ${spec.frames} frame(s)`);
  }

  const travel = await prisma.archive.create({
    data: {
      userId: user.id,
      title: "Travel 2026",
      description: "Everything shot away from home this year.",
      rolls: {
        connect: [{ id: createdRolls[0].id }, { id: createdRolls[1].id }],
      },
    },
  });

  await prisma.archive.create({
    data: {
      userId: user.id,
      title: "Black & White",
      description: "Monochrome only.",
      rolls: { connect: [{ id: createdRolls[2].id }] },
    },
  });

  await prisma.archive.create({
    data: {
      userId: user.id,
      title: "Unlisted Work",
      description: "Hidden from the public profile — exercises visibility rules.",
      showOnProfile: false,
    },
  });

  console.log(`\nSeeded archive "${travel.title}" and two more.\n`);
  console.log("Sign in with:");
  console.log(`  identifier: ${USERNAME}  (or ${EMAIL})`);
  console.log(`  password:   ${PASSWORD}`);
  console.log(`\nPublic profile: /u/${USERNAME}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
