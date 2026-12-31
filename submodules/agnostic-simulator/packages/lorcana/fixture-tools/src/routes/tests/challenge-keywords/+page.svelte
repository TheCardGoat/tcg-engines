<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { challengeKeywordsFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/challenge-keywords";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
