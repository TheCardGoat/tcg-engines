<script lang="ts">
  import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
  import { preGameFixture } from "@tcg/lorcana-cards/fixture-catalog/pre-game";
  const fixture = preGameFixture;
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
