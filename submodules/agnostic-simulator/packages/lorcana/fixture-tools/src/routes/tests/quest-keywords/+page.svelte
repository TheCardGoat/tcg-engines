<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { questKeywordsFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/quest-keywords";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
