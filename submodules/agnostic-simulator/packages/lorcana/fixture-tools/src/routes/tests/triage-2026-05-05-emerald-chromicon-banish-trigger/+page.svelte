<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { triage20260505EmeraldChromiconBanishTriggerFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/triage-2026-05-05-emerald-chromicon-banish-trigger";
</script>

<svelte:head>
  <title>Triage 2026-05-05 — Emerald Chromicon EMERALD LIGHT</title>
</svelte:head>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
