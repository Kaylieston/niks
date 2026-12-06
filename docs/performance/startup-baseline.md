# Signed-in startup baseline

Recorded on December 6, 2026 against the production build of app source `2a63347`. Playwright 1.65.1 ran headless Chromium 159.0.8154.6 on macOS 14.7.2 x64 with Node 24.10.0, Next.js 15.5.29, and disposable local PostgreSQL.

| Check history | Visit | Dashboard median (range), ms | Document TTFB, ms | JS transfer, bytes | Startup API requests | API transfer, bytes | API body, bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Empty | Cold | 2,769 (2,754–2,776) | 152 | 230,264 | 2 | 15,585 | 14,985 |
| Empty | Repeat | 1,076 (1,064–1,116) | 151 | 0 | 2 | 15,585 | 14,985 |
| 365 days, 4,692 checks | Cold | 3,805 (3,788–3,809) | 152 | 230,264 | 2 | 213,743 | 213,143 |
| 365 days, 4,692 checks | Repeat | 2,128 (2,105–2,130) | 151 | 0 | 2 | 213,743 | 213,143 |

Each row summarizes five samples. Dashboard time runs from navigation start until the signed-in heading and navigation are in the DOM. The browser records resource sizes for responses completed by that point. Transfer sizes include headers, and body sizes are decoded. The document body was 8,837 bytes in every row. Each visit recorded eight JavaScript resources, served from the browser cache on repeat visits.

The benchmark uses the Pixel 7 emulation profile with 150 ms latency, 1.6 Mbps down, 0.75 Mbps up, and 4× CPU slowdown. It signs in and provisions each synthetic account before measuring. For each sample it opens a new browser context with the session cookie and records an immediate reload in that context. The benchmark disables service workers and uses the local app date December 6, 2026 in Asia/Ho_Chi_Minh.

## After loading tabs on demand

| Check history | Cold median (range), ms | Repeat median (range), ms |
| --- | ---: | ---: |
| Empty | 2,616 (2,610–3,555) | 1,099 (1,006–1,165) |
| 365 days, 4,692 checks | 3,635 (3,610–3,638) | 2,121 (2,048–2,178) |

Cold JavaScript transfer dropped from 230,264 to 203,231 bytes, a reduction of 11.7%. Startup still fetched two API responses at this stage. The repeat-load medians remained within the baseline's observed variation.

## After consolidating startup data

Final medians and ranges combine two runs, with ten samples per row.

| Check history | Visit | Dashboard median (range), ms | Change from baseline | JS transfer, bytes | Startup API requests | API body, bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Empty | Cold | 2,692 (2,632–2,710) | 77 ms faster | 203,740 | 1 | 15,010 |
| Empty | Repeat | 1,177 (1,096–1,216) | 101 ms slower | 0 | 1 | 15,010 |
| 365 days, 4,692 checks | Cold | 2,784 (2,739–2,832) | 1,021 ms faster | 203,740 | 1 | 37,817 |
| 365 days, 4,692 checks | Repeat | 1,262 (1,209–1,322) | 866 ms faster | 0 | 1 | 37,817 |

The one-year profile transferred 82.3% fewer decoded API bytes. The empty account's repeat median increased in both runs (1,191 ms and 1,155 ms). On repeat visits, the bootstrap request started a median 639–662 ms after the last startup script response ended, depending on the account profile. The benchmark records both events so a future change to request start can be measured independently.

Verification included the full Playwright run with 90 passing tests, a final 15-test startup and tab-loading run on the reviewed build, lint, typecheck, and 57 passing unit tests.

## Reproduce and compare

Use disposable PostgreSQL on loopback. Set `PLAYWRIGHT_CHROMIUM_PATH` to the local Chromium binary when it differs from the Playwright configuration default. Run the benchmark with the same machine and browser version, and compare medians and ranges after each change. Check initial JavaScript transfer for bundle work, and compare startup API and document bytes together if a change moves data into the document.

```sh
export DATABASE_URL="postgresql://review:review@localhost:34180/review"
export BETTER_AUTH_URL="http://localhost:34179"
export BETTER_AUTH_SECRET="local-test-secret-at-least-32-characters"
export KAYLIE_USER_ID="e2e-kaylie"
unset PLAYWRIGHT_BASE_URL PLAYWRIGHT_SKIP_BUILD
docker compose -f docker-compose.test.yml up -d --wait
npx prisma migrate deploy
npm run test:e2e -- tests/e2e/startup.spec.ts tests/e2e/tab-loading.spec.ts tests/e2e/bootstrap.spec.ts
NIKS_STARTUP_BENCHMARK=1 PLAYWRIGHT_SKIP_BUILD=1 npm run test:e2e -- tests/e2e/startup-benchmark.spec.ts --project=mobile-android --workers=1
docker compose -f docker-compose.test.yml down -v
```

The first Playwright command builds the app and runs the startup regressions on all three configured profiles. The benchmark then reuses that build. Its `startup-benchmark` attachment in `playwright-report` and `test-results/results.json` contains individual samples and medians. Copy the report before running Playwright again if you need to retain the individual samples.
