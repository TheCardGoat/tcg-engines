<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { triage20260505MadHatterScryFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/triage-2026-05-05-mad-hatter-scry";
</script>

<svelte:head>
  <title>Triage 2026-05-05 — Mad Hatter scry</title>
</svelte:head>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
