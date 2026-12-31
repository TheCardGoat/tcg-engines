import { IconArrowUpRight } from "@tabler/icons-react";
import { buildMountedHref } from "../../routes/router-paths";
import {
  GAME_PLAYGROUND_LINKS,
  ANIMATION_FIXTURE_GAMES,
  ANIMATION_SEQUENCE_FIXTURES,
  ANIMATION_STEP_INVENTORY,
  FAB_MOTION_SURFACE_FIXTURES,
  FAB_TRANSFER_FIXTURES,
  type AnimationFixtureGameId,
  type GameFixtureCase,
} from "./inventory";
import styles from "./GameFixtures.module.css";

function Fixture({
  id,
  title,
  role,
  item,
  step,
}: {
  id: string;
  title: string;
  role: string;
  item: GameFixtureCase;
  step?: string;
}) {
  return (
    <article className={styles.row} data-animation-step={step}>
      <div>
        <strong>{title}</strong>
        <p>{role}</p>
      </div>
      <div>
        <b>{item.fixture}</b> <span>{item.cards}</span>
        <p>{item.action}</p>
        {item.caveat && <p className={styles.note}>{item.caveat}</p>}
      </div>
      <div>
        <span data-status={item.status}>
          {item.status} {item.pathKind && " · " + item.pathKind}
        </span>
        {item.route && (
          <a
            target="_blank"
            rel="noopener"
            data-testid={"open-" + id}
            href={buildMountedHref(item.route)}
          >
            Open fixture <IconArrowUpRight size={15} />
          </a>
        )}
      </div>
    </article>
  );
}

export function GameFixtures({
  game,
  onSelect,
}: {
  game: AnimationFixtureGameId;
  onSelect: (id: AnimationFixtureGameId) => void;
}) {
  const current = ANIMATION_FIXTURE_GAMES.find((g) => g.id === game)!;
  const sequences = ANIMATION_SEQUENCE_FIXTURES.flatMap((s) =>
    s.games[game]
      ? [
          <Fixture
            key={s.id}
            id={"sequence-" + s.id}
            title={s.label}
            role={s.stepTypes.join(" → ")}
            item={s.games[game]}
          />,
        ]
      : [],
  );
  return (
    <section className={styles.cases}>
      <div className={styles.games}>
        {ANIMATION_FIXTURE_GAMES.map((g) => (
          <button
            type="button"
            key={g.id}
            aria-pressed={g.id === game}
            data-testid={"animation-game-" + g.id}
            onClick={() => onSelect(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
      <h2>{current.label} runtime cases</h2>
      <p>
        {current.summary} {current.note}
      </p>
      <p>
        Check each action in the simulator tab that opens. Status describes fixture coverage only.
      </p>
      <div className={styles.links}>
        {GAME_PLAYGROUND_LINKS.filter((link) => link.game === game).map((link) => (
          <a target="_blank" rel="noopener" key={link.path} href={buildMountedHref(link.path)}>
            <strong>
              {link.title} <IconArrowUpRight size={14} />
            </strong>
            <span>{link.detail}</span>
          </a>
        ))}
      </div>
      <h3>Shared animation steps</h3>
      {ANIMATION_STEP_INVENTORY.map((s) => (
        <Fixture
          key={s.stepType}
          id={s.stepType}
          step={s.stepType}
          title={s.stepType}
          role={s.frameworkRole}
          item={s.games[game]}
        />
      ))}
      {sequences.length > 0 && (
        <>
          <h2>{current.label} sequence fixtures</h2>
          {sequences}
        </>
      )}
      {game === "flesh-and-blood" && (
        <>
          <h2>Card transfers</h2>
          {FAB_TRANSFER_FIXTURES.map((s) => (
            <Fixture
              key={s.id}
              id={"fab-transfer-" + s.id}
              title={s.surface}
              role={s.role}
              item={s}
            />
          ))}
          <h2>Board effects</h2>
          {FAB_MOTION_SURFACE_FIXTURES.map((s) => (
            <Fixture
              key={s.id}
              id={"fab-surface-" + s.id}
              title={s.surface}
              role={s.role}
              item={s}
            />
          ))}
        </>
      )}
    </section>
  );
}
