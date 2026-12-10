import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products" ADD COLUMN "seo_ai_instructions" varchar;
  ALTER TABLE "_products_v" ADD COLUMN "version_seo_ai_instructions" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products" DROP COLUMN "seo_ai_instructions";
  ALTER TABLE "_products_v" DROP COLUMN "version_seo_ai_instructions";`)
}
