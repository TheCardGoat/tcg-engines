import { getLocale } from "../../paraglide/runtime.js";
import { useState } from "react";
import { parseRiftboundRulesText } from "@tcg/riftbound-cards/rules-text";
import "@tcg/riftbound-cards/rules-text.css";

/** Compact board copy omits balanced reminder groups, including nested ones. */
function withoutReminderText(text: string) {
  let depth = 0;
  let start = 0;
  let offset = 0;
  let result = "";
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "(") {
      if (depth === 0) start = index;
      depth++;
    } else if (text[index] === ")" && depth > 0) {
      depth--;
      if (depth === 0) {
        result += text.slice(offset, start);
        offset = index + 1;
      }
    }
  }
  return (result + text.slice(offset))
    .replace(/[\t ]+/g, " ")
    .replace(/ +([.,;!?])/g, "$1")
    .replace(/ *\n */g, "\n")
    .trim();
}

/** Inline content: callers own the paragraph or card layout. */
export function RiftboundRulesText({
  text,
  locale = getLocale(),
  omitReminderText = false,
}: {
  text: string;
  locale?: string;
  omitReminderText?: boolean;
}) {
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(new Set());
  const displayText = omitReminderText ? withoutReminderText(text) : text;
  return (
    <span className="riftbound-rules-text">
      {parseRiftboundRulesText(displayText, locale).map((part, index) => {
        if (part.kind === "control") return null;
        if (part.kind === "text") return part.text;
        if (part.kind === "energy")
          return (
            <span
              key={index}
              className="riftbound-rules-energy"
              role="img"
              aria-label={part.label}
              title={part.label}
            >
              {part.amount}
            </span>
          );
        if (part.kind === "keyword")
          return (
            <span
              key={index}
              className="riftbound-rules-keyword"
              data-keyword={part.keyword}
              data-tone={part.tone}
              data-chevron={part.chevron || undefined}
            >
              {part.label}
            </span>
          );
        return failedImages.has(part.imageUrl) ? (
          <span key={index} className="riftbound-rules-symbol-fallback">
            [{part.label}]
          </span>
        ) : (
          <img
            key={index}
            className="riftbound-rules-symbol"
            src={part.imageUrl}
            alt={part.label}
            title={part.label}
            width={24}
            height={24}
            onError={() => setFailedImages((previous) => new Set([...previous, part.imageUrl]))}
          />
        );
      })}
    </span>
  );
}
