/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { type AppEnv, sessionMiddleware } from "./auth";
import { type Env, ensureSchema, getMeta, now } from "./db";
import { importBatch } from "./import";
import { importJtBatch, tagAllied } from "./jt-import";
import { importMemberContacts, importMembers, mergeDuplicates } from "./members";
import { snapshotRates } from "./rates";
import { ratesApp } from "./routes/rates";
import { toolsApp } from "./routes/tools";
import { weeklyDigest } from "./digest";
import { checkAlerts, dailyRates } from "./ratemail";
import { sendInvites } from "./invites";
import { refreshNews } from "./news";
import { market } from "./routes/market";
import { info } from "./routes/info";
import { reviews } from "./routes/reviews";
import { guides } from "./routes/guides";
import { lang } from "./routes/lang";
import { growth, isBot, today as statDay } from "./routes/growth";
import { mapApp } from "./routes/map";
import { jewellers } from "./routes/jewellers";
import { ads } from "./routes/ads";
import { contact } from "./routes/contact";
import { account } from "./routes/account";
import { admin } from "./routes/admin";
import { pub } from "./routes/public";
import { page } from "./ui";

const importJtBatchDone = async (env: Env) => Number((await getMeta(env, "jt_chunk")) ?? 0) > 0;

const app = new Hono<AppEnv>();

// One address for the site: send www visitors to the main domain.
app.use("*", async (c, next) => {
  const u = new URL(c.req.url);
  if (u.hostname.startsWith("www.") && (c.req.method === "GET" || c.req.method === "HEAD")) { u.hostname = u.hostname.slice(4); return c.redirect(u.toString(), 301); }
  await next();
});
const guarded = secureHeaders({ xFrameOptions: "DENY", referrerPolicy: "strict-origin-when-cross-origin" });
const embeddable = secureHeaders({ xFrameOptions: false, referrerPolicy: "strict-origin-when-cross-origin" });
app.use("*", (c, next) => (c.req.path.startsWith("/widget/") ? embeddable(c, next) : guarded(c, next)));
app.use("*", async (c, next) => { await ensureSchema(c.env); await next(); });
app.use("*", sessionMiddleware);
// Where visitors come from: page views by people (not robots), by day and source. No personal data is kept.
app.use("*", async (c, next) => {
  await next();
  try {
    if (c.req.method !== "GET" || c.res.status !== 200 || !(c.res.headers.get("content-type") ?? "").includes("text/html")) return;
    const path = c.req.path;
    if (/^\/(admin|dashboard|widget|api|img|go)\b/.test(path) || isBot(c.req.header("user-agent"))) return;
    let host = "";
    try { host = new URL(c.req.header("referer") ?? "").hostname.replace(/^www\./, ""); } catch { /* no referrer */ }
    const own = new URL(c.req.url).hostname.replace(/^www\./, "");
    if (host === own) return; // moving around inside the site is not a new arrival
    const src = !host ? "direct" : /(^|\.)google\./.test(host) ? "google" : /bing\.com|duckduckgo\.com|yahoo\.|yandex\.|brave\.com/.test(host) ? "other search" : /whatsapp|wa\.me|facebook|instagram|t\.co$|twitter|x\.com$|linkedin|youtube|t\.me/.test(host) ? "social" : "other sites";
    c.executionCtx.waitUntil(c.env.DB.prepare(`INSERT INTO stats_src (day, src, views) VALUES (?, ?, 1) ON CONFLICT (day, src) DO UPDATE SET views = views + 1`).bind(statDay(), src).run());
  } catch { /* never break a page for a counter */ }
});

app.route("/", ratesApp);
app.route("/", toolsApp);
app.route("/", market);
app.route("/", info);
app.route("/", reviews);
app.route("/", guides);
app.route("/", lang);
app.route("/", growth);
app.route("/", jewellers);
app.route("/", mapApp);
app.route("/", ads);
app.route("/", contact);
app.route("/", pub);
app.route("/", account);
app.route("/admin", admin);

app.notFound((c) => { c.status(404); return page(c, { title: "Page not found", noindex: true }, <main class="wrap narrow center" style="padding-top:80px"><h1>Page not found</h1><p class="muted">That page doesn't exist.</p><a class="btn" href="/directory">Open the directory</a></main>); });
app.onError((err, c) => { console.error(err); return c.text("Something went wrong. Please try again.", 500); });

export default {
  fetch: app.fetch,
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      await ensureSchema(env);
      try { await importBatch(env, 8); } catch (e) { console.error("import", e); }
      try { await weeklyDigest(env); } catch (e) { console.error("digest", e); }
      try { await refreshNews(env); } catch (e) { console.error("news", e); }
      try { if ((await importJtBatchDone(env))) await tagAllied(env); } catch (e) { console.error("allied", e); }
      try { await snapshotRates(env); } catch (e) { console.error("rates", e); }
      try { await dailyRates(env); } catch (e) { console.error("ratemail", e); }
      try { await checkAlerts(env); } catch (e) { console.error("alerts", e); }
      try { await sendInvites(env); } catch (e) { console.error("invites", e); }
      try { await importJtBatch(env, 4); } catch (e) { console.error("jt import", e); }
      try { await importMembers(env); } catch (e) { console.error("members", e); }
      try { await importMemberContacts(env); } catch (e) { console.error("member contacts", e); }
      try { await mergeDuplicates(env); } catch (e) { console.error("dedupe", e); }
      await env.DB.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(now()).run();
    })());
  },
} satisfies ExportedHandler<Env>;
