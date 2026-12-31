<script lang="ts">
  import "../lib/app.css";
  import { QueryClientProvider } from "@tanstack/svelte-query";
  import * as Tooltip from "$lib/design-system/primitives/tooltip/index.js";
  import { createSimulatorQueryClient } from "$lib/data/query-client.js";

  let { children } = $props();
  const client = createSimulatorQueryClient();
</script>

<QueryClientProvider {client}>
  <Tooltip.Provider>
    {@render children()}
  </Tooltip.Provider>
</QueryClientProvider>
