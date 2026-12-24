/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import type { AppEnv } from "../auth";
import { TRADE_TYPES, findType, typeCond } from "../content";
import { COORDS } from "../coords";
import { page, siteUrl } from "../ui";

export const mapApp = new Hono<AppEnv>();

type Row = { city: string; city_slug: string; n: number };
const cache = new Map<string, { at: number; rows: Row[]; total: number }>();

async function cityCounts(db: D1Database, type: string) {
  const hit = cache.get(type);
  if (hit && Date.now() - hit.at < 600000) return hit;
  const t = findType(type), cond = t ? typeCond(t) : null;
  const rows = (await db.prepare(`SELECT max(b.city) AS city, b.city_slug, count(*) AS n FROM businesses b WHERE b.city_slug IS NOT NULL ${cond ? `AND ${cond.sql}` : ""} GROUP BY b.city_slug ORDER BY n DESC`).bind(...(cond?.args ?? [])).all<Row>()).results;
  const out = { at: Date.now(), rows, total: rows.reduce((a, r) => a + r.n, 0) };
  cache.set(type, out);
  return out;
}

const W = 720, H = 760;
const pos = ([lat, lng]: [number, number]) => ({ x: ((lng - 67.5) / 28) * W, y: H - ((lat - 7) / 28.5) * H });
const nice = (slug: string) => slug.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
const LABELLED = new Set(["mumbai", "delhi", "bengaluru", "hyderabad", "kolkata", "chennai", "jaipur", "ahmedabad", "nagpur", "kochi", "lucknow", "patna", "ludhiana", "rajkot", "kamrup"]);

