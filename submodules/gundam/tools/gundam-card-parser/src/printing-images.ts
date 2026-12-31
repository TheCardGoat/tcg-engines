import ts from "typescript";

type Printing = { artId: string; imageUrl: string };
type Metadata = { id: string; printings: readonly Printing[] };

function property(object: ts.ObjectLiteralExpression, key: string) {
  for (const entry of object.properties) {
    if (
      ts.isPropertyAssignment(entry) &&
      (ts.isIdentifier(entry.name) || ts.isStringLiteral(entry.name)) &&
      entry.name.text === key
    )
      return entry.initializer;
  }
}
function literal(object: ts.ObjectLiteralExpression, key: string) {
  const value = property(object, key);
  if (!value) return;
  if (!ts.isStringLiteral(value)) throw new Error("Expected literal " + key);
  return value;
}

function projectImage(artId: string, url: string): boolean {
  const path = url.match(
    /^https:\/\/(?:cdn|r2)\.tcg\.online\/public\/gundam\/cards\/[\w-]+\/([\w-]+)\.webp$/,
  );
  return path !== null && path[1] === artId;
}

/** Patch only display strings. Keep the selected printing, authored effects,
 * publisher reference and any project path pinned by an earlier release. */
export function syncPrintingImages(source: string, metadata: Metadata): string {
  const available = new Map<string, string>();
  for (const { artId, imageUrl } of metadata.printings) {
    if (!imageUrl) continue;
    if (!projectImage(artId, imageUrl)) throw new Error("Unexpected project file for " + artId);
    if (available.has(artId) && available.get(artId) !== imageUrl)
      throw new Error("Conflicting paths for " + artId);
    available.set(artId, imageUrl);
  }
  const file = ts.createSourceFile("card.ts", source, ts.ScriptTarget.Latest);
  const edits: { from: number; to: number; value: string }[] = [];
  const update = (object: ts.ObjectLiteralExpression, artId: string) => {
    const image = literal(object, "imageUrl");
    if (!image || projectImage(artId, image.text)) return;
    if (image.text && image.text !== literal(object, "sourceImageUrl")?.text)
      throw new Error("Unrecognized display image for " + artId);
    const next = available.get(artId) ?? "";
    if (next !== image.text)
      edits.push({ from: image.getStart(file), to: image.end, value: JSON.stringify(next) });
  };
  function visit(node: ts.Node): void {
    if (ts.isObjectLiteralExpression(node)) {
      const list = property(node, "printings");
      if (list && ts.isArrayLiteralExpression(list)) {
        const selected = literal(node, "selectedPrintingId")?.text ?? metadata.id;
        for (const entry of list.elements) {
          if (!ts.isObjectLiteralExpression(entry))
            throw new Error("Expected printing on " + metadata.id);
          const art = literal(entry, "artId")?.text;
          if (!art) throw new Error("Missing art ID on " + metadata.id);
          update(entry, art);
          if (literal(entry, "id")?.text === selected) update(node, art);
        }
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  let result = source;
  for (const { from, to, value } of edits.sort((a, b) => b.from - a.from))
    result = result.slice(0, from) + value + result.slice(to);
  return result;
}
