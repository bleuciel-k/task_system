/** Tiny unique-id helper (no native crypto dependency needed for local data). */
export function uid(): string {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  );
}
