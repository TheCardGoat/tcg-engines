<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { defensiveKeywordsFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/defensive-keywords";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
