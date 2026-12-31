---
official_source:
  publisher: "Legend Story Studios"
  url: "https://rules.fabtcg.com/en/changelog/"
  relation: "current_index"
  retrieved_at: "2026-12-20"
---

# Changes since the July rules snapshot

Check the [errata index](errata-bulletins.md) for the card first.
Use the linked live section for the current text. The archived chapters
predate the [September update](https://rules.fabtcg.com/en/changelog/2026-09-28-usurp-the-shadow-throne-update/)
and the [October 30 wager change](https://rules.fabtcg.com/en/changelog/).
The notes below identify the decisions that need a new test or review.

| Current rules | Check |
| --- | --- |
| [1.10.2b,e](https://rules.fabtcg.com/en/cr/01-game-concepts/#cr1.10.2b), [2.5.1a](https://rules.fabtcg.com/en/cr/02-object-properties/#cr2.5.1a) | Clear living cards at zero life, unbound cards that require a binding, and conflicts from Unique. When an attack disappears, account for other queued attacks. |
| [3.0.7a–3.0.8a](https://rules.fabtcg.com/en/cr/03-zones/#cr3.0.7a) | Check the moving object at both boundaries. A move into a private destination must preserve the information needed for leave triggers. Reveal a private card moving to a public destination before the remaining replacements. |
| [4.1.4–4.1.10](https://rules.fabtcg.com/en/cr/04-game-structure/#cr4.1.4) | Reveal and lock the arena cards before selecting the starting deck. Separate cards which start outside the deck. Check old references to 4.1.5 and later against the new numbering. |
| [5.1.6c](https://rules.fabtcg.com/en/cr/05-layers-cards-abilities/#cr5.1.6c), [5.2.3e](https://rules.fabtcg.com/en/cr/05-layers-cards-abilities/#cr5.2.3e) | Include non-resource costs such as chi. Apply a newly imposed activation limit even when the ability previously had none. |
| [6.4.2b](https://rules.fabtcg.com/en/cr/06-effects/#cr6.4.2b) | An ordinal prevention effect has a limit during its stated interval. A first-point shield cannot prevent one point from each successive hit. |
| [7.2.2d](https://rules.fabtcg.com/en/cr/07-combat/#cr7.2.2d), [7.5.2](https://rules.fabtcg.com/en/cr/07-combat/#cr7.5.2) | Check for an attack before damage. Count current public defenders only. Equipment can turn face down after declaration and still be on the chain. |
| [8.1.8a](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.1.8a), [8.2.8e](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.2.8e), 8.3.21, [8.5.3a](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.5.3a) | Distinguish removal from death. An ally and its controller both deal damage. Damage to an ally does not count against its controller. Check Second Strike and Anaphylactic Shock in both directions. |
| [8.3.44–49](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.3.44) | Check Bind, Decay, Incarnate, Resist, Unique and Usurp. For a conflict under Unique the player must leave at most one matching permanent or remove all copies with Unique. |
| [8.5.46–46b](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.5.46) | Trigger a wager at the start of damage. Use the hit result when the trigger resolves. A winning cheer can give the current sword attack go again. |
| [8.5.59–60](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.5.59) | Cut moves a nonempty proper prefix to the bottom in order. It fails on fewer than two cards. Traverse switches the active face. |

## Next review

From `submodules/flesh-and-blood`, run `vp env exec --node 24 pnpm run rules:check`.
The check compares 87 sections and the glossary to content hashes in
`indexes/comprehensive-sections.json`. It excludes site navigation. Run it
again with `-- --dir <snapshot-directory>` to inspect saved HTML locally.
For a change, check the publisher changelog, tournament policy, errata,
release notes and the affected engine actions. Update these notes and revise
the related tests. Run `rules:check -- --write` after the review. The hashes
record source changes only. They do not measure gameplay coverage.

## Tournament policy

Run `vp env exec --node 24 pnpm run rules:check --tournament` separately.
The 11 articles and their chapter links have their own digest file in
`indexes/tournament-sections.json`. The check covers annotations, policy
links and numbered sections. For offline review, store each local page as
`trp-<chapter>.html`, including `trp-preface.html` and `trp-appendix.html`.
Add `--dir <directory>` for these files. Only use `--write` after inspecting
the section changes and the corresponding play, eligibility and privacy tests.

The [September and October changes](https://rules.fabtcg.com/en/changelog/)
affect [card-pool registration](tournament-policy/01-tournament-information.md),
[setup and verification](tournament-policy/03-tournament-logistics.md),
[official materials](tournament-policy/04-tournament-materials.md) and
[game information](tournament-policy/05-gameplay-logistics.md).
For Cloaked, check the selected slot, the owner's identity, the other player's
view, public replays and recovery. No end-of-game status grants public access
to a hidden card. TRP 3.4 permits a specific verification request.
Review the [format audit](../../../../tools/catalog/README.md#reconcile-tournament-formats)
for the current restrictions and direct publisher checks.
