import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_trainers_color" AS ENUM('teal', 'lime', 'olive', 'yellow', 'beige', 'orange', 'brown', 'pink', 'fuchsia', 'violet', 'gray', 'black');
  ALTER TABLE "trainers" ADD COLUMN "color" "enum_trainers_color";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trainers" DROP COLUMN "color";
  DROP TYPE "public"."enum_trainers_color";`)
}
