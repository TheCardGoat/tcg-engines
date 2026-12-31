/** Readable symbol labels shared by web and tabletop text surfaces. Stored text keeps its tokens. */
export function formatRiftboundText(text: string, locale = "en-US"): string {
  const pt = /^(pt|pt-br)$/i.test(locale);
  const domains: Record<string, string> = pt
    ? {
        body: "Corpo",
        calm: "Calma",
        chaos: "Caos",
        fury: "Fúria",
        mind: "Mente",
        order: "Ordem",
        rainbow: "Universal",
      }
    : {
        body: "Body",
        calm: "Calm",
        chaos: "Chaos",
        fury: "Fury",
        mind: "Mind",
        order: "Order",
        rainbow: "Universal",
      };
  return text.replace(/:rb_([a-z0-9_]+):/gi, (token, symbol: string) => {
    if (symbol === "might") return `[${pt ? "Força" : "Might"}]`;
    if (symbol === "exhaust") return `[${pt ? "Exaurir" : "Exhaust"}]`;
    const energy = /^energy_(\d+)$/.exec(symbol);
    if (energy) return `[${energy[1]} ${pt ? "Energia" : "Energy"}]`;
    const domain = domains[symbol.replace(/^rune_/, "")];
    if (symbol.startsWith("rune_") && domain) return `[1 ${pt ? "Poder" : "Power"} · ${domain}]`;
    return token;
  });
}
