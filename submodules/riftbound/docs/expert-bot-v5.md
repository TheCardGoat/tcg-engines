# Riftbound expert v5

V5 repairs the three cases recorded in [integrated v4 validation](expert-bot-integrated-v4.md).
The ordinary oracle still uses 2,048 native calls. The browser review profile
uses 768 calls, depth six, width three, and 24 candidates. Both read private state.

## Repairs

- **Alpha Strike:** the one-play rescue planner now funds target-dependent
  Power increases by retrying the exact native action. Every payment, failed
  attempt, and resolution shares the caller's budget. It resolves native
  split-damage prompts. A defended winning hold receives one third of the
  review budget for the one-play check, leaving work for combinations.
  From recorded prefix 270, Yi now pays Alpha Strike and wins **8–7 on turn 16**
  against the same review policy. The complete continuation replays exactly;
  its largest decision uses 330 calls, within the 768-call limit.
- **Irelia:** exhausted units outside a contested combat no longer receive
  lasting material credit for positive temporary Might. Pure pumps on positive-
  Might exhausted friendly units are deferred when an affordable unit can be
  developed and neither enemy combatants nor targeted enemy effects require a
  response. This also covers an unrelated spell on another battlefield. Movement,
  removal, zero-Might attackers, and contested combat retain their search paths.
  Pumps with a draw effect use the same quiet-turn deferral. The recorded turn now develops
  Irelia beside Pyke, retains five runes, and plays none of the three empty-
  combat pumps. The opponent's shallow replies remain active in the test.
- **Yi:** ordinary continuations compare completed own-turn plans at a common
  boundary. Ending the turn previously let that branch develop farther into
  the future than a paid deployment. Near a winning hold, one enemy turn is
  retained so the search can still see the terminal start trigger. Both ordinary
  and review searches can finish the start phase just beyond their turn horizon. The recorded
  turn now captures with Scuttle Crab and deploys Master Yi, keeps five runes,
  and reaches **0–1**, instead of passing at 0–0 with five ready runes.

No card-name, deck-name, or seed condition was added. The tests replay the
recorded legal prefixes and drive complete native continuations. Existing
combat-pump and projected-win timing checks remain active. Three new regression
cases bring the focused run to **114 tests in 14 files**. Engine TypeScript,
package build, and scoped formatting/lint checks pass.

## Fresh validation

Seeds **2621479 and 2883587** were fixed before the run. The five published
tournament lists, both seats, mirrors, all ten unordered cross-deck pairs,
frozen v4 control, and shallow v1 opponent use the same schedule as the prior
report. Candidate and control each play 40 games against the shallow opponent.
This is a paired comparison, not head-to-head play.

| Policy                    | Wins | Losses | Execution/replay failures |
| ------------------------- | ---: | -----: | ------------------------: |
| V5 ordinary oracle        |   40 |      0 |                         0 |
| Frozen v4 ordinary oracle |   39 |      1 |                         0 |

All **80 archived games** independently pass configuration, identity, source,
action-hash, score, and exact serialized native replay checks. Each candidate
deck wins 8/8. One paired result improves, with no outcome regressions:
Irelia p1 against Yi, seed **2883587**, changes from **7–8 to 8–3**. All 40
paired action traces differ. These are selective heuristics against a shallow
opponent, not a measure of human-expert strength. No policy change was made in
response to these fresh results.

The opening audit checks all 80 candidate turn endings through turn four:
none retains positive floating Power, and every later opening turn contains a
non-resource action. These narrow checks do not prove all openings optimal.

The candidate source SHA-256 is
`4e88a732da0cc8ac53042b24d4e0de34006cd8d661ca66c00e5bd5b64713e8e5`.
It stayed unchanged throughout the final tournament and browser builds.

The full browser review match used seed **3670019**: Irelia wins **8–6**, turn
17, **274 native actions** and 186 decision groups. Exact replay and presentation
frame checks pass. There are no captured console errors or warnings. Screenshots
of midgame and the result were inspected. The separate ordinary-policy opening
uses seed **3932167**: 32 actions through turn five, **0–1** for Irelia. It captures
with Scuttle Crab, develops Irelia, and retains five runes. The opening archive
passes native/frame comparisons. Its review-group audit flags a coverage gap
at revision 3: the new opening presentation starts its review ledger after the
two mulligans. It also reports the expected missing final result. This UI
evidence limit remains recorded; it does not change the native action results. This opening is not counted as a completed match.

