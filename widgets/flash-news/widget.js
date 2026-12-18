// Flash news: the latest ynet flashes (מבזקים), each opens its article. Look: a deep sky-blue ticker band over the rows.
const FEED = "https://www.ynet.co.il/Integration/StoryRss1854.xml";
const MAX = 20;
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Colors: the user's style (light #F8FAFC ground, #1E293B ink, sky blue accent), rounded type.
const GROUND = { light: "#F8FAFC", dark: "#0F172A" };
const INK = { light: "#1E293B", dark: "#F1F5F9" };
const GRAY = { light: "#1E293BB3", dark: "#F1F5F9B3" };
const ACCENT = { light: "#0369A1", dark: "#38BDF8" };
const BAND = { light: "#0369A1", dark: "#0C4A6E" };
const WHITE = "#FFFFFF", SOFT = "#FFFFFFB3";
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };

// RSS parsing (no DOM): items, CDATA, entities and the RFC 822 date.
const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const field = (xml, tag) => { const m = new RegExp("<" + tag + ">\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</" + tag + ">").exec(xml); return m ? m[1].trim() : ""; };
const decode = s => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const parseDate = s => {
  const m = /(\d{1,2}) (\w{3}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})/.exec(s || "");
  if (!m || !(m[2] in MON)) return NaN;
  const off = (m[7] === "-" ? -1 : 1) * (+m[8] * 60 + +m[9]);
  return Date.UTC(+m[3], MON[m[2]], +m[1], +m[4], +m[5], +m[6]) - off * 60000;
};

// lines that n letters need in w pt at size s (semibold letter about 0.55 of its size, a broken line loses about an eighth)
const need = (n, w, s) => Math.ceil(n * s * 0.55 / (w * 0.85));
const longest = list => Math.max(1, ...list.map(s => s.title.length));

