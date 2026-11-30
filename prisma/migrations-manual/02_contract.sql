-- Phase 3 (Contract): Khoá NOT NULL, đổi Primary Key / Unique theo userId, và gắn Foreign Keys.
-- CHỈ CHẠY SAU KHI scripts/migrate-kaylie.ts đã xác nhận 0 dòng userId IS NULL.

BEGIN;

-- 1. Khoá NOT NULL
ALTER TABLE "Product"      ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "RoutineDay"   ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Check"        ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "JournalEntry" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "MoodEntry"    ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "SkinLog"      ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Setting"      ALTER COLUMN "userId" SET NOT NULL;

-- 2. Đổi Primary Key từ (date/key) sang (userId, date/key)
ALTER TABLE "JournalEntry" DROP CONSTRAINT "JournalEntry_pkey", ADD CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("userId", "date");
ALTER TABLE "MoodEntry"    DROP CONSTRAINT "MoodEntry_pkey",    ADD CONSTRAINT "MoodEntry_pkey"    PRIMARY KEY ("userId", "date");
ALTER TABLE "SkinLog"      DROP CONSTRAINT "SkinLog_pkey",      ADD CONSTRAINT "SkinLog_pkey"      PRIMARY KEY ("userId", "date");
ALTER TABLE "Setting"      DROP CONSTRAINT "Setting_pkey",      ADD CONSTRAINT "Setting_pkey"      PRIMARY KEY ("userId", "key");

-- 3. Đổi Unique & Index theo userId
DROP INDEX IF EXISTS "Product_scope_status_idx";
CREATE INDEX IF NOT EXISTS "Product_userId_scope_status_idx" ON "Product"("userId", "scope", "status");

DROP INDEX IF EXISTS "RoutineDay_scope_week_dayIndex_key";
CREATE UNIQUE INDEX IF NOT EXISTS "RoutineDay_userId_scope_week_dayIndex_key" ON "RoutineDay"("userId", "scope", "week", "dayIndex");

DROP INDEX IF EXISTS "Check_date_scope_sectionKey_productId_key";
DROP INDEX IF EXISTS "Check_date_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "Check_userId_date_scope_sectionKey_productId_key" ON "Check"("userId", "date", "scope", "sectionKey", "productId");
CREATE INDEX IF NOT EXISTS "Check_userId_date_idx" ON "Check"("userId", "date");

-- 4. Gắn Foreign Keys tới "user"("id")
ALTER TABLE "Product"          ADD CONSTRAINT "Product_userId_fkey"          FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoutineDay"       ADD CONSTRAINT "RoutineDay_userId_fkey"       FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Check"            ADD CONSTRAINT "Check_userId_fkey"            FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JournalEntry"     ADD CONSTRAINT "JournalEntry_userId_fkey"     FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoodEntry"        ADD CONSTRAINT "MoodEntry_userId_fkey"        FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkinLog"          ADD CONSTRAINT "SkinLog_userId_fkey"          FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Setting"          ADD CONSTRAINT "Setting_userId_fkey"          FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
