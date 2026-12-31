---
name: cyberpunk-self-improve
description: Route Cyberpunk improvement to an OpenSpiel training round or the existing heuristic player/coach loop.
user_invokable: true
---

# Cyberpunk strategy improvement

In the private checkout, follow the root command
`.agents/commands/cyberpunk-self-improve.md` with `$ARGUMENTS` and the
current task context intact. It owns method selection and defaults.

In the public mirror, use the [OpenSpiel guide](../../tools/openspiel/README.md)
for training and checkpoint evaluation. For heuristic coaching, follow
[the player and coach workflow](../skills/self-improve-bot/SKILL.md),
including its journal and acceptance criteria. Run one method at a time.
