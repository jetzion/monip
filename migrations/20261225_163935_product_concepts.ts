import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_product_concepts_history_action" AS ENUM('start-review', 'request-approval', 'withdraw', 'approve', 'return', 'send', 'revise', 'hold', 'resume', 'close', 'reopen');
  CREATE TYPE "public"."enum_product_concepts_status" AS ENUM('draft', 'inDiscovery', 'readyForApproval', 'readyForFactory', 'withFactory', 'onHold', 'closed');
  CREATE TYPE "public"."enum_product_concepts_paused_from" AS ENUM('draft', 'inDiscovery', 'readyForApproval', 'readyForFactory', 'withFactory');
  CREATE TYPE "public"."enum_product_concepts_outcome" AS ENUM('production', 'notGoingAhead');
  CREATE TYPE "public"."enum_concept_quotes_currency" AS ENUM('USD', 'CNY', 'EUR', 'HKD', 'GBP');
  CREATE TABLE "product_concepts_files" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer NOT NULL,
  	"note" varchar
  );
  
  CREATE TABLE "product_concepts_history" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"action" "enum_product_concepts_history_action" NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by_id" integer,
  	"by_name" varchar,
  	"comment" varchar
  );
  
  CREATE TABLE "product_concepts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"customer_name" varchar,
  	"target_cost" numeric,
  	"factory_name" varchar,
  	"sent_on" timestamp(3) with time zone,
  	"factory_questions" varchar,
  	"sample_results" varchar,
  	"status" "enum_product_concepts_status" DEFAULT 'draft' NOT NULL,
  	"revision" numeric DEFAULT 1 NOT NULL,
  	"submitter_id" integer,
  	"submitter_name" varchar,
  	"paused_from" "enum_product_concepts_paused_from",
  	"outcome" "enum_product_concepts_outcome",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "concept_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"prefix" varchar DEFAULT 'concept-files',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "concept_quotes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"concept_id" integer NOT NULL,
  	"factory_name" varchar NOT NULL,
  	"amount" numeric NOT NULL,
  	"currency" "enum_concept_quotes_currency" DEFAULT 'USD' NOT NULL,
  	"quantity" numeric,
  	"quoted_on" timestamp(3) with time zone NOT NULL,
  	"note" varchar,
  	"prefix" varchar DEFAULT 'concept-quotes',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_concepts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "concept_files_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "concept_quotes_id" integer;
  ALTER TABLE "product_concepts_files" ADD CONSTRAINT "product_concepts_files_file_id_concept_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."concept_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_concepts_files" ADD CONSTRAINT "product_concepts_files_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_concepts_history" ADD CONSTRAINT "product_concepts_history_by_id_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_concepts_history" ADD CONSTRAINT "product_concepts_history_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_concepts" ADD CONSTRAINT "product_concepts_submitter_id_users_id_fk" FOREIGN KEY ("submitter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "concept_quotes" ADD CONSTRAINT "concept_quotes_concept_id_product_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."product_concepts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "product_concepts_files_order_idx" ON "product_concepts_files" USING btree ("_order");
  CREATE INDEX "product_concepts_files_parent_id_idx" ON "product_concepts_files" USING btree ("_parent_id");
  CREATE INDEX "product_concepts_files_file_idx" ON "product_concepts_files" USING btree ("file_id");
  CREATE INDEX "product_concepts_history_order_idx" ON "product_concepts_history" USING btree ("_order");
  CREATE INDEX "product_concepts_history_parent_id_idx" ON "product_concepts_history" USING btree ("_parent_id");
  CREATE INDEX "product_concepts_history_by_idx" ON "product_concepts_history" USING btree ("by_id");
  CREATE INDEX "product_concepts_status_idx" ON "product_concepts" USING btree ("status");
  CREATE INDEX "product_concepts_submitter_idx" ON "product_concepts" USING btree ("submitter_id");
  CREATE INDEX "product_concepts_updated_at_idx" ON "product_concepts" USING btree ("updated_at");
  CREATE INDEX "product_concepts_created_at_idx" ON "product_concepts" USING btree ("created_at");
  CREATE INDEX "concept_files_updated_at_idx" ON "concept_files" USING btree ("updated_at");
  CREATE INDEX "concept_files_created_at_idx" ON "concept_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "concept_files_filename_idx" ON "concept_files" USING btree ("filename");
  CREATE INDEX "concept_quotes_concept_idx" ON "concept_quotes" USING btree ("concept_id");
  CREATE INDEX "concept_quotes_updated_at_idx" ON "concept_quotes" USING btree ("updated_at");
  CREATE INDEX "concept_quotes_created_at_idx" ON "concept_quotes" USING btree ("created_at");
  CREATE UNIQUE INDEX "concept_quotes_filename_idx" ON "concept_quotes" USING btree ("filename");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_concepts_fk" FOREIGN KEY ("product_concepts_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_concept_files_fk" FOREIGN KEY ("concept_files_id") REFERENCES "public"."concept_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_concept_quotes_fk" FOREIGN KEY ("concept_quotes_id") REFERENCES "public"."concept_quotes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_product_concepts_id_idx" ON "payload_locked_documents_rels" USING btree ("product_concepts_id");
  CREATE INDEX "payload_locked_documents_rels_concept_files_id_idx" ON "payload_locked_documents_rels" USING btree ("concept_files_id");
  CREATE INDEX "payload_locked_documents_rels_concept_quotes_id_idx" ON "payload_locked_documents_rels" USING btree ("concept_quotes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "product_concepts_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_concepts_history" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_concepts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "concept_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "concept_quotes" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "product_concepts_files" CASCADE;
  DROP TABLE "product_concepts_history" CASCADE;
  DROP TABLE "product_concepts" CASCADE;
  DROP TABLE "concept_files" CASCADE;
  DROP TABLE "concept_quotes" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_product_concepts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_concept_files_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_concept_quotes_fk";
  
  DROP INDEX "payload_locked_documents_rels_product_concepts_id_idx";
  DROP INDEX "payload_locked_documents_rels_concept_files_id_idx";
  DROP INDEX "payload_locked_documents_rels_concept_quotes_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "product_concepts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "concept_files_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "concept_quotes_id";
  DROP TYPE "public"."enum_product_concepts_history_action";
  DROP TYPE "public"."enum_product_concepts_status";
  DROP TYPE "public"."enum_product_concepts_paused_from";
  DROP TYPE "public"."enum_product_concepts_outcome";
  DROP TYPE "public"."enum_concept_quotes_currency";`)
}
