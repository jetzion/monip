import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "product_concepts_files" ADD COLUMN "ai_generated" boolean;
  ALTER TABLE "product_concepts_conversation" ADD COLUMN "image_idea" varchar;
  ALTER TABLE "concept_files" ADD COLUMN "ai_generated" boolean;
  ALTER TABLE "concept_revisions_files" ADD COLUMN "ai_generated" boolean;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "product_concepts_files" DROP COLUMN "ai_generated";
  ALTER TABLE "product_concepts_conversation" DROP COLUMN "image_idea";
  ALTER TABLE "concept_files" DROP COLUMN "ai_generated";
  ALTER TABLE "concept_revisions_files" DROP COLUMN "ai_generated";`)
}
