<script lang="ts">
  import { monstroComboFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/monstro-combo";
  import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
