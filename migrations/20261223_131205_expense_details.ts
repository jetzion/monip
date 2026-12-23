import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "expense_policy_mileage_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"rate" numeric NOT NULL
  );
  
  CREATE TABLE "expense_policy_meal_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"place" varchar NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"daily" numeric NOT NULL
  );
  
  ALTER TABLE "expense_reports_lines" ADD COLUMN "people" varchar;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "place" varchar;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "partial_day" boolean DEFAULT false;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "route_from" varchar;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "route_to" varchar;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "miles" numeric;
  ALTER TABLE "expense_reports_lines" ADD COLUMN "nights" numeric;
  ALTER TABLE "expense_policy" ADD COLUMN "over_hotel_rate" numeric DEFAULT 25 NOT NULL;
  ALTER TABLE "expense_policy_mileage_rates" ADD CONSTRAINT "expense_policy_mileage_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."expense_policy"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "expense_policy_meal_rates" ADD CONSTRAINT "expense_policy_meal_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."expense_policy"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "expense_policy_mileage_rates_order_idx" ON "expense_policy_mileage_rates" USING btree ("_order");
  CREATE INDEX "expense_policy_mileage_rates_parent_id_idx" ON "expense_policy_mileage_rates" USING btree ("_parent_id");
  CREATE INDEX "expense_policy_meal_rates_order_idx" ON "expense_policy_meal_rates" USING btree ("_order");
  CREATE INDEX "expense_policy_meal_rates_parent_id_idx" ON "expense_policy_meal_rates" USING btree ("_parent_id");`)
  // The settings' starting values only reach a policy never saved before; one already saved gets them here.
  await db.execute(sql`
  INSERT INTO "expense_policy_mileage_rates" ("_order", "_parent_id", "id", "from", "rate")
  SELECT r.n, p."id", md5(random()::text), r.day::timestamptz, r.rate FROM "expense_policy" p,
  (VALUES (1, '2026-01-01T12:00:00Z', 0.725), (2, '2026-07-01T12:00:00Z', 0.76)) AS r(n, day, rate);

  INSERT INTO "expense_policy_meal_rates" ("_order", "_parent_id", "id", "place", "from", "daily")
  SELECT r.n, p."id", md5(random()::text), r.place, '2026-10-01T12:00:00Z', r.daily FROM "expense_policy" p,
  (VALUES (1, 'Miami, Florida', 92), (2, 'Fort Lauderdale, Florida', 86), (3, 'Port Canaveral, Florida', 74), (4, 'Tampa, Florida', 80),
  (5, 'Galveston, Texas', 74), (6, 'Seattle, Washington', 92), (7, 'Los Angeles, California', 86), (8, 'Elsewhere in the US (standard rate)', 68)) AS r(n, place, daily);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "expense_policy_mileage_rates" CASCADE;
  DROP TABLE "expense_policy_meal_rates" CASCADE;
  ALTER TABLE "expense_reports_lines" DROP COLUMN "people";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "place";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "partial_day";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "route_from";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "route_to";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "miles";
  ALTER TABLE "expense_reports_lines" DROP COLUMN "nights";
  ALTER TABLE "expense_policy" DROP COLUMN "over_hotel_rate";`)
}
