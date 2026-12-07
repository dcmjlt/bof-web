// BOF-3: the trial form posts here (same origin). The Worker checks the
// honeypot and the Turnstile token, then forwards the lead to the DCM mail
// endpoint. A rule on dcm-inc.com blocks posts to that endpoint that do not
// come from this Worker's zone, so a script cannot bypass this check.
//
// Settings on the bof-web Worker:
//   BOF_TURNSTILE_SITE_KEY    plain var (wrangler.jsonc), public
//   BOF_TURNSTILE_SECRET_KEY  secret
// A missing setting fails closed: the form shows "verification unavailable".

const UPSTREAM = "https://user.dcm-inc.com/backoffice_factory";
const HOSTS = new Set(["backofficefactory.com", "www.backofficefactory.com"]);
const ACTION = "bof_trial";
const LIMITS = { name: 120, business: 200, email: 254, website: 2048, needs: 3000, "page-source": 300 };
const EMAIL = /^[^\s@<>,;:"()\\]+@[^\s@<>,;:"()\\]+\.[^\s@<>,;:"()\\]+$/;

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" },
});
const fail = (status, msg) => json(status, { status: "fail", msg });

// Returns "" when blank, the full URL when valid (https:// is added if missing), null when invalid.
function normalizeWebsite(value) {
  if (!value) return "";
  if (/[\s\\]/.test(value)) return null;
  const full = /^https?:\/\//i.test(value) ? value : "https://" + value;
  try {
    const url = new URL(full);
    return /^[^.]+(\.[^.]+)+$/.test(url.hostname) && !url.username && !url.password ? full : null;
  } catch { return null; }
}

export async function handleTrial(request, env, http = fetch) {
  const url = new URL(request.url);
  if (url.pathname === "/api/trial/challenge" && request.method === "GET") {
    if (!env.BOF_TURNSTILE_SITE_KEY || !env.BOF_TURNSTILE_SECRET_KEY) return fail(503, "Service temporarily unavailable.");
    return json(200, { siteKey: env.BOF_TURNSTILE_SITE_KEY });
  }
  if (url.pathname !== "/api/trial") return fail(404, "Not found.");
  if (request.method !== "POST") return fail(405, "Method not allowed.");

  let data;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return fail(422, "Invalid form field.");
    data = new URLSearchParams(raw);
  } catch { return fail(422, "Invalid form field."); }

  if ((data.get("company-website") || "").trim()) return fail(422, "Unable to accept this request.");

  const fields = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const values = data.getAll(key);
    const value = values[0] || "";
    if (values.length > 1 || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) return fail(422, "Invalid form field.");
    fields[key] = value.trim();
  }
  const { name, business, email } = fields;
  const website = normalizeWebsite(fields.website);
  // Name and business go into the notification subject and greeting: one line, no links.
  const plain = (v) => v.length >= 2 && !/[\r\n]|:\/\/|www\./i.test(v);
  if (!plain(name) || !plain(business) || !EMAIL.test(email) || website === null) {
    return fail(422, "Check your contact details and website.");
  }

  const token = data.get("cf-turnstile-response") || "";
  if (!token || token.length > 2048) return fail(422, "Complete the verification.");
  if (!env.BOF_TURNSTILE_SECRET_KEY) return fail(503, "Service temporarily unavailable.");

  let check;
  try {
    const body = new URLSearchParams({ secret: env.BOF_TURNSTILE_SECRET_KEY, response: token });
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) body.set("remoteip", ip);
    const res = await http("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    check = await res.json();
  } catch { return fail(503, "Verification unavailable. Please try again."); }
  if (!check || check.success !== true || check.action !== ACTION || !HOSTS.has(check.hostname)) {
    return fail(422, "Complete the verification again.");
  }

  // The mail endpoint still requires every field, so optional ones get a placeholder.
  const lead = new URLSearchParams({
    name, business, email,
    website: website || "Not provided",
    needs: (fields.needs || "Not provided") + (fields["page-source"] ? "\n\nPage: " + fields["page-source"] : ""),
  });
  try {
    const res = await http(UPSTREAM, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: lead.toString(),
    });
    if (!res.ok) return fail(502, "Unable to confirm delivery.");
  } catch { return fail(502, "Unable to confirm delivery."); }
  return json(200, { status: "success", msg: "" });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/trial" || pathname.startsWith("/api/trial/")) return handleTrial(request, env);
    return env.ASSETS.fetch(request);
  },
};
