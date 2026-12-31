import { Alert, Button, NativeSelect, Stack, Textarea } from "@mantine/core";
import { DECK_FIXTURES } from "@tcg/lorcana-cards/practice-decks";
import {
  AUTOMATED_ACTION_STRATEGIES,
  getSafeAutomatedActionStrategyOption,
} from "@tcg/lorcana-engine";
import {
  readPracticeDeckSettings,
  type PracticeDeckSettings,
} from "@tcg/simulator-runtime/practice-deck-settings";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { createPracticeSession } from "./practice-session";

type Session = ReturnType<typeof createPracticeSession>;
const PracticeMatch = lazy(() => import("./PracticeMatch"));
const settingsKey = "lorcana.simulator.vsAi.config";
const setupUrl = "/lorcana/simulator/practice";

function initialSettings(
  query: URLSearchParams,
  saved: PracticeDeckSettings | null,
): PracticeDeckSettings {
  function deck(
    id: string | null,
    savedId: string | undefined,
    savedText: string | undefined,
    index: number,
  ) {
    if (!id && savedText) return { id: savedId, cards: savedText };
    return DECK_FIXTURES.find((deck) => deck.id === id) ?? DECK_FIXTURES[index]!;
  }
  const first = deck(
    query.get("playerFixtureId"),
    saved?.playerOneFixtureId,
    saved?.playerOneDeckText,
    0,
  );
  const second = deck(
    query.get("opponentFixtureId"),
    saved?.playerTwoFixtureId,
    saved?.playerTwoDeckText,
    1,
  );
  return {
    playerOneDeckText: first.cards,
    playerTwoDeckText: second.cards,
    playerOneFixtureId: first.id,
    playerTwoFixtureId: second.id,
    strategyId: getSafeAutomatedActionStrategyOption(query.get("strategyId") ?? saved?.strategyId)
      .id,
    opponentMode: (query.get("mode") ?? saved?.opponentMode) === "self" ? "self" : "bot",
    seed: query.get("seed") || crypto.randomUUID(),
  };
}

export default function LorcanaPracticePage() {
  const [query] = useSearchParams();
  return <Practice key={query.toString()} search={query.toString()} />;
}

function Practice({ search }: { search: string }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<PracticeDeckSettings>();
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const returnToSetup = useCallback(
    async (query?: URLSearchParams) => {
      try {
        if (query)
          await navigate({ pathname: setupUrl, search: query.toString() }, { replace: true });
        else await navigate(setupUrl);
      } catch {
        if (query) setConfig(initialSettings(query, null));
        setError("Could not update the practice URL.");
      }
    },
    [navigate],
  );
  useEffect(() => {
    let cancelled = false;
    const saved = readPracticeDeckSettings(settingsKey);
    const query = new URLSearchParams(search);
    if (query.get("start") === "1" && !saved) {
      query.delete("start");
      void returnToSetup(query);
      return;
    }
    const settings = initialSettings(query, saved);
    setConfig(settings);
    if (query.get("start") === "1") {
      setLoading(true);
      void import("./practice-session")
        .then(({ createPracticeSession }) => {
          if (!cancelled)
            setSession(
              createPracticeSession(
                [settings.playerOneDeckText, settings.playerTwoDeckText],
                settings.seed,
              ),
            );
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : "Could not start practice.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [search, returnToSetup]);
  useEffect(() => () => session?.dispose(), [session]);
  if (!config) return null;
  const settings = config;
  function change(update: Partial<PracticeDeckSettings>) {
    const next = { ...settings, ...update };
    setConfig(next);
    try {
      localStorage.setItem(settingsKey, JSON.stringify(next));
    } catch {
      /* Practice can run without browser storage. */
    }
  }
  async function start() {
    setLoading(true);
    try {
      const { createPracticeSession } = await import("./practice-session");
      const seed = new URLSearchParams(search).get("seed") || crypto.randomUUID();
      const next = createPracticeSession(
        [settings.playerOneDeckText, settings.playerTwoDeckText],
        seed,
      );
      change({ seed });
      setError("");
      setSession(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start practice.");
    } finally {
      setLoading(false);
    }
  }
  if (session)
    return (
      <Suspense fallback={<p role="status">Loading table…</p>}>
        <PracticeMatch
          session={session}
          self={settings.opponentMode === "self"}
          strategyId={settings.strategyId}
          onExit={() => {
            setSession(undefined);
            if (new URLSearchParams(search).has("start")) void returnToSetup();
          }}
        />
      </Suspense>
    );
  const decks = [
    { value: "", label: "Custom deck" },
    ...DECK_FIXTURES.map((d) => ({ value: d.id, label: d.name })),
  ];
  const deckInput = (seat: "playerOne" | "playerTwo", label: string) => {
    const fixtureKey = seat === "playerOne" ? "playerOneFixtureId" : "playerTwoFixtureId";
    const textKey = seat === "playerOne" ? "playerOneDeckText" : "playerTwoDeckText";
    return (
      <Stack gap="xs">
        <NativeSelect
          label={label}
          data={decks}
          value={settings[fixtureKey] ?? ""}
          onChange={(e) => {
            const fixture = DECK_FIXTURES.find((d) => d.id === e.currentTarget.value);
            change({ [fixtureKey]: fixture?.id, [textKey]: fixture?.cards ?? settings[textKey] });
          }}
        />
        <Textarea
          label={label + " list"}
          value={settings[textKey]}
          onChange={(e) => change({ [fixtureKey]: undefined, [textKey]: e.currentTarget.value })}
        />
      </Stack>
    );
  };
  return (
    <Stack component="main" maw={480} mx="auto" p="xl">
      <h1>Lorcana practice</h1>
      {deckInput("playerOne", "Your deck")}
      {deckInput("playerTwo", "Opponent deck")}
      <NativeSelect
        label="Opponent"
        data={[
          { value: "bot", label: "Bot" },
          { value: "self", label: "Local player" },
        ]}
        value={settings.opponentMode}
        onChange={(e) =>
          change({ opponentMode: e.currentTarget.value === "self" ? "self" : "bot" })
        }
      />
      {settings.opponentMode !== "self" && (
        <NativeSelect
          label="Bot strategy"
          data={AUTOMATED_ACTION_STRATEGIES.map((s) => ({ value: s.id, label: s.label }))}
          value={settings.strategyId}
          onChange={(e) => change({ strategyId: e.currentTarget.value })}
        />
      )}
      {error && <Alert color="red">{error}</Alert>}
      <Button loading={loading} onClick={start}>
        Start game
      </Button>
    </Stack>
  );
}
