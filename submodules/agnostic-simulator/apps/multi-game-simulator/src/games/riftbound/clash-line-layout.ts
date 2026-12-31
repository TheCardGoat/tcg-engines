const contacts = [
  ".riftbound-arena-card-target",
  "[data-damage-rank-handle]",
  ".riftbound-outcome-label",
  ".riftbound-outcome-status",
  ".riftbound-field-name",
  ".riftbound-field-rules",
  ".riftbound-field-score-line",
  ".riftbound-field-thumbnail",
  ".riftbound-rune-bank-target",
  ".riftbound-rune-deck-target",
  ".riftbound-rail-card",
  ".riftbound-card-zone",
  "[data-riftbound-hand] [data-riftbound-card]",
  ".riftbound-score-bar",
  ".riftbound-timing",
  ".riftbound-board-tools button",
  ".riftbound-mobile-tools button",
  ".riftbound-decision-collapse",
  ".riftbound-combat-decision",
  ".riftbound-combat-log summary",
].join(",");

const gap = 3;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
type Box = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
};

/** Keep the two ends on the same line. Only the seals and controls require a clear hit area. */
export function dockClashLine(layer: HTMLElement, arena: HTMLElement) {
  const field = layer.getBoundingClientRect();
  const board = arena.getBoundingClientRect();
  const divider = arena.querySelector(
    ".riftbound-landscape-frame[data-combat-active] .riftbound-field-row-divider",
  );
  const dividerY = divider?.getBoundingClientRect().top;
  const center =
    dividerY !== undefined && dividerY > field.top && dividerY < field.bottom
      ? dividerY
      : field.top + field.height / 2;
  const tally = layer.querySelector(".riftbound-combat-potential")?.getBoundingClientRect();
  const action = layer.querySelector(".riftbound-field-damage-confirm")?.getBoundingClientRect();
  const tools = layer.querySelector(".riftbound-clash-tools")?.getBoundingClientRect();
  if (!field.width || !board.width) return;

  const tabletop =
    arena.closest(".riftbound-decision-layout") ?? arena.closest(".riftbound-tabletop") ?? arena;
  const obstacles = Array.from(tabletop.querySelectorAll(contacts), (node) => {
    const r = node.getBoundingClientRect();
    // Battlefield tabs only expose their inner edge. Their rotated card can extend into the
    // neighboring field geometrically while being clipped by its own frame.
    const host = node.matches(".riftbound-field-thumbnail")
      ? node.closest(".riftbound-field-information")
      : null;
    if (!host) return r;
    const clip = host.getBoundingClientRect();
    const left = Math.max(clip.left, r.left);
    const right = Math.min(clip.right, r.right);
    return { left, right, width: right - left, top: r.top, bottom: r.bottom, height: r.height };
  }).filter(
    (r) => r.width > 0 && r.height > 0 && r.bottom >= field.top - 90 && r.top <= field.bottom + 60,
  );
  const inset = clamp(field.width * 0.025, 5, 16);
  const horizontal = (
    size: Box,
    top: number,
    preferred: number,
    minimum: number,
    maximum: number,
  ) => {
    const row = obstacles.filter((r) => r.top < top + size.height + gap && r.bottom > top - gap);
    const xs = [
      preferred,
      minimum,
      maximum,
      ...row.flatMap((r) => [r.left - size.width - gap, r.right + gap]),
    ];
    let best = { x: preferred, score: Infinity };
    for (const candidate of xs) {
      const x = clamp(candidate, minimum, maximum);
      const painted = row.reduce(
        (area, r) =>
          area +
          Math.max(0, Math.min(x + size.width + gap, r.right) - Math.max(x - gap, r.left)) *
            Math.max(0, Math.min(top + size.height + gap, r.bottom) - Math.max(top - gap, r.top)),
        0,
      );
      const outside = Math.max(0, field.left - x) + Math.max(0, x + size.width - field.right);
      const score = 200 * painted + 3 * outside + Math.abs(x - preferred);
      if (score < best.score) best = { x, score };
    }
    return best;
  };

  const left = field.left + inset;
  const right = field.right - inset;
  // At touch sizes the clear corridor may be narrower than either portrait or button. Keep the
  // line between the units and slide its ends toward the clear edges, ahead of shifting the row.
  const ys = [
    center,
    ...[tally, action].flatMap((size) =>
      size
        ? obstacles.flatMap((r) => [
            r.top - gap - size.height / 2,
            r.bottom + gap + size.height / 2,
          ])
        : [],
    ),
  ];
  const minY = Math.max(board.top + (tally?.height ?? 0) / 2, center - field.height * 0.2);
  const maxY = Math.min(board.bottom - (tally?.height ?? 0) / 2, center + field.height * 0.2);
  let best = { y: center, tally: left, action: right - (action?.width ?? 0), score: Infinity };
  for (const candidate of new Set(ys.map((y) => clamp(y, minY, maxY)))) {
    const t = tally
      ? horizontal(
          tally,
          candidate - tally.height / 2,
          left,
          Math.max(board.left + gap, field.left + gap),
          left + field.width * 0.36 - tally.width,
        )
      : { x: left, score: 0 };
    const a = action
      ? horizontal(
          action,
          candidate - action.height / 2,
          right - action.width,
          Math.max(t.x + (tally?.width ?? 0) + gap, field.left + field.width * 0.38),
          Math.min(board.right, field.right) - action.width - gap,
        )
      : { x: right, score: 0 };
    const score = t.score + a.score + Math.abs(center - candidate) * 4;
    if (score < best.score) best = { y: candidate, tally: t.x, action: a.x, score };
  }
  const set = (key: string, value: number) => layer.style.setProperty(key, `${value.toFixed(1)}px`);
  set("--clash-y", best.y - field.top);
  set("--clash-tally-x", best.tally - field.left);
  set("--clash-action-x", best.action - field.left);
  set("--clash-end", action ? best.action - field.left + action.width * 0.2 : field.width - inset);
  if (!tools) return;

  // The utility buttons must also clear the two ends we just placed.
  for (const [size, leftEdge] of [
    [action, best.action],
    [tally, best.tally],
  ] as const) {
    if (size)
      obstacles.push(new DOMRect(leftEdge, best.y - size.height / 2, size.width, size.height));
  }
  const top = field.top - tools.height - gap;
  const preferredX = right - tools.width;
  let util = { x: preferredX, y: top, score: Infinity };
  const tops = [
    top,
    field.top + gap,
    ...obstacles.flatMap((r) => [r.top - tools.height - gap, r.bottom + gap]),
  ];
  for (const y of new Set(
    tops.map((y) =>
      clamp(y, Math.max(board.top + gap, top - tools.height), field.top + tools.height),
    ),
  )) {
    const result = horizontal(
      tools,
      y,
      preferredX,
      field.left + gap,
      Math.min(board.right - tools.width - gap, field.right - tools.width),
    );
    const score = result.score + 1.25 * Math.abs(y - top);
    if (score < util.score) util = { x: result.x, y, score };
  }
  set("--clash-tools-x", util.x - field.left);
  set("--clash-tools-y", util.y - field.top);
}
