/**
 * Suggested alt text from a file name: the name without its last extension,
 * e.g. "Hero_jewelry-store.jpeg" -> "Hero_jewelry-store".
 */
export function altFromFilename(filename: string): string {
  return filename.replace(/\.[^.]*$/, "");
}
