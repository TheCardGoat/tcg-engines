/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cards } from "@tcg/hubworld-aidalon-engine/catalog";
import type { LoaderFunctionArgs } from "react-router";

const cdn = "https://cdn.tcg.online/public/hubworld-aidalon";
const publisher = "https://earthbornegames.com/wp-content/uploads";
const scenery = new Map([
  ["banner", "HWATextBannerBG.webp"],
  ["cover", "cover-aidalon.webp"],
]);

const skyrail = new Set([
  "skyrail-frame",
  "skyrail-key",
  "skyrail-switch",
  "skyrail-sign",
  "skyrail-carriage",
  "skyrail-station",
  "skyrail-punch",
  "skyrail-railcar",
  "skyrail-districts",
  "skyrail-ticket-identity",
  "skyrail-ticket-priority",
  "skyrail-symbols",
]);

function webp(bytes: BufferSource) {
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Keep textures same-origin for WebGL. Only catalog and scenery IDs can select artwork.
export async function loader({ params, request }: Pick<LoaderFunctionArgs, "params" | "request">) {
  const id = params.assetId ?? "";
  const scene = scenery.get(id);
  const card = Object.hasOwn(cards, id) ? cards[id] : undefined;
  // The card catalog retains publisher URLs as source references. Only the
  // local project directory or the project CDN can supply card textures.
  const sceneSource = scene ? publisher + "/" + scene : undefined;
  if (!card?.image && !sceneSource && !skyrail.has(id)) return new Response(null, { status: 404 });
  const path =
    (skyrail.has(id)
      ? "simulator/skyrail/v1/"
      : scene
        ? "simulator/v1/"
        : "cards/prime-collective/") +
    id +
    ".webp";
  // Use the official assets checkout for local practice and pre-publication playtests.
  if (process.env.HUBWORLD_ART_DIR) {
    try {
      return webp(await readFile(join(process.env.HUBWORLD_ART_DIR, path)));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
  }

  for (const url of sceneSource ? [cdn + "/" + path, sceneSource] : [cdn + "/" + path]) {
    if (request.signal.aborted) break;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
        redirect: "error",
      });
      if (response.ok && response.headers.get("content-type")?.split(";")[0] === "image/webp") {
        return webp(await response.arrayBuffer());
      }
      await response.body?.cancel();
    } catch {
      // Scenery has a secondary source. A missing card stays unavailable.
    }
  }
  return new Response(null, { status: 502 });
}
