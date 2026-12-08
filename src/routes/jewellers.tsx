/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { raw } from "hono/html";
import type { AppEnv } from "../auth";
import { page, siteUrl } from "../ui";

// /for-jewellers: a trade guide on following up exhibition enquiries. It introduces Everintro for Jewellers;
// demos, pricing and signup live on Everintro, so this page has no form and no price list.
export const jewellers = new Hono<AppEnv>();
const EVERINTRO = "https://everintro.com/jewellers";

// Fictional example: eight shortlisted designs, three selected for a quote, one salesperson responsible.
const DESIGNS: [string, string, string, boolean][] = [
  ["TN-1042", "Temple necklace", "42.5 g", true], ["TN-1057", "Temple haram", "68.2 g", false], ["BG-2210", "Kada bangle pair", "31.0 g", true], ["BG-2234", "Lightweight bangles", "18.4 g", false],
  ["ER-3105", "Jhumka earrings", "12.6 g", true], ["ER-3122", "Chandbali earrings", "14.1 g", false], ["PD-4018", "Lakshmi pendant", "9.8 g", false], ["RG-5120", "Gents ring", "7.2 g", false],
];
const STEPS: [string, string][] = [
  ["Exchange details", "The salesperson exchanges details with the buyer using a digital card or the booth QR."],
  ["Shortlist the exact designs", "They shortlist the exact designs the buyer selected, by design code, while the buyer is still at the counter."],
  ["Share on WhatsApp", "They share the shortlist on WhatsApp, and the buyer requests a quote or samples on selected pieces."],
  ["Manager sees the follow-up", "The sales manager sees the assigned salesperson, the next follow-up date, and the order outcome when it is recorded."],
];
const CHECK: [string, string[]][] = [
  ["Before the show", ["Prepare design codes and photos for the pieces you are taking.", "Assign salesperson responsibilities: who attends which buyers or collections.", "Agree on what information to capture from every buyer."]],
  ["At the booth", ["Record the exact designs the buyer selected, not just “liked temple range”.", "Confirm the next action before the buyer leaves: quote, samples or a call, and by when."]],
  ["After the show", ["Review pending quotes and sample requests.", "Chase overdue follow-ups, salesperson by salesperson.", "Record orders against the enquiries they came from."]],
];
const PARTS: [string, string][] = [
  ["Sales cards", "A digital card for each salesperson to exchange details with a buyer."],
  ["Booth QR codes", "A QR at the booth so a buyer can connect without typing a number."],
  ["Catalogue links", "Links to your catalogue that the team can share."],
  ["Buyer shortlists", "The exact designs a buyer picked, kept against that buyer."],
  ["Follow-ups", "The salesperson responsible and the next follow-up date."],
  ["Manager reporting", "A view for the owner or sales manager of what is pending and what was recorded as an order."],
];

