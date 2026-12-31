/** These printings have the same Preview behavior as the supplied generic
 * side cards. Keep their game IDs. Remove a mapping when its own CDN asset
 * has been verified, so it can also appear as a distinct art choice. */
const pending = new Map([
  ["C-002", "C-001"],
  ["C-003", "C-001"],
  ["C-004", "C-001"],
  ["C-005", "C-001"],
  ["CP-001-yankees", "C-001"],
  ["S-001-illustrated", "S-001"],
]);

export function narutoFaceId(id: string): string {
  return pending.get(id) ?? id;
}

export function narutoCardImageUrl(id: string): string {
  return (
    "https://cdn.tcg.online/public/naruto/cards/" + encodeURIComponent(narutoFaceId(id)) + ".webp"
  );
}
