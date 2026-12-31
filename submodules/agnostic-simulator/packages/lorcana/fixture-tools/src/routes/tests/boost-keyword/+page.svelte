<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { boostKeywordFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/boost-keyword";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
