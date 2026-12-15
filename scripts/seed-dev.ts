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

import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFile } from "fs/promises";
import { join } from "path";
import { deleteImageFiles, processImage, type ProcessedImage } from "../lib/images";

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

  const existing = await prisma.user.findFirst({
    where: { OR: [{ username: USERNAME }, { email: EMAIL }] },
    select: { id: true, username: true, email: true },
  });

  if (existing && (existing.username !== USERNAME || existing.email !== EMAIL)) {
    throw new Error("A different account already uses the demo username or email. No data was changed.");
  }

  // Prepare every file before replacing a previous seed. The database swap
  // is atomic, without holding the SQLite writer lock while encoding images.
  const buffers = await Promise.all(SOURCE_IMAGES.map((path) => readFile(path)));
  const password = await bcrypt.hash(PASSWORD, 10);
  const images: ProcessedImage[] = [];
  try {
    for (const spec of ROLLS) {
      for (let i = 0; i < spec.frames; i++) {
        images.push(await processImage(buffers[i % buffers.length]));
      }
    }
    await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.user.delete({
          where: { id: existing.id, username: USERNAME, email: EMAIL },
        });
      }
      await createSeed(tx, password, images);
    });
  } catch (error) {
    await Promise.allSettled(images.map((image) => deleteImageFiles(image.url)));
    throw error;
  }

  console.log(`\nSeeded ${ROLLS.length} rolls, ${images.length} frames and 3 archives.\n`);
  console.log("Sign in with:");
  console.log(`  identifier: ${USERNAME}  (or ${EMAIL})`);
  console.log(`  password:   ${PASSWORD}`);
  console.log(`\nPublic profile: /u/${USERNAME}`);
}

async function createSeed(
  tx: Prisma.TransactionClient,
  password: string,
  images: ProcessedImage[]
) {
  const user = await tx.user.create({
    data: {
      email: EMAIL,
      username: USERNAME,
      password,
      emailVerified: true,
      tier: "FREE",
      bio: "Analog photographer. Mostly 35mm, mostly at dusk.",
    },
  });

  const createdRolls: { id: string }[] = [];
  let offset = 0;

  for (const spec of ROLLS) {
    const roll = await tx.roll.create({
      data: {
        userId: user.id,
        slug: slug(),
        downloadsSupported: false,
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
        photos: {
          create: images.slice(offset, offset + spec.frames).map((image, index) => ({
            ...image,
            orderIndex: index,
            caption: index === 0 ? "First frame off the roll." : null,
          })),
        },
      },
      select: { id: true },
    });
    offset += spec.frames;
    createdRolls.push(roll);
  }

  await tx.archive.create({
    data: {
      userId: user.id,
      title: "Travel 2026",
      description: "Everything shot away from home this year.",
      rolls: {
        connect: [{ id: createdRolls[0].id }, { id: createdRolls[1].id }],
      },
    },
  });

  await tx.archive.create({
    data: {
      userId: user.id,
      title: "Black & White",
      description: "Monochrome only.",
      rolls: { connect: [{ id: createdRolls[2].id }] },
    },
  });

  await tx.archive.create({
    data: {
      userId: user.id,
      title: "Unlisted Work",
      description: "Hidden from the public profile — exercises visibility rules.",
      showOnProfile: false,
    },
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
