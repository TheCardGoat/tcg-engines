import { expect, it } from "vitest";
import { formatRiftboundText } from "./display-text.ts";
it("renders symbols consistently without changing keywords or quantities", () => {
  const text = "[Ganking] +2 :rb_might: :rb_energy_12: :rb_rune_rainbow: :rb_exhaust:";
  expect(formatRiftboundText(text, "pt-br")).toBe(
    "[Ganking] +2 [Força] [12 Energia] [1 Poder · Universal] [Exaurir]",
  );
  expect(formatRiftboundText(":rb_unknown:", "pt-BR")).toBe(":rb_unknown:");
  expect(formatRiftboundText(":rb_energy_0:", "en")).toBe("[0 Energy]");
});
