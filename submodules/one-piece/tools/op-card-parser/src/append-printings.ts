import ts from "typescript";

/** Only extend a literal printing list. The first printing, existing IDs,
 * helper calls and authored gameplay must stay byte-for-byte unchanged. */
export function appendPrintings(source: string, cardId: string, entries: string): string {
  const file = ts.createSourceFile("card.ts", source, ts.ScriptTarget.Latest, true);
  const arrays: ts.ArrayLiteralExpression[] = [];
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      const field = (name: string) => {
        for (const prop of node.properties) {
          if (ts.isPropertyAssignment(prop) && prop.name.getText(file) === name)
            return prop.initializer;
        }
      };
      const canonical = field("canonicalId");
      if (canonical && ts.isStringLiteral(canonical) && canonical.text === cardId) {
        const list = field("printings");
        if (list && ts.isArrayLiteralExpression(list)) arrays.push(list);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  const list = arrays[0];
  if (!list || arrays.length !== 1 || !list.elements.length) {
    throw new Error(`Expected one populated printings array for ${cardId}`);
  }
  const last = list.elements.at(-1)!;
  const close = list.end - 1;
  if (!/^\s*,?\s*$/.test(source.slice(last.end, close))) {
    throw new Error(`Check trailing comment in ${cardId} printings`);
  }
  const start = list.getStart(file) + 1;
  const existing = source.slice(start, last.end);
  const prefix = existing.startsWith("\n") ? existing : "\n    " + existing;
  return source.slice(0, start) + prefix + ",\n" + entries + "\n  " + source.slice(close);
}
