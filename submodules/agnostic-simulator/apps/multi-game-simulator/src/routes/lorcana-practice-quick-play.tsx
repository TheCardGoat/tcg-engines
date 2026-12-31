import { StandaloneSimulatorProviders } from "../simulator/providers/StandaloneSimulatorProviders";
import { useEffect, useState } from "react";
import { Button, Text } from "@mantine/core";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { createPracticeSession } from "../games/lorcana/practice-session";
import PracticeMatch from "../games/lorcana/PracticeMatch";
import { matchReturnUrl } from "./match-return-url";
export async function loader({ request }: LoaderFunctionArgs) {
  const { quickPosition } = await import("../games/lorcana/quick-practice.server");
  return quickPosition(new URL(request.url));
}
export default function QuickPlay() {
  return (
    <StandaloneSimulatorProviders>
      <QuickPlayContent />
    </StandaloneSimulatorProviders>
  );
}

function QuickPlayContent() {
  const data = useLoaderData<typeof loader>();
  const [session, setSession] = useState<ReturnType<typeof createPracticeSession>>();
  const [error, setError] = useState("");
  useEffect(() => {
    let run: ReturnType<typeof createPracticeSession> | undefined;
    try {
      run = createPracticeSession(data.decks, data.seed);
      setSession(run);
      setError("");
    } catch (e) {
      setSession(undefined);
      setError(e instanceof Error ? e.message : "Could not start practice.");
    }
    return () => run?.dispose();
  }, [data]);
  if (!session)
    return (
      <SimulatorRouteStatus
        title={error ? "Practice unavailable" : "Starting practice"}
        message={error}
        action={
          error ? (
            <Button component="a" href="/lorcana/simulator/practice">
              Choose decks
            </Button>
          ) : undefined
        }
      />
    );
  return (
    <>
      {data.fallback && (
        <Text role="status">Local practice. This game is saved only for this session.</Text>
      )}
      {data.unknown.length > 0 && (
        <Text role="status">Skipped unknown cards: {data.unknown.join(", ")}</Text>
      )}
      <PracticeMatch
        session={session}
        self={data.self}
        strategyId={data.strategy}
        onExit={() => window.location.assign(matchReturnUrl("lorcana", window.location.search))}
      />
    </>
  );
}
