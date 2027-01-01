/* Serves the stand-alone Sky Force site from the KV store bound as FILES, and counts visits in Analytics Engine (HITS, for stats.py)
   and in counter.js (COUNTER, for the private page).
   Only the time, event, country and device are kept. No addresses, no names, no visitor ids. */
const TYPE = { html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', bin: 'application/octet-stream', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' };
/* The privacy page promises that nothing goes to other companies: the browser itself blocks any such request. */
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
const NOT_FOUND = () => new Response('הדף לא נמצא', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
const day = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
const counter = env => env.COUNTER.get(env.COUNTER.idFromName('site'));
async function hit(req, env, ctx) {
  const u = new URL(req.url), event = u.searchParams.get('e');
  if (req.headers.get('origin') !== u.origin || !['open', 'play'].includes(event)) return new Response(null, { status: 400 });
  const device = /Mobi|Android|iPhone|iPad/i.test(req.headers.get('user-agent') || '') ? 'phone' : 'computer', country = req.cf?.country || '??';
  env.HITS?.writeDataPoint({ blobs: [event, country, device], doubles: [1], indexes: [event] });
  const now = Date.now(), hour = +new Date(now).toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hourCycle: 'h23' });
  ctx.waitUntil(counter(env).fetch('https://counter/', { method: 'POST', body: JSON.stringify({ day: day(now), hour, event, country, device }) }));
  return new Response(null, { status: 204 });
}
/* The private page: /stats/<STATS_KEY>. The key is a secret of the Pages project and is not in the code. */
async function stats(env) {
  const D = await (await counter(env).fetch('https://counter/')).json(), now = Date.now(), n = x => x.toLocaleString('he-IL');
  const by = Object.fromEntries(D.days.map(d => [d.k, d])), last = Array.from({ length: 14 }, (_, i) => { const k = day(now - (13 - i) * 864e5); return { k, open: 0, play: 0, ...by[k] }; });
  const sum = (a, f) => a.reduce((t, d) => t + d[f], 0), today = last[13], top = Math.max(...last.map(d => d.play), 1), short = k => `${+k.slice(8)}.${+k.slice(5, 7)}`;
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find(s => top / s <= 4) || Math.ceil(top / 4), max = Math.max(2, Math.ceil(top / step)) * step;
  const names = new Intl.DisplayNames(['he'], { type: 'region' }), country = k => { if (!/^[A-Z]{2}$/.test(k) || k === 'XX') return 'לא ידוע'; try { return names.of(k); } catch { return k; } };
  const list = (rows, name) => { const m = Math.max(...rows.map(r => r.play), 1); return rows.length ? `<ul>${rows.map(r => `<li><span>${name(r.k)}</span><b>${n(r.play)}</b><i><u style="width:${r.play / m * 100}%"></u></i><small>מתוך ${n(r.open)} כניסות</small></li>`).join('')}</ul>` : '<p class="none">עוד אין נתונים</p>'; };
  const tile = (v, t, s) => `<div class="tile"><span>${t}</span><strong>${n(v)}</strong><small>${s}</small></div>`;
  const ticks = []; for (let v = 0; v <= max; v += step) ticks.push(v);
  return new Response(`<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>הכניסות לשולטים בשמיים</title>
<style>@font-face{font-family:Fredoka;src:url(/lib/fredoka-hebrew-500-normal.woff2);unicode-range:U+0590-05FF}@font-face{font-family:Fredoka;src:url(/lib/fredoka-latin-500-normal.woff2)}
:root{color-scheme:light dark;--bg:#F8FAFC;--card:#fff;--ink:#1E293B;--mute:#64748B;--line:#E2E8F0;--bar:#0284C7;--track:#E0F2FE;--btn:#0284C7}
@media(prefers-color-scheme:dark){:root{--bg:#0F172A;--card:#1E293B;--ink:#F1F5F9;--mute:#A3B1C4;--line:#334155;--bar:#38A3DB;--track:#243B53;--btn:#0369A1}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.45 Fredoka,"Varela Round",sans-serif}main{max-width:860px;margin:auto;padding:24px 16px 48px}
header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:20px}h1{font-size:26px;line-height:1.2;margin:0}h2{font-size:18px;margin:0 0 14px}header p{margin:4px 0 0;color:var(--mute);font-size:14px}
button{font:inherit;color:#fff;background:var(--btn);border:0;border-radius:12px;min-height:44px;padding:0 20px;cursor:pointer}button:focus-visible,.day:focus-visible,summary:focus-visible{outline:3px solid var(--bar);outline-offset:2px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.tile,.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}.tile span,.tile small{display:block;color:var(--mute);font-size:14px}.tile strong{display:block;font-size:36px;line-height:1.2;font-weight:600}
.card{margin-top:12px}.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.plot{position:relative;height:210px;margin-inline-start:34px}.grid{position:absolute;inset-inline:0;border-top:1px solid var(--line)}.grid span{position:absolute;inset-inline-start:-34px;width:28px;top:-.7em;font-size:12px;color:var(--mute);text-align:end}
.days{position:absolute;inset:0;display:flex;direction:ltr}.day{flex:1;display:flex;align-items:flex-end;justify-content:center;position:relative;border:0;border-radius:4px;background:none;padding:0;min-height:0;color:inherit}.day i{width:min(24px,68%);background:var(--bar);border-radius:4px 4px 0 0}.day:hover,.day:focus{background:var(--track)}
.x{display:flex;direction:ltr;margin-right:34px;font-size:12px;color:var(--mute);margin-top:6px}.x span{flex:1;text-align:center;white-space:nowrap}
#tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--bg);padding:6px 10px;border-radius:10px;font-size:14px;white-space:nowrap;direction:rtl;z-index:2}
ul{list-style:none;margin:0;padding:0;display:grid;gap:14px}li{display:grid;grid-template-columns:1fr auto;gap:2px 10px}li i{grid-column:1/-1;height:8px;border-radius:4px;background:var(--track);overflow:hidden}li u{display:block;height:100%;background:var(--bar);border-radius:4px}li small,.none{color:var(--mute);font-size:14px;margin:0}
summary{cursor:pointer;min-height:32px}table{width:100%;border-collapse:collapse;margin-top:8px;font-variant-numeric:tabular-nums}th,td{text-align:start;padding:8px 4px;border-top:1px solid var(--line)}th{color:var(--mute);font-weight:500}.note{color:var(--mute);font-size:14px;margin:16px 4px 0}
@media(max-width:620px){h1{font-size:21px}header{flex-wrap:nowrap}.tiles,.two{grid-template-columns:1fr 1fr}.two{grid-template-columns:1fr}.x span:nth-child(odd){visibility:hidden}.x span{overflow:visible;width:0}}
</style></head><body><main><header><div><h1>הכניסות לשולטים בשמיים</h1><p>עודכן ב־${new Date(now).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })}, שעון ישראל</p></div><button onclick="location.reload()">רענון</button></header>
<div class="tiles">${tile(today.play, 'שיחקו היום', `אתמול: ${n(last[12].play)}`)}${tile(today.open, 'נכנסו היום', `אתמול: ${n(last[12].open)}`)}${tile(sum(D.days, 'play'), 'שיחקו בסך הכול', 'לחצו על ״ממריאים״')}${tile(sum(D.days, 'open'), 'נכנסו בסך הכול', 'פתחו את האתר')}</div>
<section class="card"><h2>כמה שיחקו בכל יום, 14 הימים האחרונים</h2><div class="plot">${ticks.map(v => `<div class="grid" style="bottom:${v / max * 100}%"><span>${n(v)}</span></div>`).join('')}<div class="days">${last.map(d => `<button class="day" data-t="${short(d.k)}: שיחקו ${n(d.play)}, נכנסו ${n(d.open)}" aria-label="${short(d.k)}: שיחקו ${n(d.play)}, נכנסו ${n(d.open)}"><i style="height:${d.play / max * 100}%"></i></button>`).join('')}</div><div id="tip" hidden></div></div><div class="x" aria-hidden="true">${last.map(d => `<span>${short(d.k)}</span>`).join('')}</div></section>
<div class="two"><section class="card"><h2>מאיפה שיחקו</h2>${list(D.countries.slice(0, 10), country)}</section><section class="card"><h2>באיזה מכשיר</h2>${list(D.devices.sort((a, b) => b.play - a.play), k => k === 'phone' ? 'טלפון או טאבלט' : 'מחשב')}</section></div>
<section class="card"><details><summary>טבלה לפי יום</summary><table><tr><th>יום</th><th>שיחקו</th><th>נכנסו</th></tr>${D.days.slice(0, 60).map(d => `<tr><td>${short(d.k)}</td><td>${n(d.play)}</td><td>${n(d.open)}</td></tr>`).join('')}</table></details></section>
<p class="note">״שיחקו״ הוא המספר האמין יותר: סורקים אוטומטיים נכנסים לאתר אבל כמעט אף פעם לא מתחילים לשחק. מי שנכנס פעמיים נספר פעמיים. הדפדפן הזה סומן, והכניסות שלך ממנו לא נספרות.</p></main>
<script>try{localStorage.setItem('sky-me','1')}catch{}const tip=document.getElementById('tip'),P=document.querySelector('.plot');for(const b of document.querySelectorAll('.day')){const on=()=>{tip.hidden=false;tip.textContent=b.dataset.t;const p=P.getBoundingClientRect(),r=b.getBoundingClientRect(),w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(p.width-w,r.left-p.left+r.width/2-w/2))+'px';tip.style.top=Math.max(0,b.firstChild.getBoundingClientRect().top-p.top-40)+'px'};b.onmouseenter=b.onfocus=b.onclick=on;b.onmouseleave=b.onblur=()=>tip.hidden=true}</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' } });
}
export default {
  async fetch(req, env, ctx) {
    const at = new URL(req.url).pathname;
    if (req.method === 'POST' && at === '/hit') return hit(req, env, ctx);
    if (at.startsWith('/stats')) return req.method === 'GET' && env.STATS_KEY?.length > 20 && at === '/stats/' + env.STATS_KEY ? stats(env) : NOT_FOUND();
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    const path = new URL(req.url).pathname.slice(1) || 'index.html', type = TYPE[path.split('.').pop()];
    const page = path === 'index.html';
    const { value, metadata } = type ? await env.FILES.getWithMetadata(path, { type: 'stream', cacheTtl: page ? 60 : 3600 }) : {};
    if (!value) return NOT_FOUND();
    const etag = `W/"${metadata.hash}"`, headers = { 'content-type': type, etag, 'cache-control': page ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff', ...(path.endsWith('.html') && { 'content-security-policy': CSP, 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=()' }) };
    if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return new Response(req.method === 'HEAD' ? null : value, { headers });
  },
};
