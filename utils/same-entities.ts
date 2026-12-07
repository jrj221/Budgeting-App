/**
 * Cheap "did the poll actually change anything" check — compares by id + serialized
 * content rather than array identity, since a poll fetches a fresh array every time
 * regardless of whether anything actually changed server-side.
 */
export function sameEntities<T extends { id: string }>(prev: T[], next: T[]): boolean {
  if (prev.length !== next.length) return false;
  const prevById = new Map(prev.map((t) => [t.id, t]));
  for (const t of next) {
    const existing = prevById.get(t.id);
    if (!existing) return false;
    if (JSON.stringify(existing) !== JSON.stringify(t)) return false;
  }
  return true;
}
