<script lang="ts">
import LorcanaBrowserHarnessView from "@/features/simulator-devtools/harness/LorcanaBrowserHarnessView.svelte";
import { set13CharactersSteelBoardFixture as fixture } from "@tcg/lorcana-cards/fixture-catalog/set13-characters-steel-board";

const browserTransport = { mode: "sync" } as const;
</script>

<LorcanaBrowserHarnessView {browserTransport} {fixture} view="playerOne" />
