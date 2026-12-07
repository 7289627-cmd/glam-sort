# BUSTED! Midnight Mysteries — Agent Contract

1. `npm run gate` green before every commit. No exceptions, no partial gates.
2. Never edit `eslint.config.mjs`, `tsconfig.json`, or `tests/unit/hygiene.test.ts`; they are hash-locked, so any change is an explicit, reviewable act needing user approval.
3. No new runtime dependencies (fonts only). No classes, enums, `any`, `as`, `!`, `@ts-*`, `eslint-disable`.
4. `core/` and `content/` are pure: no DOM, no time, no `Math.random`; all randomness from seeds; all time from `tick(dt)`.
5. Never composite cut-out images onto a scene. Zones come only from the vision pipeline (`docs/V2_OVERHAUL_PLAN.md` §4.5).
6. Over budget -> cut a feature or simplify before asking for more lines. Every switch <= 6 cases; bigger dispatch = nested union or lookup table.
