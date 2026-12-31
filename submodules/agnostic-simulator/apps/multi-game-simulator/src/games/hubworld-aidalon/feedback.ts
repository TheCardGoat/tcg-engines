import type { CardView, GameView, Move } from "@tcg/hubworld-aidalon-engine";
import { cardFaceUrl } from "./card-art";

function addedTokens(grid: (CardView | null)[], card: CardView, slot: number) {
  // A hidden opponent card has a slot ID until it is revealed.
  const previous =
    grid.find((c) => c?.id === card.id) ?? (grid[slot]?.forged !== card.forged ? grid[slot] : null);
  return card.tokens - (previous?.tokens ?? 0);
}

export function needsPriority(before: GameView, after: GameView) {
  return (
    after.winner === null &&
    after.actor === 0 &&
    after.phase !== "mulligan" &&
    (before.actor !== 0 || before.moves.every((m) => ["pass", "passReaction"].includes(m.kind))) &&
    after.moves.some((m) => !["pass", "passReaction"].includes(m.kind))
  );
}
export function showMove(
  before: GameView,
  after: GameView,
  move: Move,
  reduced: boolean,
  onWinningCapture: () => void,
) {
  const seat = before.actor,
    bot = seat === 1;
  const token = (s: number, i: number) =>
    document.querySelector<HTMLElement>(
      '.hwa-hud[data-seat="' + s + '"] .hwa-token:nth-child(' + i + ")",
    );
  function fly(
    from: Element | null,
    to: Element | null,
    text: string,
    src?: string,
    duration = 480,
  ) {
    if (!to) return;
    const b = to.getBoundingClientRect(),
      a = from?.getBoundingClientRect() ?? b;
    if (!b.width) return;
    const el = document.createElement("div");
    el.className = "hwa-flight";
    if (src) {
      const img = new Image();
      img.src = src;
      img.alt = "";
      el.append(img);
    } else el.textContent = text;
    el.setAttribute("aria-hidden", "true");
    const delta = to.matches(".hwa-token") && !src;
    const capture = !!src && to.matches(".hwa-token");
    if (delta) el.classList.add("hwa-delta");
    if (capture) el.classList.add("hwa-capture");
    const x = b.x + b.width / 2,
      y =
        src && to.matches(".hwa-move-bar")
          ? b.top - Math.min(innerWidth * 0.09, innerHeight * 0.13) * 0.7 - 14
          : delta
            ? b.y < innerHeight / 2
              ? b.bottom + 14
              : b.top - 14
            : b.y + b.height / 2;

    Object.assign(el.style, { left: x + "px", top: y + "px" });
    document.body.append(el);
    if (reduced) {
      if (src) {
        el.remove();
        return;
      }
    } else
      el.animate?.(
        [
          {
            translate: !from
              ? "0px 0px"
              : a.x + a.width / 2 - x + "px " + (a.y + a.height / 2 - y) + "px",
            scale: 0.72,
          },
          ...(capture
            ? [
                {
                  translate: innerWidth / 2 - x + "px " + (innerHeight / 2 - y) + "px",
                  scale: 1.1,
                  offset: 0.23,
                },
                {
                  translate: innerWidth / 2 - x + "px " + (innerHeight / 2 - y) + "px",
                  scale: 1.1,
                  offset: 0.57,
                },
              ]
            : []),
          { translate: "0px 0px", scale: capture ? 0.32 : 1, offset: 0.88 },
          { opacity: 0 },
        ],
        { duration },
      );
    window.setTimeout(() => el.remove(), duration);
  }
  const discovery =
    document.querySelector(".hwa-move-bar") ?? document.querySelector(".hwa-board-box");
  let message = "";
  const changes: string[] = [];
  const actor = before.players[seat];
  const sourceIndex = actor.grid.findIndex((c) => c && c.id === move.cardId);
  const sourceCard =
    sourceIndex >= 0
      ? actor.grid[sourceIndex]
      : actor.seeker.id === move.cardId
        ? actor.seeker
        : before.engaged;
  for (const s of [0, 1] as const) {
    const a = before.players[s],
      b = after.players[s];
    const diff = [
      b.actions - a.actions,
      b.shards - a.shards,
      b.heat - a.heat,
      b.scrap.length - a.scrap.length,
      b.score.length - a.score.length,
    ];
    diff.forEach((n, i) => {
      if (!n || before.phase === "mulligan") return;
      const signed = n > 0 ? "+" + n : String(n);
      if (i > 0)
        changes.push(
          (s ? "Computer" : "You") +
            " " +
            signed +
            " " +
            ["actions", Math.abs(n) === 1 ? "shard" : "shards", "heat", "scrap", "agents"][i],
        );
    });
    b.grid.forEach((card, slot) => {
      if (!card) return;
      const added = addedTokens(a.grid, card, slot);
      if (added > 0) {
        message =
          (card.definition?.name ?? "Card") + " · Cache " + added + " · " + card.tokens + " stored";
      }
    });
    if (a.networkCount !== b.networkCount)
      changes.push(
        (s ? "Computer" : "Your") +
          " Network " +
          (b.networkCount - a.networkCount > 0 ? "+" : "") +
          (b.networkCount - a.networkCount),
      );
    if (a.council.length !== b.council.length)
      changes.push(
        (s ? "Computer" : "Your") +
          " Council " +
          (b.council.length - a.council.length > 0 ? "+" : "") +
          (b.council.length - a.council.length),
      );
    if (diff[4] > 0) {
      const agent = b.score.at(-1);
      message =
        (s ? "Computer secured " : "You secured ") + (agent?.definition?.name ?? "an agent");
      if (after.winner !== null) {
        onWinningCapture();
        fly(discovery, token(s, 5), "★", cardFaceUrl(agent?.definition), 1750);
      }
    }
  }
  if (after.engaged && before.engaged?.id !== after.engaged.id) {
    if (!message)
      message =
        (move.kind === "confront" ? "Confront" : "Discovery " + (after.setAside.length || 1)) +
        " · " +
        (after.engaged.definition?.name ?? "Hidden card");
  }
  if (move.kind === "take" && after.phase === "ability" && before.engaged?.definition?.cipher) {
    message =
      (before.engaged.definition.type === "agent" ? "Secure" : "Scrap") +
      " pending · Pay cipher · " +
      before.engaged.definition.name;
  }
  if (!message && bot && ["ability", "effect", "trigger", "collect"].includes(move.kind)) {
    const def = sourceCard?.definition;
    const matched = def?.abilities?.find((a) => move.label.includes(a.text));
    const ability = matched?.text.includes("same effect as the confront")
      ? def?.abilities?.find((a) => a.timing === "confront")
      : matched;
    const result = changes
      .slice(0, 3)
      .map((line, i) =>
        i > 0 && line.startsWith("Computer ") && changes[i - 1].startsWith("Computer ")
          ? line.slice(9)
          : line,
      )
      .join(" · ");
    const effect = result || ability?.text;
    if (effect) message = def ? def.name + " · " + effect : effect;
    else return "";
  }
  if (!message && before.round !== after.round)
    message = "Round " + after.round + " · " + (after.firstPlayer ? "Computer" : "You") + " first";
  return message;
}