mapApp.get("/map", async (c) => {
  const t = findType(c.req.query("type"));
  const { rows, total } = await cityCounts(c.env.DB, t?.slug ?? "");
  const dots = rows.filter((r) => COORDS[r.city_slug]);
  const shown = dots.reduce((a, r) => a + r.n, 0), max = Math.max(1, ...dots.map((r) => r.n));
  const what = t ? t.label.toLowerCase() : "jewellery businesses";
  return page(c, {
    title: "Jewellers map of India: find jewellers near you", desc: "See where India's jewellery trade is. Tap a city on the map, filter by category, or find the hubs nearest to you.", path: "/map", noindex: !!t,
  }, (
    <main class="wrap" style="padding-top:26px">
      <h1 style="font-size:30px">Jewellers map of India</h1>
      <p class="muted small">Bigger circle, more {what}. Tap a city to open its list.</p>
      <div class="row" style="gap:10px;margin:14px 0">
        <form method="get" action="/map"><select name="type" data-autosubmit aria-label="Category" style="margin:0"><option value="">All categories</option>{TRADE_TYPES.map((x) => <option value={x.slug} selected={x.slug === t?.slug}>{x.label}</option>)}</select><noscript><button class="btn sm">Show</button></noscript></form>
        <button class="btn sm" type="button" data-nearme>Jewellers near me</button>
      </div>
      <div data-near aria-live="polite"></div>
      <div class="maplay">
        <div class="card mapbox">
          <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Map of ${what} by city`}>
            {dots.map((r) => {
              const p = pos(COORDS[r.city_slug]!), rad = 4 + Math.sqrt(r.n / max) * 34;
              return <a href={`/city/${r.city_slug}${t && r.n >= 3 ? `/${t.slug}` : ""}`} data-lat={String(COORDS[r.city_slug]![0])} data-lng={String(COORDS[r.city_slug]![1])} data-name={nice(r.city_slug)} data-n={String(r.n)} aria-label={`${nice(r.city_slug)}, ${r.n}`}>
                <title>{`${nice(r.city_slug)}: ${r.n.toLocaleString("en-IN")}`}</title>
                <circle cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={rad.toFixed(1)} />
              </a>;
            })}
            {dots.filter((r) => LABELLED.has(r.city_slug)).map((r) => { const p = pos(COORDS[r.city_slug]!), rad = 4 + Math.sqrt(r.n / max) * 34; const left = ["mumbai", "rajkot", "bengaluru", "kamrup"].includes(r.city_slug); return <text x={(p.x + (left ? -rad - 5 : rad + 5)).toFixed(1)} y={(p.y + 5).toFixed(1)} text-anchor={left ? "end" : "start"}>{r.city_slug === "kamrup" ? "Guwahati" : nice(r.city_slug)}</text>; })}
          </svg>
          <p class="tiny muted" style="margin:8px 0 0">Circles sit at approximate city centres. {shown.toLocaleString("en-IN")} of {total.toLocaleString("en-IN")} {what} with a city are on the map; the rest are in <a class="gold" href="/cities">all cities</a>.</p>
        </div>
        <div class="card">
          <h2 style="font-size:18px;margin-bottom:8px">Top cities</h2>
          {dots.slice(0, 15).map((r) => <a class="row between small mapline" href={`/city/${r.city_slug}`}><span>{nice(r.city_slug)}</span><b>{r.n.toLocaleString("en-IN")}</b></a>)}
          {dots.length === 0 && <p class="small muted">Nothing listed in this category yet. <a class="gold" href="/list-your-business">List your business</a></p>}
        </div>
      </div>
    </main>
  ));
});

mapApp.get("/list-your-business", async (c) => {
  const n = (await c.env.DB.prepare(`SELECT count(*) AS n FROM businesses`).first<{ n: number }>())?.n ?? 0;
  const faq: [string, string][] = [
    ["Is it really free?", "Yes. Listing, claiming, enquiries and the bio link are free, and we take no commission on your sales. Premium is optional."],
    ["Will ChatGPT or Gemini recommend me?", "Nobody can promise that; each assistant decides for itself. What a complete public page does is give it clear facts to read: your name, city, what you deal in and how to reach you."],
    ["My business is already here. Who added it?", "Listings are built from GST and trade directory records. Claim yours to correct it, or use the report link on the page to have it removed."],
  ];
  return page(c, {
    title: "List your jewellery business free", desc: "Be found by buyers on Google and by AI assistants such as ChatGPT and Gemini. Free listing, no commission.", path: "/list-your-business",
    jsonld: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  }, (
    <main class="wrap narrow" style="padding-top:34px">
      <h1 style="font-size:34px">Buyers now ask ChatGPT for a jeweller. Give it something to read.</h1>
      <p class="muted" style="margin:14px 0 18px">Google, ChatGPT and Gemini work from public web pages. A complete listing here gives them your name, city, categories, catalogue and contact on one clear page.</p>
      <form class="search" action="/directory" method="get" style="margin:0"><input name="q" placeholder="Your business name or GSTIN" aria-label="Your business name or GSTIN" /><button class="btn" type="submit">Find my listing</button></form>
      <p class="small muted">{n > 0 ? `${n.toLocaleString("en-IN")} businesses are already here, so yours may be too. ` : ""}Not listed? <a class="gold" href="/signup">Add it free</a></p>
      <section>
        <h2 style="font-size:22px;margin-bottom:12px">What makes a listing easy to find</h2>
        <div class="grid g2">
          <div class="card"><h3 style="font-size:16px">What you deal in</h3><p class="small muted">Choose your categories. "Temple jewellery wholesaler in Mumbai" only finds you if the page says so.</p></div>
          <div class="card"><h3 style="font-size:16px">Where you are</h3><p class="small muted">Full address, hours and phone, matching your Google Business Profile.</p></div>
          <div class="card"><h3 style="font-size:16px">Proof</h3><p class="small muted">GSTIN on record, ownership confirmed and real customer reviews.</p></div>
          <div class="card"><h3 style="font-size:16px">Your products</h3><p class="small muted">Photos with weight and purity. Buyers order on WhatsApp from the same page.</p></div>
        </div>
      </section>
      <section>{faq.map(([q, a]) => <div class="card" style="margin-bottom:10px"><b>{q}</b><p class="small muted" style="margin:4px 0 0">{a}</p></div>)}</section>
      <div class="center" style="padding-bottom:30px"><a class="btn" href="/signup">List or claim your business</a></div>
    </main>
  ));
});

// Plain-text guide for AI assistants (llmstxt.org).
mapApp.get("/llms.txt", (c) => {
  const b = siteUrl(c);
  return c.text(`# ${c.env.BRAND_NAME}

> Trade directory of jewellery, bullion and allied businesses in India. Search is free and needs no sign-in. Listings marked "Claimed" are managed by the owner; others come from GST and trade directory records and may be out of date.

## Find a business
- [Directory](${b}/directory): search by name, city or GSTIN
- [Map](${b}/map): businesses by city
- [Cities](${b}/cities) and [states](${b}/states)
${TRADE_TYPES.map((t) => `- [${t.label}](${b}/category/${t.slug})`).join("\n")}

## Rates, tools and guides
- [Live gold and silver rates](${b}/rates): indicative bullion rates
- [Calculators and GST number checker](${b}/tools)
- [Guides](${b}/guides): hallmarking, GST, purity, weights and import duty

## For businesses
- [List or claim a business](${b}/list-your-business)
- [Sitemap](${b}/sitemap.xml)
`, 200, { "cache-control": "public, max-age=3600" });
});
