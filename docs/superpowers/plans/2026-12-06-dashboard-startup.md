# Dashboard Startup Implementation Plan

**Goal**

Show Today sooner on cold and repeat signed-in visits while preserving the dashboard's account isolation and history behavior.

**Architecture**

Load feature tabs when selected. Serve a single authenticated startup response containing the core state, recent history, and a compact continuation for long streaks. Keep detailed history available through the existing history API.

**Stack**

Next.js App Router, React, Prisma, Better Auth, and Playwright.

**Reference**

[Measured baseline and benchmark commands](../../performance/startup-baseline.md) · [Startup regressions](../../../tests/e2e/startup.spec.ts)

## Constraints

- Preserve per-request session validation, the expected-account header, private `no-store` responses, and the account boundary's abort and redirect behavior.
- Use the browser's local date for routine selection, streaks, and Advent. Include test cases where the browser date differs from the server date.
- Preserve the 80% threshold, yesterday fallback, 400-day cap, current routine cycle, optimistic check writes, and Advent glow.
- Run fixtures and measurements with disposable loopback PostgreSQL.

## 1. Load feature tabs on demand

**Files**

`components/NiksApp.tsx`, `components/ShelfView.tsx`, `lib/products.ts` (new), and `tests/e2e/startup.spec.ts`.

- [x] Extend the startup test to verify that a first visit to each tab renders its content and that the Today routine action opens the correct section on its first use. Run the benchmark to record startup JavaScript transfer for this change.
- [x] Move the existing `paoInfo` function to `lib/products.ts` so Today can determine expiry without importing Shelf. Use module-scope `next/dynamic` imports for Routine, Shelf, Mood, and Progress. Preserve the shared app state, the pending routine target, and the history wrapper. Show localized loading text within the selected tab while its code loads and keep navigation usable if that download fails.
- [x] Run the startup regressions and rerun the benchmark. Compare cold JavaScript transfer against 230,264 bytes and check both account profiles' dashboard times. Verify the first tap into each tab with the benchmark's throttled profile as well.

## 2. Use one startup request and return recent check details

**Files**

`app/api/bootstrap/route.ts` (new), `lib/dates.ts`, `lib/habits.ts`, `lib/types.ts`, the dashboard views, `tests/e2e/bootstrap.spec.ts`, and `tests/e2e/privacy.spec.ts`.

- [x] Add a browser test that counts one startup data request to `GET /api/bootstrap?today=YYYY-MM-DD` and checks the date in a browser timezone across midnight from the server. Cover unsigned requests, a mismatched expected account, an invalid date, cache headers, and private-letter access with the same account cases as `/api/state`.
- [x] Implement the route using `requireUser`, `isDateKey`, `loadState`, `loadPrivateState`, and `loadHistory`. Validate the session once in this handler. Define `BootstrapResponse` as `{ state: State; before: string; checksFrom: string; streakCarry: number }` in `lib/types.ts`. In `state`, keep the current mood, skin, and check detail window from `today - 41` through `today + 6`. Set `before` and `checksFrom` to the first day of that window. Preserve `/api/state` and the history API's existing callers.
- [x] Derive `streakCarry` on the server before discarding older check details from the response. It counts consecutive qualifying days ending on the day before `checksFrom` using the same routines and `dayStat` rules as the client. Add it to the local run only when the run reaches the history cutoff, then cap the result at 400. Prefer the local run for the recent window so an optimistic check can immediately change the displayed streak. Test a gap at the cutoff, a streak that crosses it, and the 400-day cap.
- [x] Replace the two boot reads with one account-bound request using `dateKey()`. Use the new cutoff when merging older pages and keep paging independent of Today. Assert that an older check within the previous 400-day window still contributes to Progress after it loads. Run the existing mood-history, Advent, and privacy regressions.
- [x] Invalidate or refresh the continuation after a committed edit that changes historical completion, including schedule steps, cycle start, or product deletion. Use the same account-bound request and apply only the continuation so a refresh cannot overwrite optimistic checks or discard history already loaded. Ignore results from a superseded account, date, or edit. Add a regression for a schedule edit during a streak that crosses the cutoff, and cover a failed refresh with a retry that preserves the committed edit.
- [x] Run the same benchmark again. Compare against the 213,143 decoded API bytes and 3,805 ms cold / 2,128 ms repeat medians for the one-year fixture. The reply count should drop to one and the older check rows should disappear from the startup response. Use a second run on each build if the timing difference is within the observed variation.

## 3. Verify and reassess the startup sequence

- [x] Run `npm run lint && npm run typecheck && npm test`, the full Playwright suite, and the dedicated benchmark with the same environment used for the baseline. Record each phase's results alongside the baseline.
- [x] Profile the bootstrap read separately from asset downloads. The final benchmark records the last startup script response and first API start separately.
- [ ] Evaluate starting the same account-bound read earlier in a separate comparison. Preserve the browser date and session and cache rules.
