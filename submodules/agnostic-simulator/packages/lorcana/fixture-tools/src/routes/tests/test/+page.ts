import { dev } from "$app/environment";
import { error } from "@sveltejs/kit";

export const ssr = false;

export const load = () => {
  if (!dev && import.meta.env.MODE !== "fixture-development") {
    throw error(404, "Not found");
  }

  return {};
};
