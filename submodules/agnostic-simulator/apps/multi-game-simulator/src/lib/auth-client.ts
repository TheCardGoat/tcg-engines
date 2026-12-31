import { anonymousClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { gameApiBaseUrl } from "../runtime/gameRuntimeApi.ts";

export const authClient = createAuthClient({
  baseURL: gameApiBaseUrl("platform"),
  plugins: [anonymousClient()],
  fetchOptions: {
    credentials: "include",
  },
});
