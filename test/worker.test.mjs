import assert from "node:assert/strict";
import { test } from "node:test";
import { handleTrial } from "../src/worker.js";

const env = { BOF_TURNSTILE_SITE_KEY: "site", BOF_TURNSTILE_SECRET_KEY: "fixture" };
const good = { success: true, action: "bof_trial", hostname: "backofficefactory.com" };
function run(extra = {}, check = good, e = env, upstream = 200) {
  const calls = [];
  const http = async (url, init) => { calls.push({ url, init }); return url.includes("siteverify") ? Response.json(check) : new Response("{}", { status: upstream }); };
  const body = new URLSearchParams({ name: "Sample Person", business: "Example Ltd", email: "sample@gmail.com", website: "", needs: "", "cf-turnstile-response": "tok", ...extra });
  const req = new Request("https://backofficefactory.com/api/trial", { method: "POST", body });
  return handleTrial(req, e, http).then((res) => ({ res, calls }));
}
for (const [label, extra, check] of [
  ["missing token", { "cf-turnstile-response": "" }], ["honeypot", { "company-website": "x" }],
  ["bad website", { website: "ftp://example.org" }], ["link in business", { business: "Buy now https://spam.example" }],
  ["www in name", { name: "www.spam.example" }], ["bad email", { email: "nope" }],
  ["failed challenge", {}, { success: false }], ["wrong action", {}, { ...good, action: "x" }], ["wrong host", {}, { ...good, hostname: "evil.example" }],
]) test(label, async () => {
  const { res, calls } = await run(extra, check);
  assert.equal(res.status, 422);
  assert.equal(calls.filter((c) => c.url.includes("user.dcm-inc.com")).length, 0);
});
test("accepted, optional fields blank", async () => {
  const { res, calls } = await run();
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, "success");
  const up = calls.find((c) => c.url.includes("user.dcm-inc.com"));
  const sent = new URLSearchParams(up.init.body);
  for (const k of ["name", "business", "email", "website", "needs"]) assert.ok(sent.get(k));
});
test("accepted with website", async () => assert.equal((await run({ website: "https://example.org", needs: "Bookkeeping" })).res.status, 200));
test("website without https is accepted and completed", async () => {
  const { res, calls } = await run({ website: "yourbusiness.com" });
  assert.equal(res.status, 200);
  const sent = new URLSearchParams(calls.find((c) => c.url.includes("user.dcm-inc.com")).init.body);
  assert.equal(sent.get("website"), "https://yourbusiness.com");
});
for (const bad of ["not a site", "nodot", "a b.com"]) test("bad website " + bad, async () => assert.equal((await run({ website: bad })).res.status, 422));
test("upstream failure is reported", async () => assert.equal((await run({}, good, env, 500)).res.status, 502));
test("missing settings fail closed", async () => {
  assert.equal((await run({}, good, { BOF_TURNSTILE_SITE_KEY: "site" })).res.status, 503);
  const res = await handleTrial(new Request("https://backofficefactory.com/api/trial/challenge"), { BOF_TURNSTILE_SITE_KEY: "site" });
  assert.equal(res.status, 503);
});
test("challenge returns site key", async () => {
  const res = await handleTrial(new Request("https://backofficefactory.com/api/trial/challenge"), env);
  assert.deepEqual(await res.json(), { siteKey: "site" });
});
