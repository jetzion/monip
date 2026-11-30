import type { BeforeListTableServerProps } from "payload";

import { EMPTY_HINTS, isFiltered } from "@/lib/admin/empty-hints";

/**
 * Above an empty list (no search or filter), says what the collection is for and
 * what to do first, in place of Payload's generic "No results found".
 */
export function EmptyListHint({ collectionConfig, data, searchParams }: BeforeListTableServerProps) {
  const hint = EMPTY_HINTS[collectionConfig.slug];
  if (!hint || data.totalDocs > 0 || isFiltered(searchParams)) return null;
  return (
    <div className="empty-list-hint">
      <h3>{hint.title}</h3>
      <p>{hint.text}</p>
    </div>
  );
}
