<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { sugarRushSpeedwayStartingLineFinishLineFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/sugar-rush-speedway-starting-line-finish-line";
</script>

<svelte:head>
  <title>Sugar Rush Speedway Starting Line to Finish Line Test</title>
</svelte:head>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
