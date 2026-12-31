# Animation playback

## Timing and sound

See the [cross-game audit](simulator-motion-audit.md) for measured behavior,
reference games, speed tables, research and checks.

[Protocol timing](../packages/protocol/src/animations/timing.ts) owns the
unscaled durations. An adapter takes these values directly. The
[runtime compiler](../packages/simulator-runtime/src/animation/compile-plan.ts)
scales steps, start times and cue offsets once. DOM and WebGL components that
work without a plan use `cardMotionMs` or `cardStaggerMs` with effective speed.
Use `normalMotionScale` only for an existing timeline given in real milliseconds
at Normal. CSS controls use the shared `--tcg-motion-*` variables.

A routine play cue follows the card to its landing. Set an explicit
`audioOffsetMs` for another contact point. Zero means launch. A late render
subtracts elapsed time from the remaining audio delay. Keep a single owner
for the sound of each action. See the [cue catalog](kenney-sfx.md).

## Ownership

`simulator-runtime/src/animation/compile-plan.ts` compiles semantic steps and the
selected speed into one timeline. `createSimulatorAnimationScope.tsx` owns its
prepare, playback, and layout phases. The compiled deadline releases the input
gate. A missing DOM node or a missing Motion callback cannot block a match.
Completion, skip, sync, resize, speed changes, and unmount share cleanup that
cancels audio and settles presentation. Discarded queues notify every correlation,
including when motion is disabled. Sync and reset each publish one replacement.
Skip preserves its diagnostic reason. Projection-only refreshes keep the active
deadline, audio schedule, and transfer animation unchanged. Resize recovery waits
150ms and ignores unchanged or transient viewport sizes. Visual boundary timers
only reveal or hide individual cards. They do not decide when gameplay can continue.

`EntityTransferLayer.tsx` owns cross-zone movement through one portal. It captures
source geometry before rendering the destination, uses translation and uniform
scale, and suppresses the original card while its overlay is visible. Exiting
source nodes stay suppressed until cleanup. Destination cards appear as their
transfer finishes. Local slot layout is separate and uses the layout duration.
Public/private projection runs before an overlay receives an image.

The store retains authoritative and presentation snapshots. Its public settled
snapshot comes from the active transition.
Animation plans and gameplay rules remain unchanged protocol concepts.

## Gundam authoring

`packages/gundam/gundam-server-adapter/src/gundam-animation.ts` owns packet mapping,
viewer projection, setup lifecycle deltas, timing, and sequence helpers. Local and
server adapters use this mapper. The React bridge supplies snapshots, geometry,
viewer identity, and interaction gates.

At Normal, routine transfers take 392 ms, readiness changes 200 ms and layout
168 ms. Deal starts are 70 ms apart with a maximum offset of 350 ms. A command
or combat effect can use 980 ms plus a 245 ms reading pause. Routine moves have
no added reading pause. Commands move to the focus area, show their effect,
pause, then move to trash when resolved. Combat results precede removal. Keep
simultaneous results within one group and use `sequenceGundamAnimationGroups`
for ordered groups. Do not add new completion registries or component-owned locks.

Gundam live sessions catch up to the newest snapshot when queued playback
exceeds six seconds, a hidden tab becomes visible or a new sync arrives.
Local and replay queues remain ordered. Reduced motion and animation-off settle
immediately.

## Debugging and validation

Use the existing simulator animation debug setting to inspect transition IDs,
plan steps, phases, missing nodes, and live-backlog diagnostics. A missing endpoint
should produce a diagnostic and still settle on schedule. For a visual defect,
inspect endpoint registration and privacy projection before adding delays.

Focused tests cover timeline cleanup, missing endpoints, seek, speed changes,
live catch-up, resize, local ordering, shared/server mapping, and capped dealing.
Browser fixtures cover actual controls, source suppression, destination landing,
mobile artwork, and reduced motion. `e2e/specs/animation-simplification.spec.ts`
captures start, active, and settled desktop/mobile images.
