import { expect, findCardIdByLabel, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;
const PLAYER_ONE_ID = "player_one";
const SHIFT_FIXTURE_ID = "shift";
const MALEFICENT_DIABLO_FREE_SHIFT_FIXTURE_ID = "maleficent-diablo-free-shift";

async function shiftCardOntoTarget(
  pom: LorcanaSimulatorPom,
  handLabel: string,
  targetLabel: string,
): Promise<void> {
  const board = await pom.getBoard(PLAYER_ONE_VIEW);
  const cardId = findCardIdByLabel(board, PLAYER_ONE_ID, "hand", handLabel);
  const shiftTarget = findCardIdByLabel(board, PLAYER_ONE_ID, "play", targetLabel);
  const previousStateId = board.stateID;

  const result = await pom.execute(PLAYER_ONE_VIEW, "playCard", {
    cardId,
    cost: "shift",
    shiftTarget,
    targets: [shiftTarget],
  });
  expect(result.success).toBe(true);
  await pom.waitForStateChange(previousStateId, PLAYER_ONE_VIEW);
}

async function selectShift(pom: LorcanaSimulatorPom, cardId: string): Promise<void> {
  await pom.asBottomPlayer().clickHandCard(cardId);
  await pom.page.getByRole("menuitem", { name: /^Shift: \d+ ink$/ }).click();
}

test.describe("Shift", () => {
  test("offers the printed Shift cost separately from the normal play cost", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const cardId = findCardIdByLabel(board, PLAYER_ONE_ID, "hand", "Baloo - Carefree Bear");

    await pom.asBottomPlayer().clickHandCard(cardId);
    await expect(page.getByRole("menuitem", { name: "Play: 5 ink", exact: true })).toBeEnabled();
    await expect(page.getByRole("menuitem", { name: "Shift: 3 ink", exact: true })).toBeEnabled();
  });

  test("universal shift: highlights the matching target and marks unrelated cards invalid", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const handCardId = findCardIdByLabel(board, PLAYER_ONE_ID, "hand", "Baloo - Carefree Bear");
    const validTargetId = findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Baloo - Laid-Back Bear");
    const invalidTargetId = findCardIdByLabel(
      board,
      PLAYER_ONE_ID,
      "play",
      "Moana - Determined Explorer",
    );

    await selectShift(pom, handCardId);

    await expect(
      page.locator(`.card-face--valid-target[data-card-id="${validTargetId}"]`),
    ).toBeVisible();

    await expect(
      page.locator(`[data-card-id="${invalidTargetId}"] .card-face--invalid-target`),
    ).toBeVisible();
  });

  test("universal shift: completes via API and shifted card is marked as playedViaShift", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    await shiftCardOntoTarget(pom, "Baloo - Carefree Bear", "Baloo - Laid-Back Bear");

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const shiftedCardId = board.players[PLAYER_ONE_ID]?.play.find(
      (id) => board.cards[id]?.fullName === "Baloo - Carefree Bear",
    );

    expect(shiftedCardId).toBeDefined();
    expect(board.cards[shiftedCardId!]?.playedViaShift).toBe(true);
  });

  test("named shift ('Genie'): only Genie target is valid; all others are invalid", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const handCardId = findCardIdByLabel(board, PLAYER_ONE_ID, "hand", "Genie - Powers Unleashed");
    const validTargetId = findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Genie - On the Job");
    const invalidTargetIds = [
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Baloo - Laid-Back Bear"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Chip - Friend Indeed"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Dale - Bumbler"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Moana - Determined Explorer"),
    ];

    await selectShift(pom, handCardId);

    await expect(
      page.locator(`.card-face--valid-target[data-card-id="${validTargetId}"]`),
    ).toBeVisible();

    for (const invalidId of invalidTargetIds) {
      await expect(
        page.locator(`[data-card-id="${invalidId}"] .card-face--invalid-target`),
      ).toBeVisible();
    }
  });

  test("named shift ('Chip or Dale'): both Chip and Dale are valid; others are invalid", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const handCardId = findCardIdByLabel(
      board,
      PLAYER_ONE_ID,
      "hand",
      "Chip 'n' Dale - Recovery Rangers",
    );
    const validTargetIds = [
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Chip - Friend Indeed"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Dale - Bumbler"),
    ];
    const invalidTargetIds = [
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Baloo - Laid-Back Bear"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Genie - On the Job"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Moana - Determined Explorer"),
    ];

    await selectShift(pom, handCardId);

    for (const validId of validTargetIds) {
      await expect(
        page.locator(`.card-face--valid-target[data-card-id="${validId}"]`),
      ).toBeVisible();
    }

    for (const invalidId of invalidTargetIds) {
      await expect(
        page.locator(`[data-card-id="${invalidId}"] .card-face--invalid-target`),
      ).toBeVisible();
    }
  });

  test("named shift ('Chip or Dale'): executes successfully onto Dale", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    await shiftCardOntoTarget(pom, "Chip 'n' Dale - Recovery Rangers", "Dale - Bumbler");

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const shiftedCardId = board.players[PLAYER_ONE_ID]?.play.find(
      (id) => board.cards[id]?.fullName === "Chip 'n' Dale - Recovery Rangers",
    );

    expect(shiftedCardId).toBeDefined();
    expect(board.cards[shiftedCardId!]?.playedViaShift).toBe(true);
  });

  test("named shift ('Aladdin or Genie'): both Aladdin and Genie targets are valid", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const handCardId = findCardIdByLabel(
      board,
      PLAYER_ONE_ID,
      "hand",
      "Aladdin & Genie - Mischievous Pals",
    );
    const validTargetIds = [
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Aladdin - Resolute Swordsman"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Genie - On the Job"),
    ];
    const invalidTargetIds = [
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Baloo - Laid-Back Bear"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Chip - Friend Indeed"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Dale - Bumbler"),
      findCardIdByLabel(board, PLAYER_ONE_ID, "play", "Moana - Determined Explorer"),
    ];

    await selectShift(pom, handCardId);

    for (const validId of validTargetIds) {
      await expect(
        page.locator(`.card-face--valid-target[data-card-id="${validId}"]`),
      ).toBeVisible();
    }

    for (const invalidId of invalidTargetIds) {
      await expect(
        page.locator(`[data-card-id="${invalidId}"] .card-face--invalid-target`),
      ).toBeVisible();
    }
  });

  for (const targetLabel of ["Aladdin - Resolute Swordsman", "Genie - On the Job"] as const) {
    test(`Aladdin & Genie shifts onto ${targetLabel} and reaches the play trigger`, async ({
      page,
    }) => {
      const pom = new LorcanaSimulatorPom(page);
      await pom.goto({ fixtureId: SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

      await shiftCardOntoTarget(pom, "Aladdin & Genie - Mischievous Pals", targetLabel);

      const board = await pom.getBoard(PLAYER_ONE_VIEW);
      const shiftedCardId = board.players[PLAYER_ONE_ID]?.play.find(
        (id) => board.cards[id]?.fullName === "Aladdin & Genie - Mischievous Pals",
      );
      const bagEffect = board.bagEffects[0];

      expect(shiftedCardId).toBeDefined();
      expect(board.cards[shiftedCardId!]?.playedViaShift).toBe(true);
      expect(bagEffect?.payload).toMatchObject({ abilityName: "SLEIGHT OF HAND" });

      const resolveResult = await pom.execute(PLAYER_ONE_VIEW, "resolveBag", {
        bagId: bagEffect!.id,
        params: { resolveOptional: false },
      });
      expect(resolveResult.success).toBe(true);

      await expect(pom.asBottomPlayer()).toHaveCardInZone({
        card: "Aladdin & Genie - Mischievous Pals",
        zone: "play",
      });
    });
  }

  test("Maleficent & Diablo free shift lets the player choose five discard characters, then the character to shift onto", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: MALEFICENT_DIABLO_FREE_SHIFT_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const handCardId = findCardIdByLabel(
      board,
      PLAYER_ONE_ID,
      "hand",
      "Maleficent & Diablo - Evil Incarnate",
    );
    const shiftTargetId = findCardIdByLabel(
      board,
      PLAYER_ONE_ID,
      "play",
      "Maleficent - Exultant Spellcaster",
    );
    const discardLabels = [
      "Aladdin - Brave Rescuer",
      "Baymax - Giant Robot",
      "Chip - Friend Indeed",
      "Dale - Bumbler",
      "Moana - Determined Explorer",
    ];
    const costCards = discardLabels.map((label) =>
      findCardIdByLabel(board, PLAYER_ONE_ID, "discard", label),
    );

    await pom.asBottomPlayer().clickHandCard(handCardId);
    await page.getByRole("menuitem", { name: "Fools!: Put 5 characters on deck bottom" }).click();
    const discard = page.getByRole("dialog", { name: "Discard targets" });
    await expect(discard).toContainText("Choose 5 character cards");

    for (const label of discardLabels) {
      await discard
        .getByRole("button", { name: `Toggle selection for ${label}`, exact: true })
        .click();
    }

    await expect(
      page.getByRole("status").filter({ hasText: "Choose a shift target" }),
    ).toBeVisible();
    const previousStateId = board.stateID;
    await page.locator(`.card-face--valid-target[data-card-id="${shiftTargetId}"]`).click();
    await pom.waitForStateChange(previousStateId, PLAYER_ONE_VIEW);

    const shifted = await pom.getBoard(PLAYER_ONE_VIEW);
    expect(shifted.cards[handCardId]?.playedViaShift).toBe(true);
    expect(shifted.cards[handCardId]?.cardsUnder).toEqual([shiftTargetId]);
    expect(shifted.players[PLAYER_ONE_ID]?.discard).toEqual(
      board.players[PLAYER_ONE_ID]?.discard.filter((id) => !costCards.includes(id)),
    );
    expect(shifted.players[PLAYER_ONE_ID]?.deckCount).toBe(
      board.players[PLAYER_ONE_ID]!.deckCount + costCards.length,
    );
    await expect(
      page.getByRole("button", {
        name: /Shifted 1 cards under Maleficent & Diablo - Evil Incarnate/,
      }),
    ).toBeVisible();
  });
});
