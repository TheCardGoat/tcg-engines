# Gundam Catalog Fidelity and Behavioral Coverage Audit

Generated: 2026-12-20T20:35:38.164Z

## Printing parity

- Official unique printings: 2219
- Runtime unique printings: 2233
- Missing official printings: 0
- Extra runtime printings: 14
- Canonical cards: 1300 (1367 authored definitions; 65 duplicate-owner groups).

## Effect fidelity

- Total fidelity exceptions: 0
- Structure matches parser: 899
- No behavior required: 401
- Printed-text mismatches: 0
- Parser-unparsed: 0
- Parser fallbacks: 0
- Parser/runtime mismatches: 0

## Behavioral coverage

- Behavioral review queue: 0
- Behavioral proof present: 899
- Partial behavioral coverage: 0
- Behavioral test missing: 0
- Missing test files: 0
- Runtime fallback, empty action, or unparsed cards: 0
- Meaningful runtime fallback/unparsed cards: 0
- Untested meaningful runtime fallback cards: 0
- No behavior required: 401
- Verified harness blockers: 4

## Verified harness blockers

- EB01-040 Gundam Epyon: The standard two-player test verifies that the condition stays inactive. Activation requires at least two opponents and is outside this format.
- EB01-044 Justice Gundam (EX): The standard two-player test verifies that the condition stays inactive. Activation requires at least two opponents and is outside this format.
- EB01-055 Dom Gross Beil: The standard two-player test verifies that the condition stays inactive. Activation requires at least two opponents and is outside this format.
- EB01-058 Extreme Gundam: The standard two-player test verifies that the condition stays inactive. Activation requires at least two opponents and is outside this format.

## Fidelity mismatches

| Card | Status | Source | Printed clause | Parsed clause | Runtime clause |
| ---- | ------ | ------ | -------------- | ------------- | -------------- |

## Behavioral review queue (risk ordered)

| Card | Risk | Fidelity | Coverage | Source | Test |
| ---- | ---: | -------- | -------- | ------ | ---- |

The JSON report lists every canonical card. It includes the printed, parsed and runtime clauses for fidelity exceptions. Behavior requires a public action in each test plus a per-card review record or declaration. The keyword and setup checks run separately.
