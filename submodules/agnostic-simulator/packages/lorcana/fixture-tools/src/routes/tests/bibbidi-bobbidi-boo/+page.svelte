<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { bibbidiBobbidiBooFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/bibbidi-bobbidi-boo";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
