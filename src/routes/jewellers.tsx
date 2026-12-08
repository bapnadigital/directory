/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { raw } from "hono/html";
import type { AppEnv } from "../auth";
import { clientIp } from "../auth";
import { allow, now } from "../db";
import { page } from "../ui";
import { qrSvg } from "./growth";
import { BOT_MSG, Turnstile, humanOk } from "../turnstile";

// "Jewellery Sahi Hai for Jewellers": managed WhatsApp exhibition lead capture, delivered by Bapna Digital.
export const jewellers = new Hono<AppEnv>();

const NEEDS = ["Catalogue requests", "Sample requests", "Callbacks", "All three"] as const;

// Fictional sample data for the on-page demo. Nothing here is sent anywhere.
type Flow = { id: string; tab: string; chat: ["in" | "out", string][]; lead: [string, string][] };
const FLOWS: Flow[] = [
  { id: "catalogue", tab: "Request a catalogue",
    chat: [["out", "Hi! Welcome to Aarohi Jewels at Hall 3. What can we help you with?"], ["in", "Request a catalogue"], ["out", "Which collection?"], ["in", "Temple Jewellery"], ["out", "Your business name and city?"], ["in", "Meenakshi Jewellers, Coimbatore"], ["out", "Thank you. Kavya from our team will send the Temple Jewellery catalogue shortly."]],
    lead: [["Enquiry", "Catalogue request"], ["Collection", "Temple Jewellery"], ["Buyer", "Meenakshi Jewellers, Coimbatore"], ["Event", "Sample Jewellery Expo, Mumbai"], ["Assigned to", "Kavya (Sales)"], ["Next action", "Send catalogue PDF"], ["Status", "New"]] },
  { id: "samples", tab: "Ask for samples",
    chat: [["out", "Hi! Welcome to Aarohi Jewels at Hall 3. What can we help you with?"], ["in", "Ask for samples"], ["out", "Which collection are the samples from?"], ["in", "Lightweight Bangles"], ["out", "Your business name and city?"], ["in", "Rajat Ornaments, Indore"], ["out", "Noted. Imran will confirm sample availability and next steps with you."]],
    lead: [["Enquiry", "Sample request"], ["Collection", "Lightweight Bangles"], ["Buyer", "Rajat Ornaments, Indore"], ["Event", "Sample Jewellery Expo, Mumbai"], ["Assigned to", "Imran (Sales)"], ["Next action", "Confirm availability and next steps"], ["Status", "Assigned"]] },
  { id: "callback", tab: "Schedule a callback",
    chat: [["out", "Hi! Welcome to Aarohi Jewels at Hall 3. What can we help you with?"], ["in", "Schedule a callback"], ["out", "When should we call you?"], ["in", "Tomorrow, 11 am to 1 pm"], ["out", "Your business name and city?"], ["in", "Shubhlabh Gold, Nagpur"], ["out", "Done. Kavya will call you tomorrow between 11 am and 1 pm."]],
    lead: [["Enquiry", "Callback"], ["Preferred time", "Tomorrow, 11 am to 1 pm"], ["Buyer", "Shubhlabh Gold, Nagpur"], ["Event", "Sample Jewellery Expo, Mumbai"], ["Assigned to", "Kavya (Sales)"], ["Next action", "Call in the preferred window"], ["Status", "Follow-up due"]] },
];

