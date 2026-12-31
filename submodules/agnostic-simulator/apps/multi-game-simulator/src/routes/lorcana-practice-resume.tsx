import { useEffect } from "react";
import {
  data,
  isRouteErrorResponse,
  useLoaderData,
  useRouteError,
  type LoaderFunctionArgs,
} from "react-router";
import { Button } from "@mantine/core";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { matchReturnUrl } from "./match-return-url";

export async function loader({ params, request }: LoaderFunctionArgs) {
  const { resumeQuickPractice } = await import("../games/lorcana/quick-practice.server");
  const saved = await resumeQuickPractice(request, params.gameId!);
  return data(saved, {
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" },
  });
}

export default function ResumePractice() {
  const { session, unknownCards } = useLoaderData<typeof loader>();
  useEffect(() => {
    try {
      localStorage.setItem("lorcana.simulator.practiceMatch.session", JSON.stringify(session));
    } catch {
      /* The hosted route can recover its state from the server. */
    }
    const url = new URL(
      "/lorcana/simulator/matches/" +
        encodeURIComponent(session.matchId) +
        "/games/" +
        encodeURIComponent(session.gameId),
      window.location.origin,
    );
    if (new URLSearchParams(window.location.search).has("returnTo"))
      url.searchParams.set("returnTo", matchReturnUrl("lorcana", window.location.search));
    window.location.replace(url.href);
  }, [session]);
  return (
    <SimulatorRouteStatus
      title="Opening practice match"
      message={
        unknownCards.length ? "Skipped unknown cards: " + unknownCards.join(", ") : undefined
      }
    />
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <SimulatorRouteStatus
      title="Match unavailable"
      message={
        isRouteErrorResponse(error) && error.status === 404
          ? "This practice match has expired or does not exist."
          : "The saved practice match could not be opened."
      }
      action={
        <Button component="a" href="/lorcana/simulator/practice">
          Choose decks
        </Button>
      }
    />
  );
}
