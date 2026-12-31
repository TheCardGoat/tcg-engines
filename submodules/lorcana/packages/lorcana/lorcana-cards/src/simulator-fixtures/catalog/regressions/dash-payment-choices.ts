import { dashParrSuperFast, dashParrDodgeballDynamo } from "@tcg/lorcana-cards/cards/013";
import { simbaProtectiveCub } from "@tcg/lorcana-cards/cards/001";
import { underTheSea } from "@tcg/lorcana-cards/cards/004";
import { createFixture } from "../fixture-factory.js";

export const dashPaymentChoices = [
  createFixture({
    id: "dash-payment-shift",
    name: "Dash paid reveal: Shift method and base",
    description:
      "Quest Super Fast, reveal another Super Fast, choose Play, then choose Shift and the ready Dodgeball Dynamo as its base. Pay 3 ink rather than 5.",
    seed: "dash-payment-shift",
    skipPreGame: true,
    playerOne: {
      play: [
        { card: dashParrSuperFast, isDrying: false },
        { card: dashParrDodgeballDynamo, isDrying: false },
      ],
      deck: [dashParrSuperFast],
      inkwell: 5,
      hand: [],
    },
    playerTwo: { deck: 10 },
  }),
  createFixture({
    id: "dash-payment-funding",
    name: "Dash paid reveal: choose ink or ink drop",
    description:
      "Reveal Dodgeball Dynamo and choose whether to spend ready ink or a held ink drop.",
    seed: "dash-payment-funding",
    skipPreGame: true,
    playerOne: {
      play: [{ card: dashParrSuperFast, isDrying: false }],
      deck: [dashParrDodgeballDynamo],
      inkwell: 1,
      inkDrops: 1,
      hand: [],
    },
    playerTwo: { deck: 10 },
  }),
  createFixture({
    id: "dash-payment-bodyguard",
    name: "Dash paid reveal: Bodyguard entry",
    description: "Reveal Simba and choose whether the paid Bodyguard enters ready or exerted.",
    seed: "dash-payment-bodyguard",
    skipPreGame: true,
    playerOne: {
      play: [{ card: dashParrSuperFast, isDrying: false }],
      deck: [simbaProtectiveCub],
      inkwell: 2,
      hand: [],
    },
    playerTwo: { deck: 10 },
  }),
  createFixture({
    id: "dash-payment-sing-together",
    name: "Dash paid reveal: choose singers",
    description:
      "Reveal Under the Sea with no ready ink. Choose two of the three remaining ready Dash characters to sing together.",
    seed: "dash-payment-sing-together",
    skipPreGame: true,
    playerOne: {
      play: Array.from({ length: 4 }, () => ({ card: dashParrSuperFast, isDrying: false })),
      deck: [underTheSea],
      inkwell: 0,
      hand: [],
    },
    playerTwo: { deck: 10 },
  }),
];
