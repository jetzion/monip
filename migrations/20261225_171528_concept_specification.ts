import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_product_concepts_files_standing" AS ENUM('illustrative', 'approved');
  CREATE TYPE "public"."enum_concept_revisions_files_standing" AS ENUM('illustrative', 'approved');
  CREATE TABLE "product_concepts_spec_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "concept_revisions_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "concept_revisions_files" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer NOT NULL,
  	"number" numeric NOT NULL,
  	"note" varchar,
  	"standing" "enum_concept_revisions_files_standing" NOT NULL
  );
  
  CREATE TABLE "concept_revisions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"concept_id" integer NOT NULL,
  	"revision" numeric NOT NULL,
  	"name" varchar NOT NULL,
  	"changes" varchar,
  	"readiness" varchar,
  	"target_cost" numeric,
  	"approved_by_id" integer,
  	"approved_by_name" varchar NOT NULL,
  	"approved_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "product_concepts_files" ADD COLUMN "standing" "enum_product_concepts_files_standing" DEFAULT 'illustrative' NOT NULL;
  ALTER TABLE "product_concepts_files" ADD COLUMN "in_spec" boolean DEFAULT true;
  ALTER TABLE "product_concepts" ADD COLUMN "spec_changes" varchar;
  ALTER TABLE "product_concepts" ADD COLUMN "spec_readiness" varchar;
  ALTER TABLE "product_concepts" ADD COLUMN "spec_is_current" boolean;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "concept_revisions_id" integer;
  ALTER TABLE "product_concepts_spec_sections" ADD CONSTRAINT "product_concepts_spec_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "concept_revisions_sections" ADD CONSTRAINT "concept_revisions_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."concept_revisions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "concept_revisions_files" ADD CONSTRAINT "concept_revisions_files_file_id_concept_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."concept_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "concept_revisions_files" ADD CONSTRAINT "concept_revisions_files_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."concept_revisions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "concept_revisions" ADD CONSTRAINT "concept_revisions_concept_id_product_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."product_concepts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "concept_revisions" ADD CONSTRAINT "concept_revisions_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "product_concepts_spec_sections_order_idx" ON "product_concepts_spec_sections" USING btree ("_order");
  CREATE INDEX "product_concepts_spec_sections_parent_id_idx" ON "product_concepts_spec_sections" USING btree ("_parent_id");
  CREATE INDEX "concept_revisions_sections_order_idx" ON "concept_revisions_sections" USING btree ("_order");
  CREATE INDEX "concept_revisions_sections_parent_id_idx" ON "concept_revisions_sections" USING btree ("_parent_id");
  CREATE INDEX "concept_revisions_files_order_idx" ON "concept_revisions_files" USING btree ("_order");
  CREATE INDEX "concept_revisions_files_parent_id_idx" ON "concept_revisions_files" USING btree ("_parent_id");
  CREATE INDEX "concept_revisions_files_file_idx" ON "concept_revisions_files" USING btree ("file_id");
  CREATE INDEX "concept_revisions_concept_idx" ON "concept_revisions" USING btree ("concept_id");
  CREATE INDEX "concept_revisions_approved_by_idx" ON "concept_revisions" USING btree ("approved_by_id");
  CREATE INDEX "concept_revisions_updated_at_idx" ON "concept_revisions" USING btree ("updated_at");
  CREATE INDEX "concept_revisions_created_at_idx" ON "concept_revisions" USING btree ("created_at");
  CREATE UNIQUE INDEX "concept_revision_idx" ON "concept_revisions" USING btree ("concept_id","revision");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_concept_revisions_fk" FOREIGN KEY ("concept_revisions_id") REFERENCES "public"."concept_revisions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_concept_revisions_id_idx" ON "payload_locked_documents_rels" USING btree ("concept_revisions_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "product_concepts_spec_sections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "concept_revisions_sections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "concept_revisions_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "concept_revisions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "product_concepts_spec_sections" CASCADE;
  DROP TABLE "concept_revisions_sections" CASCADE;
  DROP TABLE "concept_revisions_files" CASCADE;
  DROP TABLE "concept_revisions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_concept_revisions_fk";
  
  DROP INDEX "payload_locked_documents_rels_concept_revisions_id_idx";
  ALTER TABLE "product_concepts_files" DROP COLUMN "standing";
  ALTER TABLE "product_concepts_files" DROP COLUMN "in_spec";
  ALTER TABLE "product_concepts" DROP COLUMN "spec_changes";
  ALTER TABLE "product_concepts" DROP COLUMN "spec_readiness";
  ALTER TABLE "product_concepts" DROP COLUMN "spec_is_current";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "concept_revisions_id";
  DROP TYPE "public"."enum_product_concepts_files_standing";
  DROP TYPE "public"."enum_concept_revisions_files_standing";`)
}
