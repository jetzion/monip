import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_expense_reports_history_action" AS ENUM('submit', 'withdraw', 'approve', 'return', 'reject', 'reopen', 'pay');
  CREATE TYPE "public"."enum_receipts_report_status" AS ENUM('draft', 'submitted', 'returned', 'approved', 'rejected', 'paid');
  CREATE TABLE "expense_reports_history" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"action" "enum_expense_reports_history_action" NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by_id" integer,
  	"by_name" varchar,
  	"comment" varchar
  );
  
  ALTER TABLE "expense_reports_lines" ADD COLUMN "approved_amount" numeric;
  ALTER TABLE "expense_reports" ADD COLUMN "approved_total" numeric;
  ALTER TABLE "expense_reports" ADD COLUMN "submitted_at" timestamp(3) with time zone;
  ALTER TABLE "expense_reports" ADD COLUMN "paid_on" timestamp(3) with time zone;
  ALTER TABLE "expense_reports" ADD COLUMN "paid_method" varchar;
  ALTER TABLE "expense_reports" ADD COLUMN "paid_reference" varchar;
  ALTER TABLE "receipts" ADD COLUMN "report_status" "enum_receipts_report_status" DEFAULT 'draft' NOT NULL;
  ALTER TABLE "expense_reports_history" ADD CONSTRAINT "expense_reports_history_by_id_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "expense_reports_history" ADD CONSTRAINT "expense_reports_history_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."expense_reports"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "expense_reports_history_order_idx" ON "expense_reports_history" USING btree ("_order");
  CREATE INDEX "expense_reports_history_parent_id_idx" ON "expense_reports_history" USING btree ("_parent_id");
  CREATE INDEX "expense_reports_history_by_idx" ON "expense_reports_history" USING btree ("by_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "expense_reports_history" CASCADE;
  ALTER TABLE "expense_reports_lines" DROP COLUMN "approved_amount";
  ALTER TABLE "expense_reports" DROP COLUMN "approved_total";
  ALTER TABLE "expense_reports" DROP COLUMN "submitted_at";
  ALTER TABLE "expense_reports" DROP COLUMN "paid_on";
  ALTER TABLE "expense_reports" DROP COLUMN "paid_method";
  ALTER TABLE "expense_reports" DROP COLUMN "paid_reference";
  ALTER TABLE "receipts" DROP COLUMN "report_status";
  DROP TYPE "public"."enum_expense_reports_history_action";
  DROP TYPE "public"."enum_receipts_report_status";`)
}
