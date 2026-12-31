import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { simulatorRuntimeEnvironment } from "./staging-runtime.mjs";

const current = {
  RAILWAY_ENVIRONMENT_NAME: "staging",
  GAME_RUNTIME_API_INTERNAL_URLS: JSON.stringify({
    platform: "http://staging-api.railway.internal:8080",
    gundam: "http://staging-api.railway.internal:8080",
  }),
  VITE_API_URL: "https://staging-api.example.test",
};

test("staging adds Riftbound using the configured private platform origin without mutation", () => {
  const result = simulatorRuntimeEnvironment(current);
  assert.deepEqual(JSON.parse(result.GAME_RUNTIME_API_INTERNAL_URLS), {
    ...JSON.parse(current.GAME_RUNTIME_API_INTERNAL_URLS),
    riftbound: "http://staging-api.railway.internal:8080",
  });
  assert.equal(JSON.parse(current.GAME_RUNTIME_API_INTERNAL_URLS).riftbound, undefined);
  assert.equal(result.VITE_API_URL, current.VITE_API_URL);
  assert.equal(simulatorRuntimeEnvironment(result), result);
});

test("preserves an explicitly configured Riftbound private origin", () => {
  const environment = {
    ...current,
    GAME_RUNTIME_API_INTERNAL_URLS: JSON.stringify({ riftbound: "http://riftbound.internal:8080" }),
  };
  assert.equal(simulatorRuntimeEnvironment(environment), environment);
});

test("production and local development retain their exact configured environments", () => {
  for (const name of ["production", undefined]) {
    const environment = { ...current, RAILWAY_ENVIRONMENT_NAME: name };
    assert.equal(simulatorRuntimeEnvironment(environment), environment);
  }
});

test("staging refuses absent private routing instead of using a public API fallback", () => {
  for (const map of [undefined, "not-json", "[]", "null", "{}", '{"platform":""}']) {
    assert.throws(() =>
      simulatorRuntimeEnvironment({ ...current, GAME_RUNTIME_API_INTERNAL_URLS: map }),
    );
  }
});
