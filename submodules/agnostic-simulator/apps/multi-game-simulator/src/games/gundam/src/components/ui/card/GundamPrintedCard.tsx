import type { GameCardData } from "../types.ts";

export function GundamPrintedCard({
  card,
  status,
  tint,
}: {
  readonly card: GameCardData;
  readonly status: "loading" | "none" | "error";
  readonly tint: string;
}) {
  const stats = [
    card.cardType ? card.cardType.charAt(0).toUpperCase() + card.cardType.slice(1) : null,
    card.cost != null ? `Cost ${card.cost}` : null,
    card.level != null ? `Lv ${card.level}` : null,
    statLabel("AP", card.baseAp, card.ap),
    statLabel("HP", card.baseHp, card.hp),
  ].filter((item): item is string => Boolean(item));
  const keywords = [
    ...(card.keywords ?? []).map((entry) =>
      entry.value == null ? entry.keyword : `${entry.keyword} ${entry.value}`,
    ),
    ...(card.grantedKeywords ?? []),
  ];
  const traits = card.traits ?? [];
  const setLabel = [card.set, card.cardNumber].filter(Boolean).join("-");

  return (
    <div
      data-testid="gundam-printed-card"
      className="gd-printed-card absolute inset-0 flex flex-col gap-2 overflow-hidden p-4 text-white"
      style={{
        background: `linear-gradient(160deg, ${tint}59 0%, rgba(8,10,18,.96) 45%, rgba(8,10,18,.99) 100%)`,
        borderTop: `2px solid ${tint}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-semibold uppercase tracking-[.18em] text-white/45">
          Card preview
        </span>
        {status !== "none" && (
          <span
            className={`rounded-sm px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
              status === "error" ? "bg-red-500/15 text-red-300" : "bg-amber-400/15 text-amber-200"
            }`}
          >
            {status === "error" ? "Image unavailable" : "Image loading"}
          </span>
        )}
      </div>

      <div>
        <div className="font-display text-lg font-extrabold uppercase leading-tight [overflow-wrap:anywhere]">
          {card.name}
        </div>
        {card.subtitle && (
          <div className="text-xs text-white/60 [overflow-wrap:anywhere]">{card.subtitle}</div>
        )}
      </div>

      {stats.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="Card stats">
          {stats.map((item) => (
            <span
              key={item}
              className="rounded-sm border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
            >
              {item}
            </span>
          ))}
        </div>
      )}

      {keywords.length > 0 && (
        <div className="text-xs font-semibold uppercase tracking-wide text-cyan-200/85">
          {keywords.join(" · ")}
        </div>
      )}

      {traits.length > 0 && (
        <div className="text-[11px] uppercase tracking-wider text-white/50">
          {traits.join(" / ")}
        </div>
      )}

      <div className="mt-1 flex-1 overflow-y-auto border-t border-white/10 pt-2">
        {card.effect ? (
          <p className="whitespace-pre-line text-xs leading-relaxed text-white/85">{card.effect}</p>
        ) : (
          <p className="text-xs italic text-white/40">No rules text.</p>
        )}
      </div>

      {setLabel && (
        <div className="text-[10px] uppercase tracking-widest text-white/35">{setLabel}</div>
      )}
    </div>
  );
}

/** `AP 2 -> 4` when a modifier moved the value off its base, plain `AP 4`
 * otherwise. Null when the card has no such stat (e.g. commands). */
function statLabel(
  label: string,
  base: number | null | undefined,
  current: number | null | undefined,
): string | null {
  const resolved = current ?? base;
  if (resolved == null) return null;
  if (base != null && current != null && base !== current) {
    return `${label} ${base} -> ${current}`;
  }
  return `${label} ${resolved}`;
}
