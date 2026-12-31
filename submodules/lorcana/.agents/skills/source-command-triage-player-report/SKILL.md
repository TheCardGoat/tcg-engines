---
name: source-command-triage-player-report
description: Compatibility router for the migrated Lorcana triage-player-report source command. Use only when an older prompt explicitly invokes source-command-triage-player-report.
---

# Player Report Compatibility Router

Use the root command `.agents/commands/triage-player-report.md` in the private checkout.
In the public mirror, follow the [Lorcana command](../../commands/triage-player-report.md).
It owns replay evidence, card lookup, rules validation, TDD, implementation,
and external-write boundaries.

Do not duplicate the triage flow or provider placeholders here.
