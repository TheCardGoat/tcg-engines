<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { pongoDearOldDadFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/pongo-dear-old-dad";
</script>

<LorcanaBrowserHarnessView {fixture} view="playerOne" />
