import { readFileSync, writeFileSync } from "node:fs";
import { projectImages } from "./project-images.ts";

const [directory, mode, ...extra] = process.argv.slice(2);
if (!directory || !["--write", "--check"].includes(mode ?? "") || extra.length)
  throw new Error("Usage: project:images <assets>/public/cyberpunk/cards --check|--write");
const images = projectImages(directory);
const text = JSON.stringify(images, null, 2) + "\n";
const target = new URL(
  "../../../packages/cards/src/project-images.generated.json",
  import.meta.url,
);
if (mode === "--write") writeFileSync(target, text);
else if (readFileSync(target, "utf8") !== text)
  throw new Error("Cyberpunk image inventory differs from the assets checkout");
console.log("Cyberpunk project images", images.length);
