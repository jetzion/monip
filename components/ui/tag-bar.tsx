/**
 * White bar directly under a page header, holding a row of tags (catalog
 * categories, service links). It sticks below the site header while the page
 * scrolls (offset set by `.tag-bar` in globals.css).
 */
export function TagBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="tag-bar sticky z-40 border-b border-border bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">{children}</div>
    </div>
  );
}
