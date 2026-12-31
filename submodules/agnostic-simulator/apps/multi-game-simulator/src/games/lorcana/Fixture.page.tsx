import { lazy, Suspense, useEffect, useState } from "react";

const FixtureBoard = lazy(() => import("./FixtureBoard"));

export default function LorcanaFixturePage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const loading = <p role="status">Loading fixture…</p>;
  return mounted ? (
    <Suspense fallback={loading}>
      <FixtureBoard />
    </Suspense>
  ) : (
    loading
  );
}
