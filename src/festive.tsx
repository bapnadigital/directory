/** Seasonal homepage dressing: Christmas until 26 Dec, then New Year 2027 until 7 Jan (India time). Switches itself off. */
export function festiveMode(at = Date.now()): "xmas" | "newyear" | null {
  const d = new Date(at + 5.5 * 3600 * 1000), key = (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), y = d.getUTCFullYear();
  if (y === 2026 && key >= 1201 && key <= 1226) return "xmas";
  if ((y === 2026 && key >= 1227) || (y === 2027 && key <= 107)) return "newyear";
  return null;
}

const CSS = `
.fest-snow{position:absolute;top:0;bottom:0;left:-100vmax;right:-100vmax;overflow:hidden;pointer-events:none;z-index:-1}
.fest-snow i{position:absolute;top:-20px;color:#fff;opacity:.75;font-style:normal;animation:festfall linear infinite}
.fest-snow i.g{color:#ffe08a}
@keyframes festfall{to{transform:translateY(620px) rotate(200deg);opacity:.15}}
.fest-lights{position:absolute;top:0;left:-100vmax;right:-100vmax;height:10px;pointer-events:none;background:radial-gradient(circle at 12px 2px,#e6b84a 4px,transparent 5px) 0 0/72px 10px,radial-gradient(circle at 36px 2px,#d8423a 4px,transparent 5px) 0 0/72px 10px,radial-gradient(circle at 60px 2px,#2fa36b 4px,transparent 5px) 0 0/72px 10px;filter:drop-shadow(0 2px 5px rgba(255,224,138,.7));animation:festglow 2.4s ease-in-out infinite}
@keyframes festglow{50%{opacity:.55}}
.fest-pill{display:inline-flex;gap:8px;align-items:center;margin-bottom:16px;padding:7px 16px;border-radius:999px;font-size:13px;font-weight:600;color:#fff;background:linear-gradient(95deg,rgba(216,66,58,.9),rgba(154,106,12,.9) 55%,rgba(47,163,107,.9));border:1px solid rgba(255,224,138,.55);box-shadow:0 6px 22px -10px rgba(255,224,138,.8)}
.fest-pill b{color:#ffe08a}
@media(prefers-reduced-motion:reduce){.fest-snow i,.fest-lights{animation:none}.fest-snow{display:none}}
@media(max-width:560px){.fest-pill{font-size:12px;padding:6px 12px}}
`;

export function Festive({ mode }: { mode: "xmas" | "newyear" }) {
  const flakes = Array.from({ length: 26 }, (_, i) => {
    const left = 50 + ((i * 37) % 100 - 50) * 0.9, size = 9 + (i * 7) % 12, dur = 9 + (i * 5) % 11, delay = -((i * 13) % 17);
    return <i class={mode === "newyear" || i % 4 === 0 ? "g" : ""} style={`left:calc(50% + ${(left - 50).toFixed(1)}vw);font-size:${size}px;animation-duration:${dur}s;animation-delay:${delay}s`}>{mode === "newyear" ? "✦" : i % 3 ? "❄" : "✦"}</i>;
  });
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div class="fest-lights" aria-hidden="true"></div>
      <div class="fest-snow" aria-hidden="true">{flakes}</div>
      <div class="fest-pill">
        {mode === "xmas"
          ? <><span>🎄</span><span>Merry Christmas, and a <b>golden 2027</b> to the trade</span><span>✨</span></>
          : <><span>🎉</span><span>Happy New Year <b>2027</b>. Wishing the trade a golden year</span><span>✨</span></>}
      </div>
    </>
  );
}
