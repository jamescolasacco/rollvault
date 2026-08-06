# Deploying this revamp

The redesign changes the Prisma schema and the image pipeline, so a plain
`git pull && npm run build` is **not** enough. Run these in order.

## 1. Back up first

SQLite and the uploads directory are the whole vault. Copy both before
touching anything:

```bash
cp dev.db dev.db.backup-$(date +%Y%m%d)
```

```bash
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz public/uploads
```

## 2. Install and push the schema

There is no `prisma/migrations` directory — this project uses `db push`.

```bash
npm install && npx prisma generate && npx prisma db push
```

New columns, all nullable or defaulted, so nothing existing is lost:

- `Roll`: `filmStock`, `camera`, `lens`, `iso`, `lab`
- `Photo`: `displayUrl`, `thumbUrl`, `width`, `height`, `blurDataUrl`
- Indexes on `Roll(userId, updatedAt)`, `Roll(userId, pinOrder)`, `Photo(rollId, orderIndex)`

## 3. Backfill derivatives for existing photos

Every photo uploaded before this change has only its full-size file. This
generates the display and thumbnail derivatives, reads intrinsic dimensions,
and writes the inline blur placeholder.

```bash
npx tsx scripts/backfill-images.ts
```

Safe to re-run — photos that already have all five fields are skipped. It
deliberately does **not** re-encode your existing full-size files, so no
quality is lost. Expect disk usage to grow by roughly 30%.

Until a photo is backfilled it still renders correctly, just at full size with
no placeholder — the code falls back through `displayUrl → url`.

## 4. Build and restart

```bash
npm run build && npm start
```

## Rolling back

Nothing is destructive, so rollback is `git checkout main`, restore `dev.db`
from your backup, and `npx prisma db push` again. The extra `_d.webp` and
`_t.webp` files left in `public/uploads` are harmless if unused; the old code
ignores them.

## Notes

- **View Transitions** are experimental in Next 16. If route transitions
  misbehave, set `ENABLE_VIEW_TRANSITIONS = false` at the top of
  `next.config.ts` and rebuild. Nothing else depends on it.
- **The Pro plan** is deliberately not purchasable. The `tier` column, the
  free-plan limit in `app/api/upload/route.ts`, and `scripts/set-tier.ts` are
  all intact, so enabling it later is an isolated change. `scripts/set-tier.ts`
  still works for granting yourself PRO or ADMIN.
- **Local development** can seed a verified account, since the real signup flow
  needs an emailed code:

  ```bash
  npx tsx scripts/seed-dev.ts
  ```

  It refuses to run with `NODE_ENV=production`.
