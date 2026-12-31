<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { scryPlayActionFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/scry-play-action";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
