BEGIN;
ALTER TABLE "Invite" RENAME COLUMN "code" TO "codeDigest";
ALTER INDEX "Invite_code_key" RENAME TO "Invite_codeDigest_key";
ALTER TABLE "Invite" ADD COLUMN "proofDigest" TEXT, ADD COLUMN "revokedAt" TIMESTAMP(3);

UPDATE "Invite"
SET "codeDigest" = encode(sha256(convert_to("codeDigest", 'UTF8')), 'hex'),
    "revokedAt" = CASE
      WHEN "usedById" IS NULL AND ("email" IS NOT NULL OR "usedAt" IS NOT NULL)
      THEN CURRENT_TIMESTAMP
      ELSE NULL
    END;

CREATE TABLE "RateLimit" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  "lastRequest" BIGINT NOT NULL,
  CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RateLimit_key_key" ON "RateLimit"("key");
COMMIT;