const CSS = `
.fj-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:36px;align-items:center;text-align:left;padding:54px 0 40px}
.fj-hero h1{font-size:clamp(32px,4.6vw,52px);line-height:1.08;margin:12px 0 0}
.fj-hero .lead{color:#d5dcec;font-size:17px;line-height:1.6;margin:16px 0 0;max-width:560px}
.fj-hero .eyebrow{color:#f1cd6b}
.fj-cta{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.fj-hero .btn.ghost{color:#fff;border-color:rgba(255,255,255,.5);background:transparent}
.fj-quote{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);border-left:4px solid #e6b84a;border-radius:16px;padding:22px 24px;color:#fff;font-size:20px;line-height:1.5;font-style:italic}
.fj-quote small{display:block;font-style:normal;font-size:13px;color:#b9c4dc;margin-top:10px}
.fj-ex{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start;margin-top:16px}
.fj-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;list-style:none;padding:0;margin:10px 0 0}
.fj-grid li{border:1px solid var(--border);border-radius:12px;padding:10px;background:#fff;font-size:13px;position:relative}
.fj-grid li.sel{border-color:var(--gold-bg);background:#fffaf0}
.fj-ph{height:54px;border-radius:8px;background:linear-gradient(135deg,#f3ead2,#e9dcb6);display:grid;place-items:center;font-size:22px;margin-bottom:8px}
.fj-grid b{display:block}.fj-grid span{color:var(--muted)}
.fj-flag{display:inline-block;margin-top:6px;font-size:11px;font-weight:700;color:#7a5200;background:#f8e3ad;border-radius:999px;padding:2px 8px}
.fj-lead{margin:10px 0 0;border:1px solid var(--border);border-radius:14px;overflow:hidden}
.fj-lead div{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;font-size:14px;border-top:1px solid var(--border)}
.fj-lead div:first-child{border-top:0}.fj-lead dt{color:var(--muted)}.fj-lead dd{margin:0;font-weight:600;text-align:right}
.fj-steps{counter-reset:s;list-style:none;padding:0;margin:14px 0 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.fj-steps li{counter-increment:s;background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px;font-size:14px}
.fj-steps li::before{content:counter(s);display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--gold-bg);color:#3b2a00;font-weight:700;font-size:13px;margin-bottom:8px}
.fj-steps b{display:block;margin-bottom:4px}
.fj-check ul{margin:8px 0 0;padding-left:18px;font-size:14.5px;line-height:1.7}
.fj-tag{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
.fj-fine{font-size:12px;color:#5b6478}
.fj-sticky{display:none}
@media(max-width:860px){.fj-hero{grid-template-columns:minmax(0,1fr);padding:34px 0 26px}.fj-ex{grid-template-columns:minmax(0,1fr)}.fj-steps{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.fj-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.fj-steps{grid-template-columns:minmax(0,1fr)}.fj-quote{font-size:17px}.fj-sticky{display:block;position:fixed;left:0;right:0;bottom:0;padding:10px 14px;background:#fff;border-top:1px solid var(--border);z-index:30}.fj-sticky .btn{display:block;text-align:center}.fj{padding-bottom:70px}}
@media(prefers-reduced-motion:reduce){.fj *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
`;

