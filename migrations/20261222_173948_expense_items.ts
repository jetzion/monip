import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "expense_reports_lines_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"description" varchar,
  	"amount" numeric
  );
  
  ALTER TABLE "expense_reports_lines" ADD COLUMN "needs_check" boolean DEFAULT false;
  ALTER TABLE "expense_reports_lines_items" ADD CONSTRAINT "expense_reports_lines_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."expense_reports_lines"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "expense_reports_lines_items_order_idx" ON "expense_reports_lines_items" USING btree ("_order");
  CREATE INDEX "expense_reports_lines_items_parent_id_idx" ON "expense_reports_lines_items" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "expense_reports_lines_items" CASCADE;
  ALTER TABLE "expense_reports_lines" DROP COLUMN "needs_check";`)
}
