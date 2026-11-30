-- Phase 1 (Expand): Tạo bảng Better Auth + Invite và thêm cột userId (NULLABLE) vào các bảng hiện có.
-- An toàn tuyệt đối với dữ liệu đang chạy của Kaylie. Chạy trước scripts/migrate-kaylie.ts.

BEGIN;

CREATE TABLE IF NOT EXISTS "user" (
  "id"            TEXT         NOT NULL,
  "name"          TEXT         NOT NULL,
  "email"         TEXT         NOT NULL,
  "emailVerified" BOOLEAN      NOT NULL DEFAULT false,
  "image"         TEXT,
  "role"          TEXT         NOT NULL DEFAULT 'user',
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_email_key" ON "user"("email");

CREATE TABLE IF NOT EXISTS "session" (
  "id"        TEXT         NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "token"     TEXT         NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId"    TEXT         NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "session_token_key" ON "session"("token");
CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session"("userId");

CREATE TABLE IF NOT EXISTS "account" (
  "id"                    TEXT         NOT NULL,
  "accountId"             TEXT         NOT NULL,
  "providerId"            TEXT         NOT NULL,
  "userId"                TEXT         NOT NULL,
  "accessToken"           TEXT,
  "refreshToken"          TEXT,
  "idToken"               TEXT,
  "accessTokenExpiresAt"  TIMESTAMP(3),
  "refreshTokenExpiresAt" TIMESTAMP(3),
  "scope"                 TEXT,
  "password"              TEXT,
  "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"             TIMESTAMP(3) NOT NULL,
  CONSTRAINT "account_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account"("userId");

CREATE TABLE IF NOT EXISTS "verification" (
  "id"         TEXT         NOT NULL,
  "identifier" TEXT         NOT NULL,
  "value"      TEXT         NOT NULL,
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification"("identifier");

CREATE TABLE IF NOT EXISTS "Invite" (
  "id"          TEXT         NOT NULL,
  "code"        TEXT         NOT NULL,
  "email"       TEXT,
  "note"        TEXT         NOT NULL DEFAULT '',
  "createdById" TEXT         NOT NULL,
  "usedById"    TEXT,
  "usedAt"      TIMESTAMP(3),
  "expiresAt"   TIMESTAMP(3) NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Invite_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Invite_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Invite_usedById_fkey" FOREIGN KEY ("usedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Invite_code_key" ON "Invite"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "Invite_usedById_key" ON "Invite"("usedById");
CREATE INDEX IF NOT EXISTS "Invite_createdById_idx" ON "Invite"("createdById");

ALTER TABLE "Product"          ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "RoutineDay"       ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "Check"            ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "JournalEntry"     ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "MoodEntry"        ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "SkinLog"          ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "Setting"          ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "PushSubscription" ADD COLUMN IF NOT EXISTS "userId" TEXT;

COMMIT;
