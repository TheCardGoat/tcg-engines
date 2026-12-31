<script lang="ts">
  import { page } from "$app/state";
  import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
  import { naniBotScryRegression as fixture } from "@tcg/lorcana-cards/fixture-catalog/regressions/nani-bot-scry";
</script>

<svelte:head>
  <title>Nani bot scry regression</title>
</svelte:head>

<LorcanaBrowserHarnessView
  {fixture}
  view="playerOne"
  aiBot={{ initialPlayMode: page.url.searchParams.has("auto") ? "auto" : "step" }}
/>