jewellers.get("/for-jewellers", (c) => {
  const url = `${siteUrl(c)}/for-jewellers`;
  const picked = DESIGNS.filter((d) => d[3]).length;
  return page(c, {
    title: "Exhibition follow-up for jewellers: what happens after a buyer leaves your booth",
    desc: "A guide for jewellery manufacturers, wholesalers and exhibition teams: capture the exact designs a buyer picked, share a shortlist on WhatsApp, and give your sales team a clear next step.",
    path: "/for-jewellers",
    jsonld: { "@context": "https://schema.org", "@type": "Article", headline: "What happens after a buyer leaves your booth?", description: "How jewellery businesses can follow up on exhibition enquiries: shortlist the exact designs, share them on WhatsApp, and track the next step.", author: { "@type": "Organization", name: c.env.BRAND_NAME }, publisher: { "@type": "Organization", name: c.env.BRAND_NAME }, mainEntityOfPage: url },
  }, (
    <main class="fj">
      <style>{raw(CSS)}</style>
      <section class="hero wrap" style="padding:0"><div class="fj-hero">
        <div>
          <div class="eyebrow">A guide for jewellery manufacturers, wholesalers, and exhibition teams.</div>
          <h1>What happens after a buyer leaves your booth?</h1>
          <p class="lead">Capture the exact designs they picked, send them a shortlist on WhatsApp, and give your sales team a clear next step.</p>
          <div class="fj-cta"><a class="btn" href={EVERINTRO} rel="noopener">Explore Everintro for Jewellers</a><a class="btn ghost" href="#workflow">See the Booth Workflow</a></div>
        </div>
        <blockquote class="fj-quote">“The buyer picked eight pieces. Do we know which pieces they wanted, who followed up, and what became an order?”<small>The question every owner asks a week after the show.</small></blockquote>
      </div></section>

      <section class="wrap" id="workflow" style="scroll-margin-top:80px">
        <div class="eyebrow">The booth workflow</div>
        <h2 style="font-size:28px;margin-top:6px">One buyer, from counter to follow-up</h2>
        <p class="muted">Take a busy day at a show such as IIJS. A retailer from Coimbatore spends twenty minutes at your counter and picks eight pieces. Here is what a clean follow-up looks like.</p>
        <ol class="fj-steps">{STEPS.map(([h, p]) => <li><b>{h}</b>{p}</li>)}</ol>

        <div class="fj-ex">
          <div class="card">
            <div class="row between"><span class="fj-tag">Example shortlist</span><span class="fj-fine">Illustration with fictional data</span></div>
            <b style="display:block;margin-top:8px">Meenakshi Jewellers, Coimbatore</b>
            <div class="small muted">{DESIGNS.length} designs shortlisted · {picked} selected for a quote</div>
            <ul class="fj-grid">{DESIGNS.map(([code, name, wt, sel]) => <li class={sel ? "sel" : undefined}><div class="fj-ph" aria-hidden="true">💎</div><b>{code}</b><span>{name} · {wt}</span>{sel && <div><span class="fj-flag">Quote requested</span></div>}</li>)}</ul>
          </div>
          <div class="card">
            <span class="fj-tag">What the sales manager sees</span>
            <dl class="fj-lead">
              <div><dt>Buyer</dt><dd>Meenakshi Jewellers</dd></div>
              <div><dt>Shortlisted</dt><dd>{DESIGNS.length} designs</dd></div>
              <div><dt>Quote requested on</dt><dd>{DESIGNS.filter((d) => d[3]).map((d) => d[0]).join(", ")}</dd></div>
              <div><dt>Salesperson</dt><dd>Kavya</dd></div>
              <div><dt>Next follow-up</dt><dd>2 days after the show</dd></div>
              <div><dt>Order outcome</dt><dd>Not recorded yet</dd></div>
            </dl>
            <p class="fj-fine" style="margin-top:10px">Names, codes and weights are made up for this example. The working product demo is on Everintro.</p>
          </div>
        </div>
      </section>

      <section class="wrap fj-check">
        <div class="eyebrow">Exhibition checklist</div>
        <h2 style="font-size:28px;margin-top:6px">A checklist you can use at your next show</h2>
        <p class="muted">You can run this with a notebook and a shared sheet. What matters is that every buyer leaves with a next step and one person owns it.</p>
        <div class="grid g3" style="margin-top:12px">{CHECK.map(([h, items]) => <div class="card"><b>{h}</b><ul>{items.map((i) => <li>{i}</li>)}</ul></div>)}</div>
      </section>

      <section class="wrap">
        <div class="eyebrow">The tool</div>
        <h2 style="font-size:28px;margin-top:6px">What Everintro brings together</h2>
        <p class="muted">Everintro for Jewellers puts the pieces of this workflow in one place. Salespeople share shortlist links through the WhatsApp they already use.</p>
        <div class="grid g3" style="margin-top:12px">{PARTS.map(([h, p]) => <div class="card"><b>{h}</b><p class="small muted" style="margin:6px 0 0">{p}</p></div>)}</div>
        <p class="small muted" style="margin-top:12px">Jewellery Sahi Hai publishes this guide. Everintro is the product: demos, the current offer and signup are on its website. <a class="gold" href={EVERINTRO} rel="noopener">See Everintro for Jewellers →</a></p>
      </section>

      <section class="wrap"><div class="band">
        <h2 style="font-size:26px">Try the workflow with your own catalogue.</h2>
        <p style="margin:14px 0"><a class="btn" href={EVERINTRO} rel="noopener">Book a Demo With Everintro</a></p>
        <p class="small muted">Demos and pricing are handled by Everintro.</p>
      </div></section>
      <div class="fj-sticky"><a class="btn" href={EVERINTRO} rel="noopener">Explore Everintro for Jewellers</a></div>
    </main>
  ));
});
