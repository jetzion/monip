import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_expense_reports_lines_category" AS ENUM('airfare', 'trainOrBus', 'taxi', 'mileage', 'parking', 'tolls', 'carRental', 'lodging', 'businessMeal', 'travelMeal', 'perDiem', 'refreshments', 'stationery', 'smallEquipment', 'printing', 'postage', 'phone', 'internet', 'software', 'clientEntertainment', 'eventFee', 'teamMeal', 'training', 'books', 'certification', 'membership', 'courier', 'freight', 'deliveryFee', 'miscellaneous');
  CREATE TYPE "public"."enum_expense_reports_lines_currency" AS ENUM('USD', 'AED', 'AUD', 'BBD', 'BRL', 'BSD', 'CAD', 'CHF', 'CNY', 'DKK', 'DOP', 'EUR', 'GBP', 'HKD', 'ILS', 'INR', 'ISK', 'JMD', 'JPY', 'KRW', 'MXN', 'NOK', 'NZD', 'PLN', 'SEK', 'SGD', 'THB', 'TRY', 'ZAR');
  CREATE TYPE "public"."enum_expense_reports_lines_paid_with" AS ENUM('personalCard', 'personalCash', 'companyCard');
  CREATE TYPE "public"."enum_expense_reports_status" AS ENUM('draft', 'submitted', 'returned', 'approved', 'rejected', 'paid');
  CREATE TYPE "public"."enum_expense_reports_period" AS ENUM('trip', 'month');
  CREATE TABLE "expense_reports_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone,
  	"category" "enum_expense_reports_lines_category",
  	"merchant" varchar,
  	"description" varchar,
  	"amount" numeric,
  	"currency" "enum_expense_reports_lines_currency" DEFAULT 'USD' NOT NULL,
  	"usd_amount" numeric,
  	"paid_with" "enum_expense_reports_lines_paid_with" DEFAULT 'personalCard' NOT NULL,
  	"missing_receipt_reason" varchar
  );
  
  CREATE TABLE "expense_reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"status" "enum_expense_reports_status" DEFAULT 'draft' NOT NULL,
  	"claimant_id" integer,
  	"claimant_name" varchar,
  	"purpose" varchar,
  	"period" "enum_expense_reports_period" DEFAULT 'trip' NOT NULL,
  	"trip_from" timestamp(3) with time zone,
  	"trip_to" timestamp(3) with time zone,
  	"month" varchar,
  	"claimed_total" numeric,
  	"reimbursable_total" numeric,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "expense_reports_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"training_sessions_id" integer,
  	"receipts_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "expense_reports_id" integer;
  ALTER TABLE "expense_reports_lines" ADD CONSTRAINT "expense_reports_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."expense_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "expense_reports" ADD CONSTRAINT "expense_reports_claimant_id_users_id_fk" FOREIGN KEY ("claimant_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "expense_reports_rels" ADD CONSTRAINT "expense_reports_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."expense_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "expense_reports_rels" ADD CONSTRAINT "expense_reports_rels_training_sessions_fk" FOREIGN KEY ("training_sessions_id") REFERENCES "public"."training_sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "expense_reports_rels" ADD CONSTRAINT "expense_reports_rels_receipts_fk" FOREIGN KEY ("receipts_id") REFERENCES "public"."receipts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "expense_reports_lines_order_idx" ON "expense_reports_lines" USING btree ("_order");
  CREATE INDEX "expense_reports_lines_parent_id_idx" ON "expense_reports_lines" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "expense_reports_number_idx" ON "expense_reports" USING btree ("number");
  CREATE INDEX "expense_reports_status_idx" ON "expense_reports" USING btree ("status");
  CREATE INDEX "expense_reports_claimant_idx" ON "expense_reports" USING btree ("claimant_id");
  CREATE INDEX "expense_reports_updated_at_idx" ON "expense_reports" USING btree ("updated_at");
  CREATE INDEX "expense_reports_created_at_idx" ON "expense_reports" USING btree ("created_at");
  CREATE INDEX "expense_reports_rels_order_idx" ON "expense_reports_rels" USING btree ("order");
  CREATE INDEX "expense_reports_rels_parent_idx" ON "expense_reports_rels" USING btree ("parent_id");
  CREATE INDEX "expense_reports_rels_path_idx" ON "expense_reports_rels" USING btree ("path");
  CREATE INDEX "expense_reports_rels_training_sessions_id_idx" ON "expense_reports_rels" USING btree ("training_sessions_id");
  CREATE INDEX "expense_reports_rels_receipts_id_idx" ON "expense_reports_rels" USING btree ("receipts_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_expense_reports_fk" FOREIGN KEY ("expense_reports_id") REFERENCES "public"."expense_reports"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_expense_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("expense_reports_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "expense_reports_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "expense_reports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "expense_reports_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "expense_reports_lines" CASCADE;
  DROP TABLE "expense_reports" CASCADE;
  DROP TABLE "expense_reports_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_expense_reports_fk";
  
  DROP INDEX "payload_locked_documents_rels_expense_reports_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "expense_reports_id";
  DROP TYPE "public"."enum_expense_reports_lines_category";
  DROP TYPE "public"."enum_expense_reports_lines_currency";
  DROP TYPE "public"."enum_expense_reports_lines_paid_with";
  DROP TYPE "public"."enum_expense_reports_status";
  DROP TYPE "public"."enum_expense_reports_period";`)
}
