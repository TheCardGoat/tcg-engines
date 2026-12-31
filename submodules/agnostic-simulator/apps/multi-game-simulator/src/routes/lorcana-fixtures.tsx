import { StandaloneSimulatorProviders } from "../simulator/providers/StandaloneSimulatorProviders";
import type { LoaderFunctionArgs } from "react-router";
import { isKnownLorcanaFixtureId } from "@tcg/lorcana-cards/fixture-catalog";
import LorcanaFixturePage from "../games/lorcana/Fixture.page";

export default function LorcanaFixturesRoute() {
  return (
    <StandaloneSimulatorProviders>
      <LorcanaFixturePage />
    </StandaloneSimulatorProviders>
  );
}

export function loader({ params }: LoaderFunctionArgs) {
  if (params.fixtureId && !isKnownLorcanaFixtureId(params.fixtureId)) {
    throw new Response("Fixture unavailable", { status: 404 });
  }
  return null;
}
