/**
 * A parser can return a well-typed effect which does nothing. Inspect nested
 * instructions before accepting a match between generated and runtime data.
 * An empty top-level array is legal for a keyword-only or textless card.
 */
export function hasIncompleteDirective(node: unknown): boolean {
  if (node === null || typeof node !== "object") return false;
  if (Array.isArray(node)) return node.some(hasIncompleteDirective);
  return Object.entries(node).some(([key, value]) => {
    if (key === "action" && value === "unparsedText") return true;
    if (
      ["directives", "thenDirectives", "elseDirectives", "options"].includes(key) &&
      (!Array.isArray(value) || value.length === 0)
    )
      return true;
    return hasIncompleteDirective(value);
  });
}
