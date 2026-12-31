<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { lookAtTheTopFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/look-at-the-top";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
