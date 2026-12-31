<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { shiftFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/shift";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
