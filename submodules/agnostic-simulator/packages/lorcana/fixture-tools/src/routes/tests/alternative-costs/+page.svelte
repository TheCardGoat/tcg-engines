<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { alternativeCostsFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/alternative-costs";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
