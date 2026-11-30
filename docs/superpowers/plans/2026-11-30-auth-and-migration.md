# Niks Invite-Only Auth & Kaylie Migration Runbook

Implemented on branch `feat/auth` using **Self-Hosted Better Auth** (`better-auth` + Prisma 6 adapter), **Email + Password**, **one-time invite links** (`Invite`), and sample starter products for newly invited users (`lib/workspace.ts`).

## Environment Variables (Vercel & Local)

Add these to Vercel → Settings → Environment Variables (and `.env` locally):

```env
DATABASE_URL="postgresql://..."
BETTER_AUTH_SECRET="<openssl rand -base64 32>"
# Set ONLY on Production (leave unset on Preview so Better Auth infers the preview host)
BETTER_AUTH_URL="https://niks-eight.vercel.app"
```

## Production Migration Runbook (Zero Data Loss)

> Rehearse steps 1–4 against a **Neon branch** of production before running against `main`.

### 1. Create a Backup & Neon Test Branch
```bash
# Take a logical backup
pg_dump "$PROD_DATABASE_URL" > niks-backup-before-auth.sql

# Or create a Neon branch in the Neon Console / CLI and point DATABASE_URL to it first
```

### 2. Phase 1 — Expand Schema (Non-Destructive)
Creates `"user"`, `"session"`, `"account"`, `"verification"`, `"Invite"`, and adds nullable `"userId"` to all 8 existing tables:
```bash
psql "$DATABASE_URL" -f prisma/migrations-manual/01_expand.sql
```

### 3. Phase 2 — Create Kaylie's Admin Account & Backfill
Creates Kaylie's account (`role = "admin"`) via Better Auth and assigns every `userId IS NULL` row across all 8 tables in one transaction (aborts if any NULL row remains):
```bash
KAYLIE_EMAIL="kaylie@example.com" \
KAYLIE_PASSWORD="choose-a-strong-password" \
BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
DATABASE_URL="$DATABASE_URL" \
npx tsx scripts/migrate-kaylie.ts
```

### 4. Phase 3 — Contract Schema (Constraints, Composite PKs & FKs)
Locks `NOT NULL`, swaps PKs on `MoodEntry`, `SkinLog`, `Setting`, `JournalEntry` to `(userId, date/key)`, swaps unique indexes on `RoutineDay` and `Check`, and adds FKs:
```bash
psql "$DATABASE_URL" -f prisma/migrations-manual/02_contract.sql
```

### 5. Verify Zero Schema Drift
```bash
npx prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --exit-code
```
Expected exit code: `0` (empty diff).

### 6. Deploy & Smoke Test
1. Deploy `feat/auth` to Vercel (with `BETTER_AUTH_SECRET` + `BETTER_AUTH_URL` configured).
2. Confirm `GET https://niks-eight.vercel.app/api/auth/ok` returns `{"status":"ok"}`.
3. Confirm unauthenticated `GET /api/state` returns `401` and `POST /api/auth/sign-up/email` returns `403`.
4. Open Niks on Kaylie's iPhone (PWA auto-updates to `niks-v6`), sign in, and confirm:
   - Greeting shows `Hi Kaylie`
   - All products, Week A/B routines, check ticks, mood history, skin logs, and settings are intact
   - Local progress photos in IndexedDB remain visible
   - Settings → **Invite friends** creates a one-time link; redeeming it in an incognito session creates a new user with sample starter products and cannot access Kaylie's records.
