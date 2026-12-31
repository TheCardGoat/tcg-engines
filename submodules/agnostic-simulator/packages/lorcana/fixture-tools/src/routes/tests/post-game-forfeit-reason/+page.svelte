<script lang="ts">
  import { page } from "$app/state";
  import PostGameSummaryDialog from "@/features/simulator/post-game/PostGameSummaryDialog.svelte";
  import { buildPostGameSummary } from "@/features/simulator/post-game/summary.js";
  import { createForfeitReasonPreviewBoard, createForfeitReasonPreviewRecord } from "@/features/simulator-devtools/test-data/forfeit-reason-preview.js";

  let open = $state(true);
  const reason = $derived(page.url.searchParams.get("reason") === "timeout" ? "Opponent timed out" : "Opponent disconnected");
  const view = $derived(page.url.searchParams.get("view"));
  const viewerSide = $derived(view === "winner" ? "playerTwo" : view === "spectator" ? null : "playerOne");
  const summary = $derived(buildPostGameSummary({ board: createForfeitReasonPreviewBoard(reason), entries: [], viewerSide }));
</script>

<h1>Post-game forfeit reason preview</h1>
<p>Controlled result display. Connection eligibility and clocks are not simulated.</p>
<button onclick={() => { open = true; }}>Show result</button>
<!-- Supply a local canonical record so the real dialog finishes loading without a hosted request. -->
<PostGameSummaryDialog bind:open gameId="forfeit-reason-preview" {summary} loadRecord={async () => createForfeitReasonPreviewRecord(reason)} onReturnToMatchmaking={() => { open = false; }} />
