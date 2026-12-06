import { devices, type Page } from "@playwright/test";
import { expect, signInFixture, test } from "./fixtures";
import { seedStartupChecks, startupCpuThrottle, startupNetwork, startupTime, startupTimezone } from "./startup-fixture";

const samplesPerProfile = 5;

async function snapshot(page: Page) {
  await expect(page.getByRole("heading", { name: "Hi Reviewer", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation")).toBeVisible();
  await page.waitForLoadState("load");
  return page.evaluate(() => {
    const ready = performance.getEntriesByName("dashboard-visible")[0].startTime;
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    const resources = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => entry.responseEnd <= ready && new URL(entry.name).origin === location.origin);
    const scripts = resources.filter((entry) => {
      const path = new URL(entry.name).pathname;
      return path.startsWith("/_next/static/") && path.endsWith(".js");
    });
    const api = resources.filter((entry) => new URL(entry.name).pathname.startsWith("/api/"));
    return {
      dashboardMs: Math.round(ready),
      documentTtfbMs: Math.round(navigation.responseStart),
      lastScriptEndMs: Math.round(Math.max(0, ...scripts.map((entry) => entry.responseEnd))),
      firstApiStartMs: api.length ? Math.round(Math.min(...api.map((entry) => entry.startTime))) : 0,
      scriptRequests: scripts.length,
      scriptTransferBytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
      apiRequests: api.length,
      apiTransferBytes: api.reduce((sum, entry) => sum + entry.transferSize, 0),
      apiDecodedBytes: api.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
      documentDecodedBytes: navigation.decodedBodySize,
    };
  });
}

type Sample = Awaited<ReturnType<typeof snapshot>>;

function summarize(samples: Sample[]) {
  const keys = Object.keys(samples[0]) as Array<keyof Sample>;
  return Object.fromEntries(keys.map((key) => {
    const values = samples.map((sample) => sample[key]).sort((a, b) => a - b);
    return [key, { median: values[Math.floor(values.length / 2)], min: values[0], max: values[values.length - 1] }];
  }));
}

test("measure cold and repeat signed-in dashboard loads", async ({ browser, page, baseURL }, info) => {
  test.skip(process.env.NIKS_STARTUP_BENCHMARK !== "1", "Enable with NIKS_STARTUP_BENCHMARK=1");
  test.skip(info.project.name !== "mobile-android", "Use the Pixel 7 profile for comparisons");
  test.setTimeout(120_000);
  expect(baseURL).toMatch(/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/);

  await page.clock.setFixedTime(startupTime);
  const results = [];
  for (const days of [0, 365]) {
    await signInFixture(page);
    const { checkCount } = await seedStartupChecks(page, days);
    const storageState = await page.context().storageState();
    const cold: Sample[] = [];
    const repeat: Sample[] = [];
    for (let sample = 0; sample < samplesPerProfile; sample++) {
      const context = await browser.newContext({
        ...devices["Pixel 7"],
        baseURL,
        storageState,
        serviceWorkers: "block",
        timezoneId: startupTimezone,
      });
      try {
        const visit = await context.newPage();
        const cdp = await context.newCDPSession(visit);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", startupNetwork);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: startupCpuThrottle });
        await visit.addInitScript((fixtureTime) => {
          // The Playwright clock also replaces the browser's performance timeline.
          const browserStartedAt = Date.now();
          const realNow = Date.now;
          const now = () => fixtureTime + realNow() - browserStartedAt;
          window.Date = new Proxy(Date, {
            apply: (date) => new date(now()).toString(),
            construct: (date, args, target) => Reflect.construct(date, args.length ? args : [now()], target),
            get: (date, key, receiver) => key === "now" ? now : Reflect.get(date, key, receiver),
          });
          const observer = new MutationObserver(() => {
            if (!document.querySelector("nav") || document.querySelector("main h1")?.textContent !== "Hi Reviewer") return;
            performance.mark("dashboard-visible");
            observer.disconnect();
          });
          observer.observe(document, { childList: true, characterData: true, subtree: true });
        }, startupTime.getTime());
        await visit.goto("/", { waitUntil: "commit" });
        cold.push(await snapshot(visit));
        await visit.reload({ waitUntil: "commit" });
        repeat.push(await snapshot(visit));
      } finally {
        await context.close();
      }
    }
    results.push({ days, checkCount, cold, repeat, summary: { cold: summarize(cold), repeat: summarize(repeat) } });
  }

  const report = {
    browser: browser.version(),
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    project: info.project.name,
    network: startupNetwork,
    cpuThrottle: startupCpuThrottle,
    samplesPerProfile,
    results,
  };
  await info.attach("startup-benchmark", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
  console.log("Startup benchmark", JSON.stringify({
    ...report,
    results: results.map(({ days, checkCount, summary }) => ({ days, checkCount, summary })),
  }));
});
