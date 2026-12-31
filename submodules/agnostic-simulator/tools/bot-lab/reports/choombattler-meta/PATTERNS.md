# Rogue AI (Choombattler Expert) — play-pattern report

Source: 18 logged games, meta-4y2r/4b2g/4r2g vs the Rogue AI piloting
`authored-yorinobu-two-units-for-one`, our seat = expert-oracle chooser.
Logs: `reports/choombattler-meta/<deck>/game-*.json` (per-action, per-turn).
Result: 3W/15L for us (4Y2R 2W/4L · 4R2G 1W/5L · 4B2G 0W/6L).

## How the Rogue AI plays (predictable signatures)

1. **Never keeps a hand**: 0 keeps in 18 mulligans. It always mulligans for
   its curve.
2. **Go Solo on curve**: 15 Go Solos in 18 games, 11 of them on turns 4–6
   (earliest turn 4). This is its single most telegraphed power spike.
3. **Attacks from turn 4, every turn**: attack histogram 1-3:0 · 4-6:35 ·
   7-9:50 · 10-12:43 · 13+:12. It never races past a turn without attacking
   when a legal attack exists.
4. **Cheap-unit flood into duplication**: most-played cards across our logs —
   mantis-blades 20 · 6th-street-recruits 19 · swordwise-huscle 19 ·
   industrial-assembly 12 · kerry-eurodyne 12 · steel-dragon 10. The plan is
   2–3 cost units every turn, Industrial Assembly to double them, Yorinobu
   Steel Dragon as the mid-game finisher.
5. **Wins the gig race, not the board**: final gigs across all games — Rogue
   7–12, ours 0–8. Its average game ends on turns 9–12 by gig threshold; our
   wins only happened when the game stretched to turns 12–14.

## What that means for each meta deck

- **4Y2R Smasher tempo (best matchup, 2W/4L)**: wins come when the game goes
  long (12–14 turns). Plan: trade early units, survive the turn-4–9 attack
  wave, let Detonate/Live-with-the-Aftermath clear, close with Smasher.
- **4R2G Steel Dragon (1W/5L)**: same aggro mirror — it plays our own plan
  better. The one win came from forcing a longer game. Block with Riot
  Shield/Pepe turns 4–9 instead of racing.
- **4B2G Towerfall control (0W/6L, worst)**: the control plan is too slow
  into its gig rush; our losses end turns 11–13 with Rogue at 7–10 gigs.
  Needs early Peace Offering/Towerfall tempo denial and Maman Brigitte
  blockers live by turn 4. Priority for iteration.

## Exploits from predictability

- Turn-5 Go Solo is known in advance: keep a blocker or a Detonate/Synapse
  answer ready by turn 4.
- Its attacks always target the best gig trade from turn 4 — leaving a
  1-power decoy unit ready to absorb redirects changes its line.
- It never keeps after mulligan: its opening hand is always 6 fresh cards —
  early blockers beat its fixed 2-drop curve.

## Caveats

Our seat's projections use five best-effort API bindings (see
`audit-new-worker.ts`), which can blind the expert-oracle chooser slightly;
the Rogue AI's own decisions are unaffected (they come from its native
worker). Win-rate iteration should re-run this report after any binding
upgrade.
