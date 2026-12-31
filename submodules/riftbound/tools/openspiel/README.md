# Riftbound × OpenSpiel training setup

Headless, browser-free bot training for the Riftbound rules engine using
[OpenSpiel](https://github.com/google-deepmind/open_spiel). The engine keeps
owning the rules; OpenSpiel owns the learning algorithms. Nothing here starts
a simulator, a server, or a browser.

```
┌──────────────┐  JSON lines   ┌────────────────────┐  engine API   ┌────────────────────┐
│ pyspiel game │ ───stdio───►  │ bridge server (TS) │ ──in-proc──►  │ riftbound engine   │
│ (python/)    │ ◄───────────  │ src/serve.ts (bun) │               │ packages/engine    │
└──────────────┘               └────────────────────┘               └────────────────────┘
```

- **Server (`src/`)** — a JSON-line stdio server. The Riftbound adapter maps
  the engine into OpenSpiel concepts: `suggestedActions(state, actor)` becomes
  `legal_actions`, `applyAction` applies moves, `projectGame`-compatible
  private-info rules drive the observation encoders, `state.winner` drives
  rewards. Sessions are named handles; `clone` is a server-side deep copy.
- **Python (`python/`)** — registers the game as `tcg_riftbound` with pyspiel,
  so every OpenSpiel algorithm, environment, and policy tooling works:
  `rl_environment`, `policy.Policy`, NFSP (PyTorch), ISMCTS, and friends.

## Why this shape

- **Determinism**: the engine's PRNG lives inside `GameState` (`state.rng`),
  so transitions are a pure function of (full state, action). Clones replay
  exactly — verified by tests on both sides of the bridge.
- **Hidden information**: observations are encoded per viewer. Opponent hand
  identities, deck orders, and face-down contents never enter the tensor or
  string observation (tests assert this). The engine's deck shuffles are
  modeled as `SAMPLED_STOCHASTIC` chance resolved internally.
- **Action space**: moves are serialized to *canonical strings* (printed card
  identities + public places; payment minutiae such as which rune instance
  funded what are stripped) and hashed into a 65536-slot integer space with
  deterministic collision probing. The same semantic move keeps the same slot
  across states, which is what makes function approximation learnable.
  `action_space_size` is a game parameter.
- **Legal actions** are the engine's validated suggestion set
  (`suggestedActions`), not raw candidate enumeration: every slot is accepted
  by `applyAction` as-is.
- **Rewards**: zero-sum terminal ±1 (draws, including the 2000-step engine
  cap, score 0). No shaping by default.
- **Observation**: a versioned 125-dim float vector (`src/features.ts`,
  layout exported as `OBSERVATION_LAYOUT`): per-location occupancy, per-player
  aggregates, own-hand energy-cost histogram, prompt one-hots, global turn
  state. String observations carry the same info as compact text with the
  viewer's own hand spelled out (name + card id).

## Setup

```sh
cd submodules/riftbound/tools/openspiel/python
./setup-env.sh          # .venv + open-spiel + numpy + torch
.venv/bin/python selftest.py
```

The server side needs no extra install: it runs engine **sources** directly
with bun (`bun src/serve.ts`; falls back to
`node --experimental-transform-types`), so training always uses current rules.
`bun` is resolved from PATH or `~/.vite-plus/bin`; override the launch with
`TCG_RIFTBOUND_SERVER="<command>"`.

## Train (NFSP self-play)

```sh
cd python
.venv/bin/python train_nfsp.py \
  --episodes 2000 \
  --decks gorica-akali \
  --save checkpoints/nfsp-gorica \
  --eval-every 200 --save-every 200 \
  --hidden-layers 256
```

Every episode gets a fresh engine seed (mirror of the named tournament deck by
default; any two names or inline DeckList JSON via `--decks`/params). Progress
lines are JSON (`episode`, `engineSteps`, win rate vs uniform, losses). Both
agents' networks save to `<save>/agent0.pt`, `<save>/agent1.pt`.

## Evaluate

```sh
.venv/bin/python evaluate.py --candidate first  --opponent random   --episodes 20
.venv/bin/python evaluate.py --candidate expert --opponent random   --episodes 20
.venv/bin/python evaluate.py --candidate nfsp   --opponent expert   --checkpoint checkpoints/nfsp-gorica
```

Each seed is played twice with seats swapped (paired evaluation). Candidates:
`first` (engine's first suggestion), `random`, `expert` (the engine's oracle
search bot — a strength yardstick, not a fairness baseline), `uniform`, and
`nfsp` (trained checkpoint). `expert` policies are oracle-information; per the
bot-lab conventions they are diagnostic comparisons, not promotion evidence.

## pyspiel usage from any script

```python
import pyspiel
import tcg_riftbound_openspiel  # registers the game

game = pyspiel.load_game("tcg_riftbound", {
    "decks": "gorica-akali,ekpilot-master-yi",   # tournament deck names
    "seed": 1234,                                 # each new_initial_state increments
    "action_space_size": 65536,
    "max_actions": 2000,
    # "decks_json": '<DeckList JSON>', "first_player": "p1",
    # "battlefields": "ogn-294-298,ogn-280-298", "format": "standard",
    # "test": true  → relaxed deck sizes for fast scenarios
})
state = game.new_initial_state()
state.apply_action(state.legal_actions(state.current_player())[0])
```

The Python client spawns one shared engine-server subprocess per interpreter
(`tcg_riftbound_openspiel.bridge.shared_bridge()`); game and session creation
are cheap round trips.

## Raw bridge protocol

`src/protocol.ts` is the contract: one JSON object per line, request/response
alternation. Ops: `ping`, `info`, `create`, `clone`, `drop`, `actor`, `legal`,
`apply`, `obs`, `view`, `suggest` (policies `first`/`random`/`expert`). All
responses echo `op`. Handy for driving the engine from anything that can
speak JSON lines.

## Validation performed

- TypeScript: `vp test run` (15 tests) and `vp check` clean — protocol,
  canonical slots, observation shape/leak guards, server ops, clone/seed
  determinism over streamed sessions.
- Python: `selftest.py` — full random/first duel via raw ops, clone replay
  equality, per-viewer observation privacy, pyspiel registration,
  `rl_environment` full episode, clone equality at the pyspiel level.
- Learning loop: 10-episode NFSP smoke run (losses update, checkpoints
  written), checkpoint restore, paired evaluation (expert 100% vs random,
  first 67% vs random over 6 legs).

## Known limits

- Throughput is RPC-bound (~2–4 s per training episode, single server
  process). Parallel training across processes works today (each interpreter
  gets its own server); a batched/in-process runtime is the next perf step.
- The action set is the engine's validated suggestion set. Theoretically
  legal-but-unsuggested command shapes (arbitrary movement groups, explicit
  trigger/damage orderings) are not exposed as separate actions.
- The v1 observation is aggregate-based; per-card slots (with a card-embedding
  vocabulary) are the natural next encoder revision (`OBSERVATION_LAYOUT` is
  versioned for exactly this).
- Engine rules current as of `rulesVersion 2026-10-09`; checkpoints are not
  portable across rule or encoder versions.