widget = {
  layout: 2,
  initialState: { flashes: [] },
  refreshMinutes: 15,
  async load(ctx) {
    const r = await fetch(FEED);
    if (!r.ok) throw new Error("HTTP " + r.status + " for ynet flashes: " + (await r.text()).slice(0, 200));
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => ({
      title: decode(field(m[1], "title")),
      url: field(m[1], "link").replace(/^http:/, "https:"),
      at: parseDate(field(m[1], "pubDate")),
    })).filter(i => i.title && /^https:\/\/www\.ynet\.co\.il\//.test(i.url) && i.at > 0).sort((a, b) => b.at - a.at).slice(0, MAX);
    if (!items.length) throw new Error("no flashes in the ynet feed");
    ctx.state.flashes = items;
  },
  timeline(ctx) { return midnights(ctx.now); },
  leftOut: { small: ["refresh"] },
  actions: { async refresh(ctx) { await widget.load(ctx); } },

  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, list = ctx.state.flashes || [], top = list[0];
    // the clock time, short: "13:11", or "1:11" on a 12-hour iPhone (no AM/PM: it fits the time column)
    const hm = at => formatOf("he-IL", { hour: ctx.units?.hours === 12 ? "numeric" : "2-digit", minute: "2-digit", hour12: ctx.units?.hours === 12, timeZone: ctx.timeZone }).formatToParts(new Date(at)).filter(p => p.type === "hour" || p.type === "minute").map(p => p.value).join(":");
    const stamp = at => { const d = daysUntil(at, ctx.now, ctx.timeZone); return d === 0 ? hm(at) : d === -1 ? "אתמול " + hm(at) : formatOf("he-IL", { weekday: "short", timeZone: ctx.timeZone }).format(new Date(at)) + " " + hm(at); };
    const t = (s, font, weight, color, o = {}) => Text(String(s), { font, weight, color, lineLimit: 1, ...o });
    const refresh = (color, o = {}) => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "רענון", font: 17, color, width: 32, height: 32, frameAlign: "top", ...o }));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: ACCENT, color: INK, design: "rounded", lineGap: 3, fullBleed: true, padding: 0, ...FULL };
    const waiting = (color, size) => VStack({ align: "leading", spacing: 4, ...FULL, frameAlign: "topLeading" },
      t(ctx.loadError ? "אין מבזקים כרגע" : "המבזקים בדרך", size, "semibold", color, { lineLimit: 2, ...LEFT }), Spacer({ minLength: 0 }),
      t(ctx.loadError ? "ננסה שוב בקרוב" : "רגע אחד", 15, "regular", color === WHITE ? SOFT : GRAY, LEFT));

    // The band's words: the subject and how fresh the newest flash is (live, no reload).
    const fresh = () => top ? Text({ date: top.at, style: "relative" }, { font: 15, color: SOFT, lineLimit: 1, fixedSize: true }) : t("ynet", 15, "regular", SOFT);
    // the band of the large sizes: 1 line, the subject at 28, then the freshness and Refresh
    const bandLine = h => ZStack({ align: "leading", height: h, maxWidth: "infinity" }, Rectangle({ fill: BAND }),
      HStack({ align: "center", spacing: 8, padding: { leading: 20, trailing: 16 }, maxWidth: "infinity" },
        t("מבזקים", 28, "bold", WHITE, { accentable: true }), Spacer({ minLength: 0 }), fresh(), refresh(WHITE, { frameAlign: "center" })));

    // small: the whole widget is the band. 1 headline a page, whole; it opens the article.
    if (f === "small") {
      const base = { ...root, fullBleed: false, padding: 4, containerBackground: { linear: [BAND, BAND] }, tint: WHITE, color: WHITE, align: "leading", spacing: 0 };
      if (!top) return VStack({ ...base, spacing: 12 }, t("מבזקים", 17, "bold", WHITE, LEFT), waiting(WHITE, 17));
      const h = H - 40 - 24;
      return VStack(base, List({ id: "flashes", spacing: 0 }, list.map(s => Link(s.url,
        t(s.title, 13, "semibold", WHITE, { lineLimit: Math.floor(h / 15.6), lineGap: 0, ...LEFT, height: h, frameAlign: "topLeading" })))));
    }

    // medium: a header line, then 1 flash a page with its whole headline and its time.
    if (f === "medium") {
      const rh = H - 36 - 32, cw = W - 40, size = need(longest(list), cw, 15) < 3 ? 15 : 13, lines = Math.floor((rh - size * 1.2 - 4 + 3) / (size * 1.2 + 3));
      const head = Header({ height: 32, padding: { trailing: 32 } }, t("מבזקים", 17, "bold", ACCENT, { minScale: 0.8, ...LEFT }));
      return ZStack({ ...root, fullBleed: false, padding: { horizontal: 4, bottom: 4 }, align: "topTrailing" },
        !top ? VStack({ align: "leading", spacing: 0, ...FULL }, VStack({ height: 32, frameAlign: "leading", ...LEFT }, t("מבזקים", 17, "bold", ACCENT, LEFT)), waiting(INK, 17)) :
          List({ id: "flashes", spacing: 0 }, head, list.map(s => Link(s.url, VStack({ align: "leading", spacing: 4, height: rh, maxWidth: "infinity", frameAlign: "topLeading" },
            t(s.title, size, "semibold", INK, { lineLimit: lines, ...LEFT }), Spacer({ minLength: 0 }),
            t(stamp(s.at), size, "regular", ACCENT, LEFT))))),
        refresh(GRAY, { frameAlign: "trailing" }));
    }

    // rows of the light side: the time in a fixed column (2 lines for an older day), the whole headline beside it, 1 size
    const rows = (items, h, w, head) => {
      const L = longest(items), lines = Math.max(2, need(L, w - 58, 13)), p = lines * 18.6 - 3 + 4, n = Math.max(1, Math.floor(h / p)), rh = h / n;
      return List({ id: "flashes", spacing: 0 }, head || null, items.map(s => Link(s.url, HStack({ align: "top", spacing: 10, height: rh, maxWidth: "infinity", frameAlign: "leading" },
        t(stamp(s.at), 13, "semibold", ACCENT, { width: 48, lineLimit: 2, frameAlign: "leading", textAlign: "leading" }),
        t(s.title, 13, "semibold", INK, { lineLimit: lines, ...LEFT })))));
    };

    // flashes per hour, the last 12 hours, for the extra large sizes
    const hours = () => {
      const end = Math.floor(ctx.now / 3600000) * 3600000;
      return Array.from({ length: 12 }, (_, i) => { const from = end - (11 - i) * 3600000; return { x: formatOf("he-IL", { hour: "numeric", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(from)), y: list.filter(s => s.at >= from && s.at < from + 3600000).length }; });
    };
    const chart = (h, color, axis) => VStack({ align: "leading", spacing: 4, height: h },
      t("מבזקים לפי שעה", 13, "semibold", axis, LEFT),
      Chart({ type: "bar", data: hours(), color, axisColor: axis, yAxis: false, barRadius: 3, maxHeight: "infinity", label: "מספר המבזקים בכל שעה ב-12 השעות האחרונות" }));

    // extraWide (iPad): the band is the left half with the newest headline and the hourly bars, the rows at the right
    if (f === "extraWide") {
      const half = (W - 72) / 2, lines = need(top ? top.title.length : 1, half, 20);
      const left = ZStack({ align: "topLeading", width: half + 36, maxHeight: "infinity" }, Rectangle({ fill: BAND }),
        VStack({ align: "leading", spacing: 12, padding: { leading: 20, trailing: 16, top: 20, bottom: 16 }, ...FULL },
          VStack({ align: "leading", spacing: 2 }, t("מבזקים", 28, "bold", WHITE, { accentable: true }), fresh()),
          top ? Link(top.url, VStack({ align: "leading", spacing: 6, ...LEFT },
            t(top.title, 20, "bold", WHITE, { lineLimit: lines, height: lines * 27, frameAlign: "topLeading", ...LEFT, maxWidth: "infinity" }),
            t(stamp(top.at), 15, "regular", SOFT, LEFT))) : waiting(WHITE, 20),
          Spacer({ minLength: 0 }), chart(84, WHITE, SOFT)));
      const head = Header({ height: 32, padding: { trailing: 32 } }, t("מבזקים קודמים", 17, "semibold", INK, { minScale: 0.8, ...LEFT }));
      return HStack({ ...root, spacing: 0, align: "top" }, left,
        ZStack({ align: "topTrailing", padding: { leading: 32, trailing: 16, top: 16, bottom: 16 }, ...FULL },
          top ? rows(list.slice(1), H - 32 - 32 - 8, half, head) : waiting(INK, 20),
          refresh(GRAY, { frameAlign: "trailing" })));
    }

    // large and extraLarge: the band across the top, then the rows. extraLarge adds the hourly bars.
    const xl = f === "extraLarge", bandH = 76, chartH = xl ? 96 : 0, topPad = 12;
    const restH = H - bandH - topPad - 16 - 24 - (xl ? chartH + 16 : 0);
    return VStack({ ...root, spacing: 0, align: "leading" }, bandLine(bandH),
      VStack({ align: "leading", spacing: 16, padding: { horizontal: 20, top: topPad, bottom: 16 }, ...FULL },
        xl ? chart(chartH, ACCENT, GRAY) : null,
        top ? rows(list, restH, W - 40) : waiting(INK, 20)));
  },

  extraWide: ctx => widget.render(ctx),

  lockScreen: {
    circular: ctx => { const s = (ctx.state.flashes || [])[0];
      return VStack({ spacing: 0 }, Icon("lightning", { font: 15, style: "fill", label: "מבזק" }),
        Text(s ? formatOf("he-IL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(s.at)) : "—", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const s = (ctx.state.flashes || [])[0];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(s ? s.title : "המבזקים בדרך", { font: 15, weight: "semibold", lineLimit: 3, minScale: 0.6, textAlign: "leading" })); },
    inline: ctx => { const s = (ctx.state.flashes || [])[0];
      return Text(s ? "מבזק " + formatOf("he-IL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ctx.timeZone }).format(new Date(s.at)) : "מבזקים", { lineLimit: 1, minScale: 0.6 }); },
  },
};
