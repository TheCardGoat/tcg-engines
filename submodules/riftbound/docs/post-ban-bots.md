# November 2026 Standard practice bots

The practice pool includes one registered list for each distinct Top 8 legend at the [Budapest Showdown](https://riftbound.org/meta/tournaments/budapest-showdown-main-event-2026-11-28) and [Manila Showdown](https://riftbound.org/meta/tournaments/riftbound-showdown-manila-2026-2026-11-27). Both events used the [November 23 ban list](https://playriftbound.com/en-us/news/announcements/radiance-ban-list-updates-effective-november-23-2026/). Selection uses the highest placing in Budapest first, then the highest placing for each additional legend in Manila. Each entry in the [engine registry](../packages/engine/src/practice-decks.ts) links to the player's full registration. All 11 lists retain the chosen champion, 39 other main cards, 12 runes, three battlefields and ten sideboard cards. The results below use game one.

The full-information expert uses the starting legend to score positions. The first tuning run used seed 41 in both seats against the previous expert. Each deck split its two games. The second pass added conditions for when a bonus can help, including a unit in hand for Riven's ready deployments. A replay regression caught Master Yi leaving a defender at base. Removing the extra reward for a lone defender restored the reinforcement and kept the XP incentive.

| Preset | What the bot values | Mirror wins out of six |
| --- | --- | ---: |
| budapest-ornn | Units to carry equipment and gear already attached | 3 |
| budapest-irelia | Irelia in play and a ready legend with an exhausted unit | 3 |
| budapest-master-yi | Progress toward six XP | 3 |
| budapest-lillia | Lillia in play and ready token units | 4 |
| budapest-nasus | Keeping runes for expensive plays and an Empowered Nasus | 3 |
| budapest-kaisa | Kai'Sa in play and ready legend power with a spell in hand | 3 |
| manila-evelynn | A hidden card ready to play, weighted more on Evelynn's turn | 3 |
| manila-kennen | A ready, Empowered legend with a unit to receive Assault | 3 |
| manila-riven | Control of battlefields, especially with a unit in hand | 3 |
| manila-vex | Keeping Vex at a battlefield to stun incoming units | 3 |
| manila-akali | An Empowered Akali and an Empowered legend with units to withdraw | 3 |

The 40-node mirror comparison used seeds 131, 293 and 401 in both seats with the previous expert frozen at commit `32a63dc62f`. The revised expert won 34 of 66 games. These results show little overall difference in playing strength at this search budget.

A second check used the simulator review settings (768 nodes, depth 6, beam width 3, 24 candidates) and seed 807. Each list played the next list in the table twice, swapping seats, with Akali playing Ornn. All 22 games finished. The revised expert won 14. The pairing tests different decks on each side, so both deck strength and bot decisions affect that result.

## Repeat a comparison

The next tuning round compared expert version 6 with the starting November expert. The report includes results for every deck. [November loss review](expert-bot.md#archived-studies)

Version 7 revises Riven, Lillia and Vex. The study includes matched games against version 6 and native continuations from their losses. [Three-deck loss review](expert-bot.md#archived-studies)

To reproduce the first round in this document, use a checkout with the integration history for both archived policies. Run the following from the repository root after building the Riftbound types and cards packages.

```sh
engine=submodules/riftbound/packages/engine
reference=$(mktemp -d "$engine/.previous-policy-XXXXXXXX")
november=$(mktemp -d "$engine/.november-policy-XXXXXXXX")
git archive 32a63dc62f:submodules/riftbound/packages/engine/src | tar -xf - -C "$reference"
cp -R "$reference/." "$november/"
git show "f478456ef11e084329befc5b207f4426e7eb2976:$engine/tools/reference/november-bot.patch" | patch -s -d "$november" -p1
reference="$(cd "$reference" && pwd)/bot.ts"
november="$(cd "$november" && pwd)/bot.ts"
(cd "$engine" && POST_BAN_CANDIDATE="$november" bun tools/post-ban-match.ts "$reference" budapest-ornn budapest-ornn 131 quick)
(cd "$engine" && POST_BAN_CANDIDATE="$november" bun tools/post-ban-match.ts "$reference" budapest-ornn budapest-irelia 807 review)
```
