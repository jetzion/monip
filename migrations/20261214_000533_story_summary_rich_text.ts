import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Lexical JSON holding the column's text as one plain paragraph (line breaks become spaces). */
const toRichText = (column: string) =>
  sql.raw(`CASE WHEN "${column}" IS NULL THEN NULL ELSE jsonb_build_object('root', jsonb_build_object(
    'type', 'root', 'format', '', 'indent', 0, 'version', 1, 'direction', 'ltr',
    'children', jsonb_build_array(jsonb_build_object(
      'type', 'paragraph', 'format', '', 'indent', 0, 'version', 1, 'direction', 'ltr',
      'textFormat', 0, 'textStyle', '',
      'children', jsonb_build_array(jsonb_build_object(
        'type', 'text', 'text', btrim(regexp_replace("${column}", '\\s+', ' ', 'g')),
        'format', 0, 'style', '', 'mode', 'normal', 'detail', 0, 'version', 1)))))) END`)

/** Replaces a jsonb rich text column with a varchar of its visible text. */
const toPlainText = (table: string, column: string) =>
  sql.raw(`
  ALTER TABLE "${table}" ADD COLUMN "${column}_plain" varchar;
  UPDATE "${table}" SET "${column}_plain" =
    (SELECT string_agg(t #>> '{}', '') FROM jsonb_path_query("${column}", 'strict $.**.text') t);
  ALTER TABLE "${table}" DROP COLUMN "${column}";
  ALTER TABLE "${table}" RENAME COLUMN "${column}_plain" TO "${column}";`)

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "success_stories" ALTER COLUMN "summary" SET DATA TYPE jsonb USING ${toRichText('summary')};
  ALTER TABLE "_success_stories_v" ALTER COLUMN "version_summary" SET DATA TYPE jsonb USING ${toRichText('version_summary')};`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(toPlainText('success_stories', 'summary'))
  await db.execute(toPlainText('_success_stories_v', 'version_summary'))
}
