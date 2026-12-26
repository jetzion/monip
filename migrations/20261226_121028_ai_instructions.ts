import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ai_instructions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"note" varchar,
  	"questions" varchar,
  	"specification" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_ai_instructions_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_note" varchar,
  	"version_questions" varchar,
  	"version_specification" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE INDEX "_ai_instructions_v_created_at_idx" ON "_ai_instructions_v" USING btree ("created_at");
  CREATE INDEX "_ai_instructions_v_updated_at_idx" ON "_ai_instructions_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ai_instructions" CASCADE;
  DROP TABLE "_ai_instructions_v" CASCADE;`)
}
