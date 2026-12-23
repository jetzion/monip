import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "expense_policy" ADD COLUMN "email_approvers" boolean DEFAULT true;
  ALTER TABLE "expense_policy" ADD COLUMN "email_supervisor_reports" boolean DEFAULT false;
  ALTER TABLE "expense_policy" ADD COLUMN "email_claimants" boolean DEFAULT true;
  ALTER TABLE "expense_policy" ADD COLUMN "email_trainers" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "expense_policy" DROP COLUMN "email_approvers";
  ALTER TABLE "expense_policy" DROP COLUMN "email_supervisor_reports";
  ALTER TABLE "expense_policy" DROP COLUMN "email_claimants";
  ALTER TABLE "expense_policy" DROP COLUMN "email_trainers";`)
}
