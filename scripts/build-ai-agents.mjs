#!/usr/bin/env node
/* Builds /ai-agents/ (catalogue), /ai-agents/<agent>/ and /ai-agents/setup/.
 * Nav and footer are lifted from /ai-back-office/ so the design stays in step.
 * Agent list mirrors list_agents on the BOF connector. Re-run after adding an agent:
 *   node scripts/build-ai-agents.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://backofficefactory.com";
const MCP = "https://mcp.backofficefactory.com/mcp";
const CONNECTOR = "BOF - Back Office Factory";
const src = readFileSync(join(ROOT, "ai-back-office/index.html"), "utf8");
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const NAV = cut('<div class="nav-shell"', '<main id="main">').replaceAll("src=ai-back-office", "src=ai-agents")
  .replace('<a href="/#faq">FAQs</a>\n      </div>', '<a href="/ai-agents/">AI agents</a>\n        <a href="/#faq">FAQs</a>\n      </div>')
  .replace('<a href="/#faq">FAQs</a>\n            <a href="/?src', '<a href="/ai-agents/">AI agents</a>\n            <a href="/#faq">FAQs</a>\n            <a href="/?src');
const FOOT = src.slice(src.indexOf("<footer")).replaceAll("src=ai-back-office", "src=ai-agents");
const HEAD_TAIL = cut('<link rel="preconnect"', "</head>");

// [slug, name, category, summary, what it does (list), what stays with you]
const AGENTS = [
  ["accounts-agent", "Accounts Agent", "Finance", "Keeps your books up to date every day: bank imports, invoices, receipts, month closing, VAT and billing reviews in your accounting software.",
    ["Imports bank transactions and posts them to the right accounts", "Creates customer invoices from your billing source and matches receipts", "Chases overdue invoices with your reminder rules", "Closes the month and prepares VAT and billing reviews", "Reports bank balances daily and on the 1st"],
    "Paying suppliers, approving adjustments and filing returns"],
  ["tax-agent", "Tax Agent", "Finance", "Reviews your accounts and plans so you pay the lowest tax the law allows and meet every filing and payment rule on time.",
    ["Checks year end entries before the accounts are filed", "Works out the tax bill and shows the working", "Compares salary, dividend and pension options for owners", "Checks reliefs, VAT thresholds and cross-border rules", "Keeps a calendar of every filing and payment due"],
    "Filing returns, paying tax and signing off advice with your adviser"],
  ["chargeback-agent", "Chargeback Agent", "Finance", "Handles chargebacks from the first notice to the dispute reply, with the evidence pulled from your order records.",
    ["Logs each chargeback the day it arrives", "Collects order, delivery and customer evidence", "Drafts the dispute reply in the format the bank needs", "Tracks deadlines and outcomes"],
    "Deciding to accept or fight a dispute"],
  ["risk-agent", "Risk Agent", "Risk and security", "Reviews orders for fraud and runs customer KYC checks, learning from every outcome.",
    ["Scores new orders against your risk rules", "Asks customers for KYC documents and checks them", "Passes, holds or flags orders with the reason", "Turns confirmed fraud into tested new rules"],
    "Changing the rules that block orders"],
  ["order-agent", "Order Agent", "Operations", "Fixes order issues, refunds, fulfilment gaps and closure checks for online stores and booking sites.",
    ["Finds orders stuck between payment and fulfilment", "Prepares refunds and supplier follow ups", "Checks every order is closed correctly", "Reports order gaps by cause"],
    "Approving refunds above your limit"],
  ["customer-service-agent", "Customer Service Agent", "Customer service", "Sends first replies to tickets, reviews chats and keeps your service KPIs and review moderation on track.",
    ["Drafts or sends first replies from your knowledge base", "Reviews agent chats for quality", "Tracks response and resolution KPIs", "Moderates product and store reviews"],
    "Complaints that need a person and goodwill offers"],
  ["email-agent", "Email Agent", "Coordination", "Manages shared and personal mailboxes: sorts mail, files it and drafts the replies.",
    ["Sorts each email as it arrives", "Drafts replies in your voice", "Routes mail to the right team or system", "Keeps inboxes at zero"],
    "Sending anything that commits the company"],
  ["hr-agent", "HR Agent", "People", "Answers the HR mailbox, prepares employee letters and keeps role automation running.",
    ["Drafts replies to HR questions from your policies", "Prepares employment, salary and experience letters", "Tracks starters and leavers", "Monitors automated parts of each role"],
    "Hiring, pay and disciplinary decisions"],
  ["seo-agent", "SEO Agent", "Marketing", "Checks your store and landing pages, watches site health and follows up with your SEO agency.",
    ["Audits pages for technical and on-page issues", "Monitors rankings and site health", "Turns findings into tasks for your team or agency", "Follows up until each fix is live"],
    "Budget and agency decisions"],
  ["merchandising-agent", "Merchandising Agent", "Marketing", "Keeps product listings complete and accurate, watches marketplace policy alerts and reports merchandising results.",
    ["Checks listings for missing or wrong content", "Picks up marketplace policy alerts", "Reports what each merchandising change did", "Flags low margin and pricing issues"],
    "Pricing and range decisions"],
  ["affiliate-agent", "Affiliate Agent", "Sales and business development", "Handles affiliate code requests, keeps offer coverage complete and checks partner compliance.",
    ["Processes partner code requests", "Finds offers missing from your network", "Checks partners follow your terms", "Reports partner performance"],
    "Partner payments and commercial terms"],
  ["engineering-agent", "Engineering Agent", "Technology", "Merges code, prepares releases, writes engineering reports and keeps your AI platform up to date.",
    ["Turns tickets into reviewed pull requests", "Prepares and checks releases", "Reports work in progress and blockers", "Keeps automations and connectors running"],
    "Production releases that need sign off"],
  ["assistant-agent", "Assistant Agent", "Coordination", "Your assistant: takes requests, keeps your decision list short and runs the AI task queue for your team.",
    ["Turns requests into tasks with an owner and date", "Brings you decisions one at a time", "Runs scheduled task hubs", "Hands work to the right agent"],
    "Your decisions"],
  ["real-estate-agent", "Real Estate Agent", "Operations", "Keeps tenancies, rent due, payments received and owner payouts up to date in your accounts, and flags anything late.",
    ["Tracks every tenancy and renewal date", "Matches rent received to rent due", "Prepares owner payouts and statements", "Flags late or short payments"],
    "Releasing payouts and lease decisions"],
  ["business-development-agent", "Business Development Agent", "Sales and business development", "Screens new leads, keeps your CRM up to date, follows up every open deal and prepares proposals and quotes.", ["Screens each new lead against your ideal customer", "Researches companies and contacts and fills the CRM", "Moves deals to the right stage from the latest reply", "Drafts follow ups on the last email in the thread", "Prepares proposals and quotations from your price list"], "Sending proposals, agreeing prices and signing deals"],
  ["legal-agent", "Legal Agent", "Legal and compliance", "Drafts agreements from your templates, reviews incoming contracts against your playbook and tracks every signature and renewal.", ["Drafts agreements from your templates", "Reviews incoming contracts clause by clause against your playbook", "Checks names, dates and amounts before handover", "Tracks signatures and files signed copies", "Adds renewal and notice dates to your register"], "Signing, accepting terms and legal opinions"],
  ["compliance-agent", "Compliance Agent", "Legal and compliance", "Keeps a register of every licence, filing and renewal, and makes sure each one is done before it is due.", ["Keeps every licence, filing and renewal in one register", "Checks official sources for changed requirements", "Prepares filing and renewal packs before the due date", "Reminds the owner and records the outcome", "Reports anything overdue or at risk"], "Filing, paying fees and signing declarations"],
  ["security-agent", "Security Agent", "Risk and security", "Handles security incidents, joiner and leaver access, access reviews and allowlisting requests.", ["Contains incidents by blocking the user, key or address", "Records each incident with its evidence and fix", "Removes every access when someone leaves", "Runs access reviews and flags excess access", "Checks and processes allowlisting requests"], "Access changes outside your runbook and any public disclosure"],
  ["qa-agent", "Quality Assurance Agent", "Operations", "Checks the work of people and other agents against each process, finds what was missed and fixes the cause.", ["Samples completed work against its process", "Checks service KPIs against your targets", "Checks every shift and task list was completed", "Fixes the process when a step is missing or unclear", "Reports issues only, with the fix"], "Staff performance and pay decisions"],
  ["paid-media-agent", "Paid Media Agent", "Marketing", "Reports ad spend against orders and real profit, and flags campaigns that lose money.", ["Pulls spend and conversions from your ad platforms", "Matches conversions to paid orders and real profit", "Reports profit by campaign, losers first", "Checks agency reports against the source figures", "Suggests budget moves with the numbers"], "Budget changes and launching or pausing campaigns"],
  ["email-marketing-agent", "Email Marketing Agent", "Marketing", "Plans and builds email campaigns, keeps your lists clean and watches deliverability.", ["Builds campaigns from your calendar and brand", "Segments lists and removes bounces and unsubscribes", "Tests links and rendering before sending", "Reports opens, clicks and revenue per campaign", "Flags spam complaints and reputation drops"], "Sending to customers and adding new list sources"],
  ["content-agent", "Content Agent", "Marketing", "Writes briefs, drafts and updates for blogs and pages, then checks them before publishing.", ["Picks topics from your keyword plan", "Writes the brief, then the draft in your voice", "Checks facts, links and on-page SEO", "Prepares the post as a draft in your CMS", "Refreshes old posts that lose traffic"], "Publishing"],
  ["knowledge-base-agent", "Knowledge Base Agent", "Customer service", "Turns real customer chats into approved answers for your chat bot and support team.", ["Finds questions your chat bot could not answer", "Drafts answers from your policies and past resolutions", "Sends new answers for approval", "Adds approved answers to your knowledge base", "Reports the share of chats the bot answers"], "Approving new answers and policy changes"],
  ["payroll-agent", "Payroll Agent", "People", "Prepares the monthly payroll: hours, deductions, payslips and the bank upload file.", ["Collects hours, leave and deductions", "Calculates pay and lists every change from last month", "Prepares payslips and the bank upload file", "Reconciles the payroll total to the bank file", "Files the payroll records"], "Approving and releasing salary payments"],
  ["admin-agent", "Administration Agent", "Operations", "Runs company administration: the admin mailbox, company documents, quotes and time reports.", ["Answers requests for licences, certificates and letters", "Routes invoices and payment mail to accounts", "Reviews quotations against past prices", "Prepares monthly time distribution reports", "Keeps company records current"], "Signing, paying and choosing vendors"],
  ["supplier-agent", "Supplier Agent", "Operations", "Onboards suppliers, keeps their integrations and balances healthy and chases supplier issues.", ["Onboards suppliers with contacts, contract and payment details", "Checks supplier integrations and security settings", "Watches prepaid balances and requests top ups", "Chases supplier issues until resolved", "Reports supplier performance"], "Paying suppliers and contract terms"],
  ["digital-transformation-agent", "Digital Transformation Agent", "Technology", "Maps your processes, sets up the tools and AI that run them, and reports usage.", ["Maps each process and where its data lives", "Sets up tools, connectors and AI jobs", "Logs every session and decision", "Prepares the monthly usage statement", "Plans the next processes to move to AI"], "Scope, price and sign off"],
  ["it-operations-agent", "IT Operations Agent", "Technology", "Runs your tools: requests, access, licences, renewals and a monthly check of what each one costs.", ["Checks whether you already have a tool before a new one is bought", "Sets up access and keeps one register of tools, users and costs", "Compares actual spend with expected spend every month", "Finds unused seats and licences held by leavers", "Checks seats and price before each renewal"], "Buying, upgrading, cancelling and renewing tools"],
  ["executive-assistant-agent", "Executive Assistant Agent", "Coordination", "Turns your meeting notes into tasks, drafts the email to each owner and follows up until each task is done.", ["Reads meeting notes and voice notes and lists every task given", "Drafts one email per person from your mailbox, for you to edit and send", "Marks any task with no due date so you can add one", "Checks for the answer first, then follows up with a one word question", "Learns from every change you make to its drafts"], "Sending task emails and setting due dates"],
];

const TITLES = {"executive-assistant-agent": "AI Executive Assistant for Meeting Notes and Tasks", "it-operations-agent": "AI IT Operations Agent for Tools and Licences", "accounts-agent": "AI Accounts Agent for Bookkeeping and Month End", "tax-agent": "AI Tax Agent for Tax Planning and Compliance", "chargeback-agent": "AI Chargeback Agent for Dispute Replies", "risk-agent": "AI Fraud and KYC Review Agent", "order-agent": "AI Order Management Agent for Online Stores", "customer-service-agent": "AI Customer Service Agent for Tickets and Chat", "email-agent": "AI Email Agent for Shared Mailboxes", "hr-agent": "AI HR Agent for HR Mailbox and Letters", "seo-agent": "AI SEO Agent for Site Audits and Fixes", "merchandising-agent": "AI Merchandising Agent for Product Listings", "affiliate-agent": "AI Affiliate Agent for Partner Programmes", "engineering-agent": "AI Engineering Agent for Releases and Code", "assistant-agent": "AI Executive Assistant Agent", "real-estate-agent": "AI Real Estate Agent for Rent and Tenancies", "business-development-agent": "AI Business Development Agent for Leads and CRM", "legal-agent": "AI Legal Agent for Contract Drafting and Review", "compliance-agent": "AI Compliance Agent for Filings and Renewals", "security-agent": "AI Security Agent for Incidents and Access Control", "qa-agent": "AI Quality Assurance Agent for Back Office Work", "paid-media-agent": "AI Paid Media Agent for Ad Spend and Profit", "email-marketing-agent": "AI Email Marketing Agent for Campaigns and Lists", "content-agent": "AI Content Agent for Blogs and SEO Pages", "knowledge-base-agent": "AI Knowledge Base Agent for Chat Bots", "payroll-agent": "AI Payroll Agent for Monthly Payroll", "admin-agent": "AI Administration Agent for Company Admin", "supplier-agent": "AI Supplier Management Agent", "digital-transformation-agent": "AI Digital Transformation Agent"};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ld = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`;
const crumbs = (items) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITE + u })) });

function page({ path, title, desc, schema, crumb, body }) {
  const url = SITE + path;
  const crumbHtml = crumb.map(([n, u], i) => i === crumb.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>\n        <li class="sep" aria-hidden="true">/</li>`).join("\n        ");
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#FFFFFF">
<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Back Office Factory">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="en_GB">
<meta property="og:image" content="${SITE}/assets/og/social-card.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/assets/og/social-card.png">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${ld({ "@context": "https://schema.org", "@graph": [...schema, crumbs(crumb)] })}

${HEAD_TAIL}</head>
<body>

<a class="skip" href="#main">Skip to content</a>

${NAV}<main id="main">

  <div class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <ol>
        ${crumbHtml}
      </ol>
    </nav>
${body}
</main>

${FOOT}`;
}

const out = (p, html) => { const f = join(ROOT, p, "index.html"); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); };
const org = { "@type": "Organization", "@id": SITE + "/#organization", name: "Back Office Factory", url: SITE + "/" };
const cta = `<div class="cta-row">
        <a href="/ai-agents/setup/" class="btn btn-primary">Set up BOF agents <span aria-hidden="true">&rarr;</span></a>
        <a href="/?src=ai-agents#estimate" class="btn btn-ghost">Talk to us</a>
      </div>`;

// Catalogue
const DEPTS = ["Finance", "Sales and business development", "Marketing", "Customer service", "Operations", "People", "Legal and compliance", "Risk and security", "Technology", "Coordination"];
const cards = DEPTS.map((d) => `      <div class="dir-group">
        <p class="dir-label">${esc(d)}</p>
        <ul class="dir-grid">
${AGENTS.filter((a) => a[2] === d).map(([s, n, , sum]) => `          <li><a class="dir-card" href="/ai-agents/${s}/"><b>${esc(n)}</b><span class="d">${esc(sum)}</span></a></li>`).join("\n")}
        </ul>
      </div>`).join("\n");
out("ai-agents", page({
  path: "/ai-agents/", title: "AI Agents for Back Office Work | Back Office Factory",
  desc: `${AGENTS.length} ready-built AI agents for finance, sales, marketing, operations, HR, legal and more. Connect them to Claude, ChatGPT or Grok with one connector.`,
  crumb: [["Home", "/"], ["AI agents", "/ai-agents/"]],
  schema: [org, { "@type": "ItemList", name: "Back Office Factory AI agents", itemListElement: AGENTS.map(([s, n], i) => ({ "@type": "ListItem", position: i + 1, name: n, url: `${SITE}/ai-agents/${s}/` })) }],
  body: `
    <header class="hero">
      <span class="pill">AI agents</span>
      <h1>Ready-built AI agents for your back office.</h1>
      <p class="sub">Each agent does one job function from written, tested steps. Your own AI assistant runs it through one connector, so you see only your company&rsquo;s work and never copy or maintain an agent.</p>
      ${cta}
      <dl class="meta">
        <div><dt>${AGENTS.length} agents</dt><dd>one connector for all of them</dd></div>
        <div><dt>Claude, ChatGPT, Grok</dt><dd>use the assistant you already have</dd></div>
        <div><dt>People decide</dt><dd>agents never pay, sign or file for you</dd></div>
      </dl>
    </header>
  </div>

  <section aria-labelledby="list-h">
    <div class="wrap">
      <p class="eyebrow">The agents</p>
      <h2 class="sec-h" id="list-h" style="max-width:24ch">Pick the work. The agent already knows the steps.</h2>
${cards}
    </div>
  </section>

  <section aria-labelledby="how-h">
    <div class="wrap">
      <p class="eyebrow">How it works</p>
      <h2 class="sec-h" id="how-h" style="max-width:20ch">One connector, every agent.</h2>
      <div class="steps">
        <div class="step"><h3>We set up your company</h3><p>We add your company and email domain, and agree which agents you start with.</p></div>
        <div class="step"><h3>Add the connector</h3><p>Add <b>${CONNECTOR}</b> to Claude, ChatGPT or Grok and sign in with your company email.</p></div>
        <div class="step"><h3>Ask for the work</h3><p>Your assistant picks the right agent and follows its steps with your own tools.</p></div>
        <div class="step"><h3>Decide, don&rsquo;t do</h3><p>Anything that moves money, signs or files waits for your yes.</p></div>
      </div>
      <p class="deck" style="margin-top:24px"><a href="/ai-agents/setup/">Full setup guide for Claude, ChatGPT and Grok &rarr;</a></p>
    </div>
  </section>
`}));

// One page per agent
for (const [s, n, cat, sum, does, keep] of AGENTS) {
  const others = AGENTS.filter((a) => a[0] !== s && a[2] === cat).concat(AGENTS.filter((a) => a[0] !== s && a[2] !== cat)).slice(0, 3);
  out(`ai-agents/${s}`, page({
    path: `/ai-agents/${s}/`, title: `${TITLES[s]} | BOF`,
    desc: (sum + " Works in Claude, ChatGPT or Grok.").length <= 160 ? sum + " Works in Claude, ChatGPT or Grok." : sum, crumb: [["Home", "/"], ["AI agents", "/ai-agents/"], [n, `/ai-agents/${s}/`]],
    schema: [org, { "@type": "Service", "@id": `${SITE}/ai-agents/${s}/#service`, name: n, serviceType: `AI agent, ${cat}`, description: sum, provider: { "@id": SITE + "/#organization" }, url: `${SITE}/ai-agents/${s}/` }],
    body: `
    <header class="hero">
      <span class="pill"><a href="/ai-agents/#list-h">${esc(cat)}</a></span>
      <h1>${esc(TITLES[s])}</h1>
      <p class="sub">${esc(sum)}</p>
      ${cta}
    </header>
  </div>

  <section aria-labelledby="does-h">
    <div class="wrap">
      <p class="eyebrow">What it does</p>
      <h2 class="sec-h" id="does-h" style="max-width:24ch">The work the ${esc(n)} runs for you.</h2>
      <ul class="svc">
${does.map((d) => `        <li><span class="mk" aria-hidden="true">&check;</span><span><b>${esc(d)}</b></span></li>`).join("\n")}
      </ul>
    </div>
  </section>

  <section aria-labelledby="keep-h">
    <div class="wrap">
      <p class="eyebrow">What stays with you</p>
      <h2 class="sec-h" id="keep-h" style="max-width:24ch">You decide. The agent prepares.</h2>
      <p class="deck">${esc(keep)} wait for your yes. The agent reads your own tools with your sign-in, logs every run, and works only on your company&rsquo;s data.</p>
    </div>
  </section>

  <section aria-labelledby="setup-h">
    <div class="wrap">
      <p class="eyebrow">Use it</p>
      <h2 class="sec-h" id="setup-h" style="max-width:24ch">Add one connector to Claude, ChatGPT or Grok.</h2>
      <p class="deck">Connector name <b>${CONNECTOR}</b>, address <code>${MCP}</code>. Then ask: <i>What can Back Office Factory do?</i> <a href="/ai-agents/setup/">Setup guide &rarr;</a></p>
    </div>
  </section>

  <section aria-labelledby="rel-h">
    <div class="wrap">
      <p class="eyebrow">Related</p>
      <h2 class="sec-h" id="rel-h" style="max-width:22ch">Other BOF agents.</h2>
      <ul class="rel">
${others.map(([os, on, , osum]) => `        <li><a href="/ai-agents/${os}/"><b>${esc(on)}</b><span>${esc(osum)}</span></a></li>`).join("\n")}
      </ul>
    </div>
  </section>
`}));
}

// Setup guide
const prefs = "Before any work, use BOF - Back Office Factory to pick the agent for the task.";
const steps = [
  ["Claude", ["In Claude, open Settings, then Connectors, then Add custom connector.", `Name: <b>${CONNECTOR}</b>. URL: <code>${MCP}</code>`, "Sign in with your company email and the code you receive.", `In Settings, add this line to your personal preferences: <i>${prefs}</i>`]],
  ["ChatGPT", ["In ChatGPT on the web, open Settings, then Apps and Connectors, then Advanced, and turn on Developer mode. On a Business or Enterprise plan your workspace admin turns it on first.", `Create a connector. Name: <b>${CONNECTOR}</b>. URL: <code>${MCP}</code>. Authentication: OAuth.`, "Sign in with your company email and the code you receive.", `In Settings, Personalisation, add this line to your custom instructions: <i>${prefs}</i>`]],
  ["Grok", ["Go to grok.com/connectors. On Grok Business your team admin adds it once for the team.", `Click New Connector, then Custom. Name: <b>${CONNECTOR}</b>. URL: <code>${MCP}</code>`, "Sign in with your company email and the code you receive.", `Add this line to your custom instructions: <i>${prefs}</i>`]],
];
out("ai-agents/setup", page({
  path: "/ai-agents/setup/", title: "Set Up BOF AI Agents in Claude, ChatGPT or Grok",
  desc: `Connect every Back Office Factory AI agent to Claude, ChatGPT or Grok with one connector: ${MCP}. Steps for each assistant.`,
  crumb: [["Home", "/"], ["AI agents", "/ai-agents/"], ["Setup", "/ai-agents/setup/"]],
  schema: [org, { "@type": "HowTo", name: "Set up Back Office Factory AI agents", step: steps.map(([a, st]) => ({ "@type": "HowToSection", name: a, itemListElement: st.map((t) => ({ "@type": "HowToStep", text: t.replace(/<[^>]+>/g, "") })) })) }],
  body: `
    <header class="hero">
      <span class="pill">Setup</span>
      <h1>Set up BOF AI agents in Claude, ChatGPT or Grok.</h1>
      <p class="sub">One connector gives your assistant every agent. Setup takes about five minutes per person.</p>
      <dl class="meta">
        <div><dt>Connector name</dt><dd>${CONNECTOR}</dd></div>
        <div><dt>Connector URL</dt><dd><code>${MCP}</code></dd></div>
        <div><dt>Sign in</dt><dd>your company email and a one-time code</dd></div>
      </dl>
    </header>
  </div>

  <section aria-labelledby="before-h">
    <div class="wrap">
      <p class="eyebrow">Before you start</p>
      <h2 class="sec-h" id="before-h" style="max-width:24ch">Two things first.</h2>
      <ul class="svc">
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>A paid assistant account per person</b><span class="d">Claude Pro or higher, a ChatGPT plan with developer mode, or a paid Grok plan, created with the company email.</span></span></li>
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>Your company set up by us</b><span class="d">We add your company and email domain. <a href="/?src=ai-agents-setup#estimate">Get started</a> if we have not yet.</span></span></li>
      </ul>
    </div>
  </section>
${steps.map(([a, st]) => `
  <section aria-labelledby="${a.toLowerCase()}-h">
    <div class="wrap">
      <p class="eyebrow">${a}</p>
      <h2 class="sec-h" id="${a.toLowerCase()}-h" style="max-width:24ch">Connect ${a}.</h2>
      <div class="steps">
${st.map((t, i) => `        <div class="step"><h3>Step ${i + 1}</h3><p>${t}</p></div>`).join("\n")}
      </div>
    </div>
  </section>`).join("\n")}

  <section aria-labelledby="use-h">
    <div class="wrap">
      <p class="eyebrow">Everyday use</p>
      <h2 class="sec-h" id="use-h" style="max-width:24ch">What to say to your assistant.</h2>
      <ul class="svc">
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>What can Back Office Factory do?</b><span class="d">Lists every agent and whether it is ready for you.</span></span></li>
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>Add a Back Office Factory task</b><span class="d">Queues work for your scheduled AI workers.</span></span></li>
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>Show my Back Office Factory decisions</b><span class="d">Shows what needs your decision, one at a time.</span></span></li>
        <li><span class="mk" aria-hidden="true">&check;</span><span><b>AI workers</b><span class="d">Connect a second account the same way and give it one scheduled task: <i>Every day at 09:00, take the next Back Office Factory task and do it, until none are left.</i></span></span></li>
      </ul>
      <p class="deck" style="margin-top:24px"><a href="/ai-agents/">See all ${AGENTS.length} agents &rarr;</a></p>
    </div>
  </section>
`}));
console.log(`Built /ai-agents/, ${AGENTS.length} agent pages and /ai-agents/setup/`);
