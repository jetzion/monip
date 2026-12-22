import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "expense_policy" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"receipt_from" numeric DEFAULT 75 NOT NULL,
  	"trip_margin" numeric DEFAULT 2 NOT NULL,
  	"submit_within" numeric DEFAULT 30 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "expense_policy" CASCADE;`)
}
