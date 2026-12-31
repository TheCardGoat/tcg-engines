import { StandaloneSimulatorProviders } from "../simulator/providers/StandaloneSimulatorProviders";
import { lazy, Suspense, useEffect, useState } from "react";

const Practice = lazy(() => import("../games/hubworld-aidalon/HubworldPractice"));

export const meta = () => [{ title: "Hubworld: Aidalon · Local practice" }];

export default function HubworldPracticeRoute() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const loading = <main role="status">Opening the Hubworld table…</main>;
  return mounted ? (
    <Suspense fallback={loading}>
      <StandaloneSimulatorProviders>
        <Practice />
      </StandaloneSimulatorProviders>
    </Suspense>
  ) : (
    loading
  );
}
