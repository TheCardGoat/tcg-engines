# Hubworld: Aidalon

Play a two-player match on the shared Three.js simulator table. Both players use the same 36-card Prime Collective print-and-play deck. Each chooses Abnus Orzo, Chairman Bo Pax, Goldie Xin, or Jayko & Ace as their seeker. The engine resolves all 25 card definitions in this edition. [Publisher’s print-and-play deck](https://earthbornegames.com/wp-content/uploads/HWA_Print-and-Play_web.pdf)

## Card updates and registration

From this package run `bun run refresh:catalog --check`. The importer reads the
[Decksmith set](https://decksmith.app/hubworldaidalon/cards) and verifies IDs by
title against the [community index](https://aidalononline.com/api/cards). This
reference contains printing facts, image URLs and ability checksums. Consult
printed cards, the [Rules Hub](https://rules.hubworldaidalon.com/updates/) and
the project edition before changing behavior. Never infer numbers from list order.

Save a candidate with `--out /path/to/new.json`. A change still returns a nonzero
exit. Review changed IDs and ability checksums, then use `--update` and repeat
the check. For offline use, `--from DIR` reads `index.html`, `ids.json` and
one HTML page per Decksmith slug in DIR. Keep temporary downloads outside Git.
Run `bun run typecheck` and `bun run test`. Verify the print-and-play PDF checksum
and each supplied file against the asset repository's `public/hubworld-aidalon/cards/prime-collective/manifest.json`.

The `./registration` export covers 164 Prime Collective cards. Use `inspectDeck`
with all 37 IDs including the seeker. It returns legality issues and pending
implementations separately. `createRegisteredGame` accepts two legal lists that
use implemented cards only. The two-player engine supports all 164 reviewed
printings. The standard `createGame`, four starter lists and simulator use only
the 25 print-and-play definitions. The other 139 have no project faces yet.
Use the [registered cases](src/cards/registered/) to check new interactions.

The [registration tests](src/rulebook/registration.test.ts) compare IDs, printed
values and the checksum of reviewed ability and cipher text. If a checksum
changes, use `reviewAbilities` in the importer output to find each affected ID.
Review the original page and current rules, add a focused regression, and
only then update the aggregate checksum from the test failure. A new set or
a disagreement between indexes needs a source mapping before import.

The `./draft` export takes an ordered stock, player count and seed. Supply the
organizer with `startDraft` and `pickDraft`. Give each seat only its `draftView`.
Use the resulting pool as `{mode:"draft",pool}` for registration. A draft can
have several seats. Matches remain two-player.

The default tests play four seeded draft matches. They replay each public
move from a JSON save. For a larger check, run
`HUBWORLD_DRAFT_MATCHES=128 bun test src/rulebook/registration.test.ts`.
Even seeds use bot strategies with a fixed tie break. Odd seeds also try
legal alternatives. A failing case includes the seed, which you can isolate
with `-t 'seed 4$'` for seed 4. Set the match count at least as high as that seed.

## Play locally

From the repository root, start the simulator with `pnpm run dev:multi-game-sim`. Open [local practice](http://127.0.0.1:5193/hubworld-aidalon/simulator/practice).

To use a local copy of the official artwork, set `HUBWORLD_ART_DIR` to the assets repository’s `public/hubworld-aidalon` directory before starting the simulator. The default uses the artwork CDN.

1. Select **Play against computer** or **Pass and play**. For computer play, choose **Balanced** for the original strategy, **Raider** for frequent delves on open paths, or **Warden** for an opponent that guards its agents with obstacles. Choose both seekers and the first player, then select **Start match**.
2. Select any opening Council cards you want to replace, then confirm your hand.
3. Drag a Council card onto a legal grid slot to stage it. You can also click the card and then the slot. To shift a staged card, drag or click it and choose an adjacent slot. If a card has several actions, choose the action from its menu.
4. Click your shard counter to gain a shard, your Network to draw, or a rival district to delve. Follow the prompts for instants, encounters and breaches. Secure three opposing agents to win. If a Network is empty at the refresh draw, the engine resolves the game result and any tiebreaker.

## Validate

Run these commands from `submodules/hubworld-aidalon`.

```sh
bun run test:rulebook
bun run test
bun run typecheck
bun scripts/benchmark-bot.ts --start=9001 --seeds=4 --baseline=raider
```

Use `--bot=balanced|raider|warden` to choose the bot under test and `--baseline=balanced|raider|warden|random` to choose its opponent. Each benchmark seed group plays all 16 seeker pairings with the bot in both seats. Use `--baseline=random` to compare against an opponent that samples legal action kinds.

To measure a policy change against its previous version, point `--baseline-module` at the previous checkout’s `src/bot.ts`. Both bots use the current game engine. Repeat the comparison with a new seed range after tuning.

```sh
bun scripts/benchmark-bot.ts --bot=warden --baseline=warden --baseline-module=/path/to/previous/submodules/hubworld-aidalon/src/bot.ts --start=128051 --seeds=24
```

The next iteration plans a setup action before a delve and remembers revealed faces in shuffled districts. Against commit `24371063c6`, Balanced won 817 of 1,536 games, Raider won 822, and Warden won 808. Each comparison used `--start=618401 --seeds=48` with the same strategy in both seats and the older policy loaded through `--baseline-module`.

Against the policies from commit `5b08036d57`, Balanced won 493 of 768 games, Warden won 494, and Raider won 612 against its own previous version. The comparison used seed groups 128051–128074 on the engine from `1bbba45cae` with the updated player view. Raider also won 382 of 768 against the previous Balanced policy.

For setup and timing, see the [quickstart](https://earthbornegames.com/wp-content/uploads/HWA001_Quickstart-Guide_web.pdf), [rulebook](https://earthbornegames.com/wp-content/uploads/HWA001_Rulebook_web.pdf), and [rules glossary](https://rules.hubworldaidalon.com/).

## Write a rules test

Use `HubworldTestEngine.start()` to test setup or play a full seeded match. For a specific position, use `create(playerOne, playerTwo, options)`. A fixture can specify Council, Network (top card first), Archives, score, grid slots and token counts. Listed zones replace the opening zones. A fixture can contain a partial deck.

Player actions use the same legal moves and reducer as local practice. Use the player's `view` to check what that seat can see. Use `board` for that player's own cards and tokens.

```ts
import { expect, test } from "bun:test";
import { HubworldTestEngine } from "@tcg/hubworld-aidalon-engine/testing";

test("the defender can forge a barrier during approach", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 2: { card: "Silent Interrogator" } } },
  );
  game.playerOne.delve("network");
  game.playerTwo.forge("Silent Interrogator");
  game.passWindow();
  game.playerOne.choose("confront");
  expect(game.playerOne.view.moves.map((move) => move.kind)).toEqual(["payBarrier", "retreat"]);
});
```

`passWindow()` passes for both seats and stops when the current window closes. Use a single player's `pass()` to test priority. A card name or catalog ID selects a unique legal card. When two copies are legal, pass the exact card from that player's view. Use `chooseCard()` and `chooseSlot()` for card effects, or `choose(moveId)` for a specific public decision.

The harness follows the seat-bound actions in the [One Piece test engine](../one-piece/packages/engine/src/testing/test-engine.ts) and the named fixtures and card references in the [Riftbound test engine](../riftbound/packages/engine/src/test-engine.ts). The [rulebook specification](RULEBOOK.md) maps printed pages to executable engine scenarios and pending rules. The [full-match tests](src/match-playthrough.test.ts) cover all 16 seeker pairings, replay, card counts and hidden information.