Yi's browser loss was reviewed separately. At action 261, Yi ambushes Rengar
into the field held by Pyke and Herder. Irelia answers with **Star-Crossed**,
trading Pyke and Rengar. At action 273, Yi has no units, four ready Calm runes,
and Hourglass, Rampage, and Rengar in hand. Rengar needs five Energy; Rampage
needs a friendly unit. Ending the turn gives Irelia its eighth hold point.
The bounded immediate-win screen checks 4,958 suggested-action probes with no
findings or incomplete checks. It does not exhaust earlier funded combinations;
this loss is not claimed to be unavoidable. It does not reproduce the repaired
Alpha Strike case, whose complete native continuation is a separate regression.

Browser evidence uses a static snapshot of the shared simulator, with engine,
card, and deck aliases pointing at this checkout. Source and bundle hashes are
saved in `browser-identity.json`; no simulator files are changed by this PR.
Observed review latency under concurrent tournament load was p95 817 ms and
maximum 1,089 ms. This is not an isolated performance benchmark.

The validation runner now refuses a seed override without a separate output
folder, and refuses an existing manifest. This preserves earlier evidence.
Child jobs inherit the parent's Node execution flags. The reproduction notes describe flag forwarding as consistency with the parent,
without claiming that the tournament import graph requires transform mode.
Generated evidence lives under `reports/expert-oracle/v5/`. The earlier v4
reports remain historical records of different policy sources.

Reproduce from `packages/engine`:

```sh
node --experimental-transform-types tools/bot-validation-verify.ts
vp test run src/bot-integrated-findings.test.ts
```

For another tournament run, set both `BOT_VALIDATION_SEEDS` and a new
`BOT_VALIDATION_DIR` before running `tools/bot-validation.ts`. Default v5
artifacts are retained locally. The accepted runtime/catalog hash is
`cff773f1fbc38c337a80fb398a98e3ba6e3cdee548905de380a80b1b4db3ac8d`.
No hosted match or deployment was tested.

## PR review follow-up

The tournament and browser results above describe the initial v5 source. The
review fixes below change that source and are validated separately.

- The pump filter also retains responses to pending enemy damage, split damage,
  fights, and kills whose targets omit the endangered unit. Stormbringer targets
  its controller's base unit and a battlefield. The new native regression pays
  and casts it from a legal board, then lets the ordinary bot respond. Discipline
  saves the exhausted defender, which survives combat and keeps Fortified
  Position. An affordable Pit Rookie remains in hand, so the old pruning condition
  is exercised. The original Irelia opening regression still passes.
- Additional Power funding now searches breadth first within the caller's native
  probe budget. Each one-rune branch is tried before sacrificing another rune.
  A review Repeat regression places four exhausted Calm runes before one exhausted
  Chaos rune. The verified action path recycles only Chaos, legally pays Syndra's
  Repeat, retains all four Calm runes, and preserves Syndra and battlefield control.
  The recorded Alpha Strike win still passes within 768 calls.

Both regressions fail on the initial v5 source and pass after these fixes.
The focused engine checks pass **116 tests in 15 files**, with TypeScript,
package build, and scoped formatting/lint checks. No UI or rules transition was
changed, so this follow-up uses native action validation without another browser
build. The earlier browser result remains evidence for its recorded source.

Review source SHA-256 values:

| File                        | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| `src/bot.ts`                | `f4ecb8df469588b33d08717002b829127117ab8363bf91814dd4728779b0cb4c` |
| `src/bot-review-tactics.ts` | `ab740b907f14a13553ffa22676483a08566fe6f1f4ebe79b1b455219cc738534` |

Fresh review-validation seeds **4882817 and 5242879** cover Irelia–Yi and the
Akali mirror, both candidate seats, against frozen shallow v1 at 48 calls.
The repaired ordinary policy wins **8/8**. All eight archives independently pass
exact native replay, action-hash, configuration, identity, score, and source
checks, with one runtime hash:
`81d6478d2007c931613c4033b9679b7d7798e3309c80eaaf52d929ebeff029eb`.
This smaller follow-up sample is separate from the initial 40-game run above.
Generated reports remain under `reports/expert-oracle/v5/review-fixes/`.