const Chat = ({ f, short }: { f: Flow; short?: boolean }) => (
  <div class="fj-chat" aria-label="Sample WhatsApp conversation">{(short ? f.chat.slice(0, 4) : f.chat).map(([d, t]) => <p class={d === "in" ? "fj-in" : "fj-out"}><span class="sr">{d === "in" ? "Buyer: " : "Your business: "}</span>{t}</p>)}</div>
);
const Lead = ({ f, short }: { f: Flow; short?: boolean }) => (
  <dl class="fj-lead">{(short ? f.lead.filter(([k]) => ["Enquiry", "Collection", "Assigned to", "Next action"].includes(k)) : f.lead).map(([k, v]) => <div><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);

const CSS = `
.fj .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.fj-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:36px;align-items:center;text-align:left;padding:54px 0 40px}
.fj-hero h1{font-size:clamp(32px,4.6vw,52px);line-height:1.08;margin:12px 0 0}
.fj-hero .lead{color:#d5dcec;font-size:17px;line-height:1.6;margin:16px 0 0;max-width:560px}
.fj-hero .eyebrow{color:#f1cd6b}
.fj-cta{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.fj-hero .btn.ghost{color:#fff;border-color:rgba(255,255,255,.5);background:transparent}
.fj-note{color:#b9c4dc;font-size:13px;margin-top:12px}
.fj-prev{background:#fff;color:var(--text);border-radius:22px;padding:16px;box-shadow:0 24px 60px -24px rgba(0,0,0,.6)}
.fj-prev-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.fj-fine{font-size:12px;color:#5b6478}
.fj-tag{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
.fj-prev-g{display:grid;grid-template-columns:118px minmax(0,1fr);gap:12px}
.fj-qr{border:1px solid var(--border);border-radius:14px;padding:8px;text-align:center}
.fj-qr svg{width:100%;height:auto;display:block;opacity:.85}
.fj-qr small{display:block;font-size:10.5px;color:#5b6478;margin-top:4px;line-height:1.3}
.fj-chat{background:#efe9df;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px}
.fj-chat p{margin:0;max-width:86%;padding:7px 10px;border-radius:12px;font-size:13.5px;line-height:1.4}
.fj-out{background:#fff;align-self:flex-start;border-top-left-radius:4px}
.fj-in{background:#dcf5c9;align-self:flex-end;border-top-right-radius:4px}
.fj-lead{margin:10px 0 0;border:1px solid var(--border);border-radius:14px;overflow:hidden}
.fj-lead div{display:flex;justify-content:space-between;gap:12px;padding:8px 12px;font-size:13.5px;border-top:1px solid var(--border)}
.fj-lead div:first-child{border-top:0}
.fj-lead dt{color:var(--muted)}.fj-lead dd{margin:0;font-weight:600;text-align:right}
.fj-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
.fj-tabs button{font:inherit;font-weight:600;padding:10px 16px;border-radius:999px;border:1px solid var(--border);background:#fff;color:var(--text);cursor:pointer}
.fj-tabs button[aria-selected=true]{background:var(--navy);color:#fff;border-color:var(--navy)}
.fj-panel{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}
.fj-panel[hidden]{display:none}
.fj-steps{counter-reset:s;list-style:none;padding:0;margin:0 0 12px}
.fj-steps li{counter-increment:s;padding:6px 0 6px 34px;position:relative;font-size:14.5px}
.fj-steps li::before{content:counter(s);position:absolute;left:0;top:5px;width:24px;height:24px;border-radius:50%;background:var(--gold-bg);color:#3b2a00;font-weight:700;font-size:13px;display:grid;place-items:center}
.fj-price{max-width:560px;margin:0 auto;text-align:center;border:2px solid var(--gold-bg);background:#fffaf0}
.fj-price .amt{font-size:44px;font-weight:800;color:var(--navy);line-height:1.1}
.fj-form{max-width:640px;margin:0 auto}
.fj-consent{display:flex;gap:10px;align-items:flex-start;font-size:14px;margin:12px 0}
.fj-consent input{width:auto;margin-top:3px}
.fj-msg{padding:10px 12px;border-radius:10px;font-size:14px;margin-bottom:10px}
.fj-msg.ok{background:#e8f6ec;color:#14532d;border:1px solid #b7e1c1}.fj-msg.err{background:#fdecec;color:#7f1d1d;border:1px solid #f3bcbc}
.fj-sticky{display:none}
@media(max-width:860px){.fj-hero{grid-template-columns:minmax(0,1fr);padding:34px 0 26px}.fj-panel{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.fj-prev-g{grid-template-columns:92px minmax(0,1fr)}.fj-tabs button{flex:1 1 100%}.fj-sticky{display:block;position:fixed;left:0;right:0;bottom:0;padding:10px 14px;background:#fff;border-top:1px solid var(--border);z-index:30}.fj-sticky .btn{display:block;text-align:center}.fj{padding-bottom:70px}}
@media(prefers-reduced-motion:reduce){.fj *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
`;

const JS = `(function(){
var tabs=[].slice.call(document.querySelectorAll('.fj-tabs [role=tab]'));
function pick(i,focus){tabs.forEach(function(t,k){var on=k===i;t.setAttribute('aria-selected',on?'true':'false');t.tabIndex=on?0:-1;document.getElementById(t.getAttribute('aria-controls')).hidden=!on;});if(focus)tabs[i].focus();}
tabs.forEach(function(t,i){t.addEventListener('click',function(){pick(i);});t.addEventListener('keydown',function(e){var k=e.key,n=tabs.length;if(k==='ArrowRight'||k==='ArrowDown'){e.preventDefault();pick((i+1)%n,true);}else if(k==='ArrowLeft'||k==='ArrowUp'){e.preventDefault();pick((i+n-1)%n,true);}else if(k==='Home'){e.preventDefault();pick(0,true);}else if(k==='End'){e.preventDefault();pick(n-1,true);}});});
if(tabs.length)pick(0);
var f=document.getElementById('fj-form');if(!f||!window.fetch)return;
f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('button[type=submit]'),m=document.getElementById('fj-status'),label=b.textContent;
b.disabled=true;b.textContent='Sending…';m.className='';m.textContent='';
fetch(f.action,{method:'POST',body:new URLSearchParams(new FormData(f)),headers:{'accept':'application/json'}}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j};});}).then(function(x){
if(x.ok&&x.j&&x.j.ok){f.reset();m.className='fj-msg ok';m.textContent=x.j.message;if(window.turnstile)try{turnstile.reset();}catch(_){}}
else{m.className='fj-msg err';m.textContent=(x.j&&x.j.error)||'We could not send your request. Please try again.';}
}).catch(function(){m.className='fj-msg err';m.textContent='We could not send your request. Check your connection and try again.';}).then(function(){b.disabled=false;b.textContent=label;m.focus();});});
})();`;

const FAQ: [string, string][] = [
  ["Can we use our existing WhatsApp Business number?", "Often, yes. During onboarding we check whether your number is eligible and how it is set up today, and we agree any switch with you before changing anything."],
  ["Can buyers request different catalogues or collections?", "Yes. The enquiry flow lists your collections, so a buyer picks the one they want and your team sees that choice with the request."],
  ["How are enquiries assigned to our sales team?", "Each enquiry is assigned to a salesperson using rules we agree with you before the show, for example by collection or region. Your team sees who owns each buyer and the follow-up status."],
  ["What happens after the exhibition?", "For 30 days after the show you get follow-up reporting: enquiries received, who they were assigned to and the follow-up status your team recorded."],
  ["Are WhatsApp messaging charges included?", "No. WhatsApp messaging charges are separate from the ₹35,000 exhibition fee."],
  ["Can we use this across more than one exhibition?", "Yes. The fee is per exhibition, and the flow is set up for each show. If you want support through the year, ask about the Managed WhatsApp Sales Desk."],
];

jewellers.get("/for-jewellers", (c) => {
  const ok = c.req.query("ok"), err = c.req.query("err");
  const demoQr = qrSvg("Sample only. This demo QR is not a real contact.", 200);
  return page(c, {
    title: "Exhibition WhatsApp Follow-Up for Jewellers",
    desc: "Capture catalogue requests, sample enquiries, and callbacks from your jewellery exhibition booth. Get a booth QR, WhatsApp workflow, and managed follow-up setup.",
    path: "/for-jewellers",
    jsonld: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  }, (
    <main class="fj">
      <style>{raw(CSS)}</style>
      <section class="hero wrap" style="padding:0"><div class="fj-hero">
        <div>
          <div class="eyebrow">Jewellery Sahi Hai for Jewellers</div>
          <h1>Follow up with every buyer who visits your booth.</h1>
          <p class="lead">Give buyers one QR code to request a catalogue, sample, or callback on WhatsApp. Give your sales team one place to see who asked, what they need, and who’s following up.</p>
          <div class="fj-cta"><a class="btn" href="#enquiry">Book a Demo</a><a class="btn ghost" href="#workflow">See How It Works</a></div>
          <p class="fj-note">Built for jewellery manufacturers, wholesalers, and exhibition teams.</p>
        </div>
        <div class="fj-prev" role="img" aria-label="Sample workflow: a demo booth QR code, a short WhatsApp conversation requesting a Temple Jewellery catalogue, and the lead assigned to a salesperson">
          <div class="fj-prev-h"><span class="fj-tag">Sample workflow</span><span class="fj-fine">Illustration with fictional data</span></div>
          <div class="fj-prev-g">
            <div class="fj-qr" aria-hidden="true">{raw(demoQr)}<small>Demo QR only.<br />Not a contact.</small></div>
            <div aria-hidden="true"><Chat f={FLOWS[0]} short /></div>
          </div>
          <div aria-hidden="true"><Lead f={FLOWS[0]} short /></div>
        </div>
      </div></section>

      <section class="wrap" id="workflow" style="scroll-margin-top:80px">
        <div class="eyebrow">How it works</div>
        <h2 style="font-size:28px;margin-top:6px">From booth scan to sales follow-up</h2>
        <p class="muted">Choose what the buyer asks for. The sample chat and the lead your team sees change together. This is a demonstration with fictional names; it does not send any message.</p>
        <div class="fj-tabs" role="tablist" aria-label="Buyer request">{FLOWS.map((f, i) => <button type="button" role="tab" id={`fj-t-${f.id}`} aria-controls={`fj-p-${f.id}`} aria-selected={i === 0 ? "true" : "false"}>{f.tab}</button>)}</div>
        {FLOWS.map((f) => (
          <div class="fj-panel" role="tabpanel" id={`fj-p-${f.id}`} aria-labelledby={`fj-t-${f.id}`} tabindex={0}>
            <div class="card"><b class="small">{f.tab}: sample chat</b><div style="margin-top:8px"><Chat f={f} /></div></div>
            <div class="card"><b class="small">What your sales team sees</b><Lead f={f} /></div>
          </div>
        ))}
        <ol class="fj-steps" style="margin-top:18px">
          <li>The buyer scans your booth QR and starts a WhatsApp chat.</li>
          <li>They choose a catalogue, samples or a callback, and the collection they are interested in.</li>
          <li>The flow asks for their business name and city.</li>
          <li>The enquiry is assigned to a salesperson with the next action and a follow-up status.</li>
        </ol>
      </section>

      <section class="wrap">
        <div class="eyebrow">What we set up for your exhibition</div>
        <h2 style="font-size:28px;margin-top:6px">Ready before your first buyer walks in</h2>
        <div class="grid g3" style="margin-top:14px">
          {[["Booth QR and enquiry flow", "A booth QR code and a WhatsApp enquiry flow tailored to your collections."], ["Three request types", "Catalogue, sample, and callback requests captured in one place."], ["Buyer details", "Buyer details and collection interests your sales team can act on."], ["Assignment and status", "Each enquiry assigned to a salesperson, with a follow-up status."], ["Staff training", "Training for your booth staff before the show."], ["30 days of reporting", "Follow-up reporting for 30 days: incoming enquiries, assignments, and recorded follow-up status."]].map(([h, p]) => <div class="card"><b>{h}</b><p class="small muted" style="margin:6px 0 0">{p}</p></div>)}
        </div>
        <p class="small muted" style="margin-top:12px">Approved follow-up messages can be configured where appropriate, based on the buyer’s opt-in and applicable WhatsApp requirements. Pricing, stock, and lead-time commitments stay with your own team.</p>
      </section>

      <section class="wrap" id="pricing" style="scroll-margin-top:80px">
        <div class="card fj-price">
          <div class="eyebrow">Pricing</div>
          <h2 style="font-size:24px;margin:6px 0">Exhibition Follow-up</h2>
          <div class="amt">₹35,000</div><div class="muted">per exhibition</div>
          <p style="margin:14px 0">Includes the booth QR, WhatsApp enquiry flow, lead routing, staff training, and 30 days of follow-up reporting. WhatsApp messaging charges are separate.</p>
          <a class="btn" href="#enquiry">Plan My Exhibition Setup</a>
        </div>
        <p class="small muted center" style="margin-top:12px">Need support throughout the year? Ask about the Managed WhatsApp Sales Desk from ₹12,500/month.</p>
      </section>

      <section class="wrap" id="enquiry" style="scroll-margin-top:80px">
        <div class="fj-form">
          <div class="eyebrow">Book a demo</div>
          <h2 style="font-size:28px;margin:6px 0 12px">Tell us about your next exhibition</h2>
          <div id="fj-status" tabindex={-1} role="status" aria-live="polite" class={ok ? "fj-msg ok" : err ? "fj-msg err" : ""}>{ok || err || ""}</div>
          <form class="card" id="fj-form" method="post" action="/for-jewellers">
            <div class="grid g2">
              <label>Name<input name="name" required maxlength={80} autocomplete="name" /></label>
              <label>Company name<input name="company" required maxlength={120} autocomplete="organization" /></label>
              <label>WhatsApp number<input name="phone" type="tel" required maxlength={16} inputmode="tel" autocomplete="tel" placeholder="10-digit mobile number" /></label>
              <label>Exhibition name and city<input name="event" required maxlength={120} placeholder="e.g. your next trade show, Mumbai" /></label>
              <label>Event date or month (optional)<input name="event_when" maxlength={40} /></label>
              <label>Main requirement<select name="need" required>{NEEDS.map((n) => <option value={n} selected={n === "All three"}>{n}</option>)}</select></label>
            </div>
            <label class="fj-consent"><input type="checkbox" name="consent" value="yes" required /><span>I agree to be contacted by Jewellery Sahi Hai and its delivery partner Bapna Digital about this enquiry.</span></label>
            <input name="website" tabindex={-1} autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true" />
            <Turnstile c={c} />
            <button class="btn" type="submit">Request a Demo</button>
            <p class="tiny muted" style="margin-top:8px">We use these details only to reply to this enquiry. See our <a class="gold" href="/privacy">privacy page</a>.</p>
          </form>
        </div>
      </section>

      <section class="wrap">
        <h2 style="font-size:24px;margin-bottom:10px">Questions jewellers ask</h2>
        {FAQ.map(([q, a]) => <details class="card" style="margin-bottom:8px"><summary><b>{q}</b></summary><p class="small" style="margin:8px 0 0">{a}</p></details>)}
      </section>

      <section class="wrap"><div class="band">
        <h2 style="font-size:26px">Give every booth enquiry a clear next step.</h2>
        <p style="margin:14px 0"><a class="btn" href="#enquiry">Book a Demo</a></p>
        <p class="small muted">Jewellery Sahi Hai for Jewellers · Service delivery by Bapna Digital.</p>
      </div></section>
      <div class="fj-sticky"><a class="btn" href="#enquiry">Book a Demo</a></div>
      <script>{raw(JS)}</script>
    </main>
  ));
});

jewellers.post("/for-jewellers", async (c) => {
  const wantsJson = (c.req.header("accept") ?? "").includes("application/json");
  const done = "Thank you. We have your request and will contact you on WhatsApp about a demo.";
  const reply = (ok: boolean, msg: string, status: 200 | 400 | 429 = ok ? 200 : 400) =>
    wantsJson ? c.json(ok ? { ok: true, message: msg } : { ok: false, error: msg }, status) : c.redirect(`/for-jewellers?${ok ? "ok" : "err"}=${encodeURIComponent(msg)}#enquiry`, 303);
  const f = await c.req.parseBody();
  const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  if (s(f.website, 10)) return reply(true, done); // honeypot: pretend, store nothing
  const name = s(f.name, 80), company = s(f.company, 120), phone = s(f.phone, 16).replace(/[^\d+]/g, ""), event = s(f.event, 120), when = s(f.event_when, 40), need = s(f.need, 30);
  const digits = phone.replace(/\D/g, "");
  if (name.length < 2) return reply(false, "Please enter your name");
  if (company.length < 2) return reply(false, "Please enter your company name");
  if (digits.length < 10 || digits.length > 13) return reply(false, "Please enter a valid WhatsApp number");
  if (event.length < 3) return reply(false, "Please enter the exhibition name and city");
  if (!(NEEDS as readonly string[]).includes(need)) return reply(false, "Please choose your main requirement");
  if (f.consent !== "yes") return reply(false, "Please tick the box to agree to be contacted about this enquiry");
  if (/https?:\/\/|www\./i.test(name + company + event + when)) return reply(false, "Please remove web links from the form");
  if (!(await humanOk(c, f))) return reply(false, BOT_MSG);
  if (!(await allow(c.env, `fj:${clientIp(c)}`, 3, 86400))) return reply(false, "You have already sent a few requests today. Please try again tomorrow.", 429);
  await c.env.DB.prepare(`INSERT INTO service_leads (name, company, phone, event, event_when, need, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(name, company, phone, event, when || null, need, now()).run();
  return reply(true, done);
});
