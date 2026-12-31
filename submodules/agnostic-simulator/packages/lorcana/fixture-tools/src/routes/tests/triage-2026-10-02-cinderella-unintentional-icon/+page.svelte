<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { triageCinderellaUnintentionalIconFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/regressions/2026-10-02/cinderella-unintentional-icon";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
