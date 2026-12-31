import { setTimeout as pause } from "node:timers/promises";

export const cardVaultBase = "https://api.cardvault.fabtcg.com/carddb/api/v1/";
export type VaultRequest = (url: URL) => Promise<unknown>;

export class SourceUnavailable extends Error {}

export async function fetchVaultMetadata(url: URL): Promise<unknown> {
  await pause(1000);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: "error" });
    if (!response.ok) throw new Error("Card Vault HTTP " + response.status);
    return await response.json();
  } catch (e) {
    throw new SourceUnavailable(e instanceof Error ? e.message : String(e));
  }
}
