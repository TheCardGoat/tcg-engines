import { describe, expect, it } from "vite-plus/test";

import { TOKEN_PRINTINGS } from "./index.ts";

describe("TOKEN_PRINTINGS", () => {
  it("exposes the new token identities, including both restrictions on Bit / Funnel", () => {
    for (let n = 28; n <= 36; n++) {
      const id = "T-0" + n;
      expect(TOKEN_PRINTINGS[id]).toMatchObject({ cardNumber: id, level: 0, cost: 0 });
    }
    expect(TOKEN_PRINTINGS["T-029"]?.effects).toMatchObject([
      {
        directives: [
          {
            action: {
              action: "restrictUnit",
              restrictions: expect.arrayContaining(["cannotAttack", "cannotPairPilot"]),
            },
          },
        ],
      },
    ]);
  });
  it("publishes Gundnode for simulator token previews", () => {
    const gundnode = TOKEN_PRINTINGS["T-026"];

    expect(gundnode).toMatchObject({
      cardNumber: "T-026",
      name: "Gundnode",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-026.webp",
    });
  });
});
