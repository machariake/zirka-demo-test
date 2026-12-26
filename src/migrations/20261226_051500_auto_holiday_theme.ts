import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "auto_holiday_theme" boolean DEFAULT true;
    UPDATE "features" SET "auto_holiday_theme" = true WHERE "auto_holiday_theme" IS NULL;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "features" DROP COLUMN IF EXISTS "auto_holiday_theme";
  `)
}
