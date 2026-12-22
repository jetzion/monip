import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "training_plans" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"owner_id" integer NOT NULL,
  	"current" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "training_plans_id" integer;
  ALTER TABLE "training_plans" ADD CONSTRAINT "training_plans_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "training_plans_owner_idx" ON "training_plans" USING btree ("owner_id");
  CREATE INDEX "training_plans_updated_at_idx" ON "training_plans" USING btree ("updated_at");
  CREATE INDEX "training_plans_created_at_idx" ON "training_plans" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_training_plans_fk" FOREIGN KEY ("training_plans_id") REFERENCES "public"."training_plans"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_training_plans_id_idx" ON "payload_locked_documents_rels" USING btree ("training_plans_id");`)

  // The one shared plan becomes the plan of the person who made it (matched by email).
  await db.execute(sql`
   INSERT INTO "training_plans" ("owner_id", "current")
   SELECT "users"."id", "training_plan"."current"
   FROM "training_plan" JOIN "users" ON "users"."email" = "training_plan"."current"->>'createdBy'
   WHERE "training_plan"."current" IS NOT NULL
   ON CONFLICT DO NOTHING;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "training_plans" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "training_plans" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_training_plans_fk";
  
  DROP INDEX "payload_locked_documents_rels_training_plans_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "training_plans_id";`)
}
