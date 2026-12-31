import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

// Explicit opt-in. The mirror also uses this order for installs and checks.
export const workspaces = [
  "alpha-clash",
  "cyberpunk",
  "flesh-and-blood",
  "grand-archive",
  "gundam",
  "hubworld-aidalon",
  "lorcana",
  "naruto",
  "one-piece",
  "riftbound",
  "star-wars-unlimited",
  "agnostic-simulator",
];

// These packages expose compiled entry points to the simulator.
const linkedBuilds = [
  "flesh-and-blood/packages/types",
  "one-piece/packages/types",
  "one-piece/packages/cards",
  "one-piece/packages/engine",
  "riftbound",
];

export function runWorkspaces(root, action) {
  function run(name, ...args) {
    const cwd = resolve(root, "submodules", name);
    execFileSync("pnpm", args, { cwd, stdio: "inherit" });
  }
  if (action === "build" || action === "check") {
    for (const name of linkedBuilds) run(name, "run", "build");
    if (action === "build") return;
  }
  if (!["install", "check"].includes(action)) throw new Error("Expected install, build or check");
  for (const name of workspaces) {
    // Hubworld is a source package. Its type check uses the simulator's compiler.
    if (name === "hubworld-aidalon") {
      if (action === "check") {
        run(name, "run", "typecheck");
        run(name, "run", "test");
      }
    } else if (action === "install") {
      run(name, "install", "--frozen-lockfile");
    } else {
      run(name, "run", "ci-check");
    }
  }
}

if (import.meta.main) runWorkspaces(process.cwd(), process.argv[2]);
