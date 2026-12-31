import { defineCustomClientStrategy } from "../paraglide/runtime.js";

export function simulatorLocale({ pathname, search }: Pick<URL, "pathname" | "search">) {
  if (/^\/riftbound\/simulator\/(?:demo|practice)\/?$/.test(pathname)) {
    const language = new URLSearchParams(search).get("lang");
    if (language && /^pt(?:-br)?$/i.test(language)) return "pt-br";
  }
  return "en";
}

defineCustomClientStrategy("custom-demo", {
  getLocale: () => (typeof window === "undefined" ? undefined : simulatorLocale(window.location)),
  // The demo language follows the link throughout the match.
  setLocale: () => {},
});
