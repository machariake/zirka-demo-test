import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TYPE "public"."enum_features_site_theme" ADD VALUE IF NOT EXISTS 'christmas';
  `)
}

export async function down(): Promise<void> {
  // Postgres enum values are kept in place on down-migration to avoid breaking existing rows.
}
