import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_product_concepts_open_items_asked_of" AS ENUM('salesperson', 'customer', 'supplier', 'specialist');
  CREATE TYPE "public"."enum_product_concepts_decisions_kind" AS ENUM('decision', 'assumption', 'recommendation');
  CREATE TYPE "public"."enum_product_concepts_conversation_from" AS ENUM('staff', 'ai');
  CREATE TABLE "product_concepts_open_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"asked_of" "enum_product_concepts_open_items_asked_of" DEFAULT 'salesperson',
  	"blocking" boolean DEFAULT false,
  	"by_staff" boolean
  );
  
  CREATE TABLE "product_concepts_decisions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_product_concepts_decisions_kind" DEFAULT 'decision',
  	"text" varchar,
  	"by_staff" boolean
  );
  
  CREATE TABLE "product_concepts_conversation" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" "enum_product_concepts_conversation_from" NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by_name" varchar,
  	"text" varchar NOT NULL,
  	"ready" boolean
  );
  
  ALTER TABLE "product_concepts_open_items" ADD CONSTRAINT "product_concepts_open_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_concepts_decisions" ADD CONSTRAINT "product_concepts_decisions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_concepts_conversation" ADD CONSTRAINT "product_concepts_conversation_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "product_concepts_open_items_order_idx" ON "product_concepts_open_items" USING btree ("_order");
  CREATE INDEX "product_concepts_open_items_parent_id_idx" ON "product_concepts_open_items" USING btree ("_parent_id");
  CREATE INDEX "product_concepts_decisions_order_idx" ON "product_concepts_decisions" USING btree ("_order");
  CREATE INDEX "product_concepts_decisions_parent_id_idx" ON "product_concepts_decisions" USING btree ("_parent_id");
  CREATE INDEX "product_concepts_conversation_order_idx" ON "product_concepts_conversation" USING btree ("_order");
  CREATE INDEX "product_concepts_conversation_parent_id_idx" ON "product_concepts_conversation" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "product_concepts_open_items" CASCADE;
  DROP TABLE "product_concepts_decisions" CASCADE;
  DROP TABLE "product_concepts_conversation" CASCADE;
  DROP TYPE "public"."enum_product_concepts_open_items_asked_of";
  DROP TYPE "public"."enum_product_concepts_decisions_kind";
  DROP TYPE "public"."enum_product_concepts_conversation_from";`)
}
