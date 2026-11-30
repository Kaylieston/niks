import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

test("worker serves only its public shell offline, purges old Niks caches and preserves unrelated caches", async () => {
  const origin = "https://niks.example.test";
  const listeners = new Map<string, (event: unknown) => void>();
  const deleted: string[] = [];
  const precached: string[] = [];
  const shell = {
    addAll: async (urls: string[]) => precached.push(...urls),
    match: async (key: string) => new Response(key),
  };
  vm.runInNewContext(fs.readFileSync("public/sw.js", "utf8"), {
    URL, Response, location: { origin },
    self: {
      addEventListener: (name: string, fn: (event: unknown) => void) => listeners.set(name, fn),
      skipWaiting() {}, clients: { claim() {} },
    },
    caches: {
      open: async () => shell,
      keys: async () => ["niks-v9", "other-app"],
      delete: async (key: string) => deleted.push(key),
    },
    fetch: async () => { throw new TypeError("offline"); },
  });
  for (const stage of ["install", "activate"]) {
    let complete: Promise<unknown> | undefined;
    listeners.get(stage)!({ waitUntil(promise: Promise<unknown>) { complete = promise; } });
    await complete;
  }
  assert.deepEqual(deleted, ["niks-v9"]);
  assert.deepEqual(precached.filter((key) => key.endsWith(".html") || key === "/" || key.startsWith("/api")), ["/offline.html"]);
  function offline(path: string, mode: string) {
    let response: Promise<Response> | undefined;
    listeners.get("fetch")!({
      request: { url: origin + path, method: "GET", mode },
      respondWith(promise: Promise<Response>) { response = promise; },
    });
    return response;
  }
  for (const path of ["/", "/sign-in", "/sign-up?code=test"]) {
    assert.equal(await (await offline(path, "navigate"))?.text(), "/offline.html");
  }
  for (const path of ["/api/state", "/api/auth/get-session", "/api/invites/check?code=test"]) {
    for (const mode of ["cors", "navigate"]) await assert.rejects(offline(path, mode)!, /offline/);
  }
  assert.equal(offline("/?_rsc=test", "cors"), undefined);
});
