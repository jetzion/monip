import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "profile_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"owner_id" integer,
  	"prefix" varchar DEFAULT '',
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
  
  ALTER TABLE "users" ADD COLUMN "title" varchar;
  ALTER TABLE "users" ADD COLUMN "phone" varchar;
  ALTER TABLE "users" ADD COLUMN "office_id" integer;
  ALTER TABLE "users" ADD COLUMN "time_zone" varchar;
  ALTER TABLE "users" ADD COLUMN "photo_id" integer;
  ALTER TABLE "users" ADD COLUMN "active" boolean DEFAULT true;
  ALTER TABLE "users" ADD COLUMN "trainer_id" integer;
  ALTER TABLE "users" ADD COLUMN "admin_notes" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "profile_photos_id" integer;
  ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "profile_photos_owner_idx" ON "profile_photos" USING btree ("owner_id");
  CREATE INDEX "profile_photos_updated_at_idx" ON "profile_photos" USING btree ("updated_at");
  CREATE INDEX "profile_photos_created_at_idx" ON "profile_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "profile_photos_filename_idx" ON "profile_photos" USING btree ("filename");
  ALTER TABLE "users" ADD CONSTRAINT "users_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_photo_id_profile_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."profile_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_trainer_id_trainers_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_profile_photos_fk" FOREIGN KEY ("profile_photos_id") REFERENCES "public"."profile_photos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_office_idx" ON "users" USING btree ("office_id");
  CREATE INDEX "users_photo_idx" ON "users" USING btree ("photo_id");
  CREATE UNIQUE INDEX "users_trainer_idx" ON "users" USING btree ("trainer_id");
  CREATE INDEX "payload_locked_documents_rels_profile_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("profile_photos_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "profile_photos" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "profile_photos" CASCADE;
  ALTER TABLE "users" DROP CONSTRAINT "users_office_id_offices_id_fk";
  
  ALTER TABLE "users" DROP CONSTRAINT "users_photo_id_profile_photos_id_fk";
  
  ALTER TABLE "users" DROP CONSTRAINT "users_trainer_id_trainers_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_profile_photos_fk";
  
  DROP INDEX "users_office_idx";
  DROP INDEX "users_photo_idx";
  DROP INDEX "users_trainer_idx";
  DROP INDEX "payload_locked_documents_rels_profile_photos_id_idx";
  ALTER TABLE "users" DROP COLUMN "title";
  ALTER TABLE "users" DROP COLUMN "phone";
  ALTER TABLE "users" DROP COLUMN "office_id";
  ALTER TABLE "users" DROP COLUMN "time_zone";
  ALTER TABLE "users" DROP COLUMN "photo_id";
  ALTER TABLE "users" DROP COLUMN "active";
  ALTER TABLE "users" DROP COLUMN "trainer_id";
  ALTER TABLE "users" DROP COLUMN "admin_notes";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "profile_photos_id";`)
}
