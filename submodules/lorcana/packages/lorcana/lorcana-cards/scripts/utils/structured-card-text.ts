import type { CardText, CardTextEntry } from "@tcg/lorcana-types";
import { matchKeywordAtStart } from "./keyword-dictionary";

const EFFECT_WORDS = [
  "When",
  "Whenever",
  "At",
  "During",
  "While",
  "If",
  "Your",
  "This",
  "Each",
  "Chosen",
  "Choose",
  "Deal",
  "Draw",
  "Banish",
  "Return",
  "Put",
  "Ready",
  "Move",
  "Gain",
  "Pay",
  "Look",
  "Reveal",
  "Shuffle",
  "Remove",
  "Play",
  "You",
];

const EFFECT_WORD_PATTERN = new RegExp(`\\b(?:${EFFECT_WORDS.join("|")})\\b`, "g");
const ACTIVATED_SEPARATOR_PATTERN =
  /^(?<title>[A-Z0-9][A-Z0-9'",.!?&/:;+-]*(?: [A-Z0-9][A-Z0-9'",.!?&/:;+-]*)*)(?<description> .*(?:—|–| - ).+)$/;
const SINGLE_QUOTE_VARIANTS = /[’‘‛ʼ]/g;
const DOUBLE_QUOTE_VARIANTS = /[“”„‟]/g;
const DASH_SEPARATOR_VARIANTS = /[ \t]+(?:—|–|―|−|-)[ \t]+/g;
const ELLIPSIS_VARIANTS = /…/g;
const NON_BREAKING_SPACES = /\u00a0/g;

export function normalizeCardTextContent(text: string): string {
  return text
    .replace(NON_BREAKING_SPACES, " ")
    .replace(SINGLE_QUOTE_VARIANTS, "'")
    .replace(DOUBLE_QUOTE_VARIANTS, '"')
    .replace(DASH_SEPARATOR_VARIANTS, " — ")
    .replace(ELLIPSIS_VARIANTS, "...");
}

export function normalizeCardTextEntries(entries: CardTextEntry[]): CardTextEntry[] {
  return entries.map((entry) => ({
    title: normalizeCardTextContent(entry.title),
    ...(entry.description ? { description: normalizeCardTextContent(entry.description) } : {}),
  }));
}

export function cardTextToPlainString(text: CardText): string {
  if (typeof text === "string") return text;
  return text
    .map(({ title, description }) => (description ? `${title} ${description}` : title))
    .join(" ");
}

export function shouldUsePlainStringCardText(entries: CardTextEntry[]): boolean {
  return entries.length === 1 && !entries[0]?.description;
}

export function cardTextEntriesToCardText(entries: CardTextEntry[]): CardText {
  if (entries.length === 0) return "";
  if (shouldUsePlainStringCardText(entries)) {
    return entries[0]!.title;
  }
  return entries;
}

function buildLogicalSegments(text: string): string[] {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .replace(/%/g, "\n") // Ravensburger uses % as ability separator
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const segments: string[] = [];
  let currentSegment = "";

  for (const line of lines) {
    if (line.startsWith("- ") && currentSegment) {
      currentSegment = `${currentSegment}\n${line}`;
      continue;
    }

    if (currentSegment) {
      segments.push(currentSegment);
    }

    currentSegment = line;
  }

  if (currentSegment) {
    segments.push(currentSegment);
  }

  return segments;
}

function isLikelyAllCapsTitle(prefix: string): boolean {
  return (
    /[A-Z]/.test(prefix) &&
    !/[a-z]/.test(prefix) &&
    !/[{}]/.test(prefix) &&
    !prefix.includes("—") &&
    !prefix.includes("–") &&
    !prefix.includes(" - ")
  );
}

function isLikelyStandaloneTitlePrefix(prefix: string): boolean {
  return (
    /^[A-Z][A-Za-z0-9+{}'/-]*(?: [A-Z0-9{][A-Za-z0-9+{}'/-]*)*$/.test(prefix) &&
    !/[,:;.!?]/.test(prefix)
  );
}

function isLikelyAllCapsWord(token: string): boolean {
  const lettersOnly = token.trim().replace(/[^\p{L}]/gu, "");

  if (lettersOnly.length < 2) return false;

  return /\p{Lu}/u.test(lettersOnly) && !/\p{Ll}/u.test(lettersOnly);
}

// Single letters and connectors also occur at the start of descriptions.
// Require another capitalized title word, or punctuation closing the title.
function titleRunEnd(words: string[], start: number): number {
  let index = start;
  while (index < words.length) {
    const word = words[index]!;
    if (isLikelyAllCapsWord(word) && !/[{}]/.test(word)) {
      index++;
      continue;
    }
    const next = words[index + 1];
    if (
      /^[AI][.!?]["'’]?$/.test(word) ||
      (/^(?:A|I|&|\+)$/.test(word) && next && isLikelyAllCapsWord(next))
    ) {
      index++;
      continue;
    }
    break;
  }
  return index;
}

function startsSentenceBoundary(previousToken: string | undefined): boolean {
  if (!previousToken) return true;
  if (/^\d+$/.test(previousToken)) return true;

  return /[.!?]["')\]]*$/.test(previousToken);
}

function splitNamedAbilitySegments(segment: string): string[] {
  // Lorcast sometimes joins a full stop, an ellipsis and the next
  // heading without a space. Leave ellipses within titles intact.
  const parts = segment.replace(/(\.{4})(?=[A-Z]{2,}\b)/g, "$1 ").split(/(\s+)/);
  const words = parts
    .map((part, index) => ({ part, index }))
    .filter(({ part }) => part.trim().length > 0);
  const tokens = words.map(({ part }) => part);
  const startIndexes: number[] = [];

  for (let cursor = 0; cursor < words.length; cursor++) {
    const currentWord = words[cursor]!;
    const previousWord = cursor > 0 ? words[cursor - 1]!.part : undefined;

    if (
      !startsSentenceBoundary(previousWord) &&
      !(
        cursor === 1 &&
        previousWord &&
        matchKeywordAtStart(previousWord, "en")?.text === previousWord
      )
    )
      continue;
    const titleEnd = titleRunEnd(tokens, cursor);
    if (titleEnd === cursor || titleEnd >= words.length) {
      continue;
    }

    const hasLowercaseAhead = words
      .slice(titleEnd, titleEnd + 3)
      .some((w) => /\p{Ll}/u.test(w.part));
    if (!hasLowercaseAhead && !/^(?:\{[EI]\},?|\d+)$/.test(tokens[titleEnd]!)) {
      continue;
    }

    startIndexes.push(currentWord.index);
    // Punctuation inside one title does not start another ability.
    cursor = titleEnd - 1;
  }

  if (startIndexes.length === 0) {
    return [segment];
  }

  if (startIndexes[0] === 0 && startIndexes.length <= 1) {
    return [segment];
  }

  const result: string[] = [];

  if (startIndexes[0]! !== 0) {
    result.push(parts.slice(0, startIndexes[0]!).join("").trim());
  }

  for (let i = 0; i < startIndexes.length; i++) {
    const start = startIndexes[i]!;
    const end = i + 1 < startIndexes.length ? startIndexes[i + 1]! : parts.length;
    result.push(parts.slice(start, end).join("").trim());
  }

  return result.filter(Boolean);
}

function splitAtUppercaseRun(segment: string): CardTextEntry | null {
  const words = segment.split(/\s+/).filter(Boolean);

  const titleEnd = titleRunEnd(words, 0);

  if (titleEnd <= 0 || titleEnd >= words.length) {
    return null;
  }

  const description = words.slice(titleEnd).join(" ").trim();

  if (!description || !/\p{Ll}/u.test(description)) {
    return null;
  }

  return {
    title: words.slice(0, titleEnd).join(" "),
    description,
  };
}

function splitAtParenthetical(segment: string): CardTextEntry | null {
  const firstParenthetical = segment.indexOf("(");
  if (firstParenthetical <= 0) return null;

  const title = segment.slice(0, firstParenthetical).trimEnd();
  const description = segment.slice(firstParenthetical).trimStart();

  if (!title || !description || !isLikelyStandaloneTitlePrefix(title)) return null;

  return { title, description };
}

function splitAtEffectWord(segment: string): CardTextEntry | null {
  for (const match of segment.matchAll(EFFECT_WORD_PATTERN)) {
    const index = match.index ?? -1;

    if (index <= 0) continue;

    const title = segment.slice(0, index).trimEnd();
    const description = segment.slice(index).trimStart();

    if (!title || !description || !isLikelyAllCapsTitle(title)) {
      continue;
    }

    return { title, description };
  }

  return null;
}

function splitAtBackslashTitle(segment: string): CardTextEntry | null {
  // Handles Ravensburger's \Title\ description format (backslash delimiters, mixed case)
  const match = segment.match(/^\\(.+?)\\ (.+)$/s);
  if (!match) return null;
  return { title: match[1]!.trim(), description: match[2]!.trim() };
}

function splitAtActivatedSeparator(segment: string): CardTextEntry | null {
  const match = segment.match(ACTIVATED_SEPARATOR_PATTERN);

  if (!match?.groups) return null;

  const title = match.groups.title.trim();
  const description = match.groups.description.trimStart();

  if (!title || !description || !isLikelyAllCapsTitle(title)) {
    return null;
  }

  return { title, description };
}

function splitSegment(segment: string): CardTextEntry {
  if (segment.includes("\n")) {
    // Choice bullets are part of the description. Keep the line breaks
    // and indentation that define each choice.
    const [first, ...choices] = segment.split("\n");
    if (!first) return { title: segment };
    const start = splitAtBackslashTitle(first) ?? splitAtUppercaseRun(first);
    if (!start?.description) return { title: segment };
    return { title: start.title, description: [start.description, ...choices].join("\n") };
  }

  return (
    splitAtBackslashTitle(segment) ??
    splitAtParenthetical(segment) ??
    splitAtUppercaseRun(segment) ??
    splitAtActivatedSeparator(segment) ??
    splitAtEffectWord(segment) ?? { title: segment }
  );
}

export function splitCardTextToEntries(text: string): CardTextEntry[] {
  const normalizedText = text.replace(/\r\n?/g, "\n").trim();

  if (!normalizedText) return [];

  return buildLogicalSegments(normalizedText).flatMap(splitNamedAbilitySegments).map(splitSegment);
}

export function splitCardText(text: string): CardText {
  const normalizedText = normalizeCardTextContent(text).trim();

  if (!normalizedText) {
    return "";
  }

  const entries = normalizeCardTextEntries(splitCardTextToEntries(normalizedText));
  return cardTextEntriesToCardText(entries);
}

// English names are explicitly delimited in Ravensburger data. Lorcast
// supplies the formatting and symbols, but some headings are unofficial
// translations. Only reconcile a one-to-one pairing. Preserve effect text.
export function alignPublisherTitles(merged: string, raw?: string | null): string {
  if (!raw?.includes("\\")) return merged;
  const titles = Array.from(normalizeCardTextContent(raw).matchAll(/\\([^\\\r\n]+)\\/g), (match) =>
    match[1]!.trim().toUpperCase(),
  );
  if (!titles.length || titles.some((title) => !title || /[[\]{}]/.test(title))) return merged;

  const lines = merged.split("\n");
  const candidates: { index: number; title: string; prefix: string }[] = [];
  for (const [index, line] of lines.entries()) {
    // A keyword and a named ability can arrive on the same line.
    const prefix = /^(?:Shift|Boost) \d+ \{I\} /.exec(line)?.[0] ?? "";
    const rest = line.slice(prefix.length);
    const title = titles.find(
      (t) =>
        rest.startsWith(t + " ") ||
        (rest.toUpperCase().startsWith(t + " ") && !splitAtUppercaseRun(rest)),
    );
    if (title) {
      candidates.push({ index, title: rest.slice(0, title.length), prefix });
      continue;
    }
    const entry = splitAtUppercaseRun(rest);
    if (entry && !entry.title.includes("{")) candidates.push({ index, title: entry.title, prefix });
  }
  if (titles.length !== candidates.length) return merged;
  const changed = candidates.filter(({ title }, i) => title.toUpperCase() !== titles[i]);
  if (changed.length > 1 || changed.some(({ title }) => titles.includes(title.toUpperCase())))
    return merged;
  for (const [i, { index, title, prefix }] of candidates.entries()) {
    const next = titles[i]!;
    if (next.replace(/[\s.]/g, "") === title.replace(/[\s.]/g, "") && !prefix) continue;
    lines[index] =
      (prefix ? prefix.trimEnd() + "\n" : "") +
      next +
      lines[index]!.slice(prefix.length + title.length);
  }
  return lines.join("\n");
}
