# Riftbound fixture inventory

Open the multi-game simulator index at `/` and select **Riftbound**. The tester hub at `/riftbound/simulator` links to the two catalogs below. The standalone Riftbound preview on port 5195 also serves these fixtures.

The [Riftbound component inventory](/component-catalog?game=riftbound&family=Inventory) links exported components to fixtures. Use [Show missing fixtures only](/component-catalog?game=riftbound&family=Inventory&missing=1) to see which exports still need a mapping. The count excludes shared components by default.

| Catalog | Multi-game simulator | Standalone preview | Coverage |
| --- | --- | --- | --- |
| User prompt catalog | `/riftbound/simulator/tests/prompts` | `/?fixture=prompts` | Setup, consent and result flows, 35 engine decisions, 61 board and card scenes, and 73 assisted tabletop cases |
| Interaction inventory | `/simulator-ui-fixtures/game-interactions/riftbound` | `/?fixture=interactions&scenario=inventory` | 31 native moves and 25 prompt types, with controls, submission rules and board feedback |

The two catalogs overlap. Both use the same decision scene definitions. The counts measure different things: a prompt type can have several playable examples.

## Screenshot review

The [Riftbound prompt review gallery](../apps/multi-game-simulator/scripts/riftbound-prompt-review.html) shows a screenshot for each reviewed decision. It has desktop (1440 × 900) and landscape (844 × 390) views, with a choice crop, decision panel, and full board. The [review decisions](../apps/multi-game-simulator/scripts/riftbound-prompt-review.json) contain 65 numbered entries. The original playthrough covered 35 native prompts, 28 alternative or staged choices, and two opening-hand choices. It excluded the 73 assisted tabletop cases. The original capture report accompanied integration PR #4627.

Git commit `8ed3116efb` added the live prompt catalog. Commit `a648ceec18` added the screenshot review files. Commit `c5e86635a7` added previous/current comparison support. The gallery loads generated images and manifests from `implemented/desktop` and `implemented/landscape`, plus `implemented/choices.json`. The HTML and choice descriptions are tracked. The required capture directories are absent from this checkout.

The [capture script](../apps/multi-game-simulator/scripts/riftbound-prompt-playthrough.mjs) plays the decisions and records the accepted action. Its header describes the output layout. The gallery also refers to a previous capture set, a design alternatives page, and a standalone simulator build at `/prompt-fixtures.html`. Those links belong to the assembled review artifact.

## Other fixture entry points

In this table, **tests** means `/riftbound/simulator/tests` on the multi-game simulator. Standalone query strings use the Riftbound bot preview root on port 5195.

| Surface | Entry points | Use |
| --- | --- | --- |
| Manual actions, artwork and results | **tests**, **tests**`/manual-actions?case=…`, standalone `?fixture=manual&case=…`; dedicated manual preview on port 5193 | Play a staged tabletop action. Special case IDs include `artwork` and `post-game`. |
| Decision scenes | **tests**`?fixture=decision-scenes&scene=…`; standalone `?fixture=scenes&scene=…` | Stage an engine prompt or board position. The prompt catalog links to individual scenes. |
| Movement plan | **tests**`?fixture=move-plan` | Inspect a planned move. |
| Sideboarding | **tests**`/sideboard-preview`; prompt catalog → Sideboard and chosen champion | The dedicated preview includes reserves and a timer. The catalog exercises the setup decision. |
| Projected opening | **tests**`?fixture=hosted-automated`; standalone `?fixture=projected-opening` | Render a recorded server view locally. |
| Assisted opening | `/riftbound/simulator/practice?mode=manual&opening=1`; standalone `?mode=manual&opening=1` | Exercise both seats through battlefield selection, champion selection and mulligan. |
| Hosted presentation | **tests**`?fixture=hosted-presentation`; standalone `?fixture=hosted-presentation` | Inspect the presentation of hosted board events from fixture data. |
| Token artwork | **tests**`?fixture=tokens`; standalone `?fixture=tokens` | Review token faces. |
| Baron | **tests**`?fixture=baron`; standalone `?fixture=baron`; dedicated Baron preview on port 5197 | Open the same Baron fixture through three entry points. |
| Identity, Might and showdown | **tests** or standalone with `?fixture=identity`, `?fixture=might`, `?fixture=showdown` | Inspect each board treatment directly. |
| Action animation recipes | Standalone `?fixture=actions`; shared `/animation-fixtures` | Review animation samples and the cross-game inventory. |
| Component catalog | `/component-catalog` → Riftbound | Review reusable tabletop components. |

The older [playmat fixture component](../apps/multi-game-simulator/src/games/riftbound/Fixtures.page.tsx) opens at **tests**`?fixture=playmat` and contains card states, rune layouts, replay controls and animation checks. The current [route registry](../apps/multi-game-simulator/src/simulator/routeRegistry.tsx) opens the manual action page for the default tests route. The existing hub label “Tabletop animation controls” points there.

The [spell design review](riftbound-spells/design-proposal.md) has committed screenshots in its adjacent concepts directory. Older local bot-review builds also contain HTML reports for worker timing and search. Those reports measure bot behavior.

## Consolidation

Keep the tester hub as the discovery page. Use the prompt catalog for playable choices and the interaction inventory for engine coverage. Treat the screenshot gallery as a dated review artifact. Before linking it from the hub, restore or regenerate both image sets, verify the manifests against the 65 decisions, and update its links to open the corresponding live scenes. Keep the existing standalone entry points for capture scripts that use them.
