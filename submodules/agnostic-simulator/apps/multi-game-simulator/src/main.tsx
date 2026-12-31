// Import zone.js only in the browser so it cannot replace Promise in the shared Node server.
import { ZoneContextManager } from "@opentelemetry/context-zone";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@mantine/core/styles.css";
import { MantineProvider } from "@mantine/core";

import { initBrowserObservability } from "./observability/browser";
import App from "./App";
import "./app.css";
import "@tcg/simulator-ui/styles/theme.css";

initBrowserObservability(new ZoneContextManager());

const appRoot = document.querySelector<HTMLDivElement>("#app");

if (!appRoot) {
  throw new Error("Missing #app root element.");
}

createRoot(appRoot).render(
  <StrictMode>
    <MantineProvider defaultColorScheme="dark">
      <App />
    </MantineProvider>
  </StrictMode>,
);
