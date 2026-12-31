<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { multipleTriggers as fixture } from "@tcg/lorcana-cards/fixture-catalog/multiple-triggers";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
