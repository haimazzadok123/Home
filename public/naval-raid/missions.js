/* What happens where. Land things are placed by how far inland they stand, so they follow the coast.
   land: [type, x, inland, tag]  (strait: [type, side, z, inland, tag]).  sea: [type, x, z].
   more: like land or sea, for the commando missions, with the lowest level they appear at in front.
   steps run in order: kill (a tag), go (a place), raid (blow up or rescue at the raid site). */
import { MAPS } from './world.js';
export const LEVELS = [
  { n: 'קל',     dmg: .5,  rate: 1.5,  hp: .75, spread: 1.7,  mis: .6, dome: .93, waves: 3, guards: 6 },
  { n: 'רגיל',   dmg: .7,  rate: 1.1,  hp: 1,   spread: 1.15, mis: .9, dome: .82, waves: 2, guards: 8 },
  { n: 'קשה',    dmg: 1.08, rate: .9,  hp: 1.12, spread: .9,  mis: 1.2, dome: .74, waves: 2, guards: 14, raid: 2, back: 11 },
  { n: 'שייטת',  dmg: 1.4, rate: .74,  hp: 1.25, spread: .75,  mis: 1.5, dome: .66, waves: 2, guards: 16, raid: 2.2, back: 9 }];

export const MISSIONS = [
  { id: 'hunt', n: 'ציד בלב ים', tag: 'ספינה מול ספינה', txt: 'סירות תקיפה וספינות טילים חוסמות את נתיב השיט. הטביעו אותן.', map: 'isles', time: 'day', weather: 'clear', start: [0, 1500], par: 120,
    land: [['light', -700, -1], ['battery', 420, 60, 'x']], towns: [[-250, 200, 190, 46], [900, 260, 160, 30]],
    steps: [{ kill: 'a', txt: 'הטביעו את סירות הסיור', sea: [['boat', -200, 560], ['boat', 0, 440], ['boat', 240, 600], ['boat', 420, 420]] },
      { kill: 'b', txt: 'הטביעו את ספינות הטילים', sea: [['corv', -420, -320], ['corv', 420, -420], ['boat', 0, -480]] },
      { kill: 'c', txt: 'פריגטה אויבת בדרך. עצרו אותה', sea: [['frig', -80, -640], ['corv', -420, -560], ['boat', 260, -560]] }] },
  { id: 'land', n: 'הנחתה שקטה', tag: 'קומנדו', txt: 'לילה. הורידו את הלוחמים ליד החוף, פוצצו את תחנת המכ״ם וחזרו לספינה.', map: 'desert', time: 'night', weather: 'clear', start: [150, 1150], par: 200,
    more: [[2, 'battery', -330, 70, 'x'], [2, 'bunker', 60, 200, 'x'], [3, 'launcher', 330, 200, 'x']],
    lz: -60, raid: ['dome', -30, 330], land: [['bunker', -240, 70, 'x'], ['tower', 90, 60, 'x'], ['battery', 520, 70, 'x'], ['tower', -120, 210, 'x'], ['launcher', -420, 160, 'x']], towns: [[-620, 230, 170, 40], [640, 330, 180, 40]],
    steps: [{ kill: 'a', txt: 'סלקו את סירות המשמר', sea: [['boat', -160, 340], ['boat', 280, 300], ['corv', 80, 60]], more: [[2, 'corv', -340, 120], [3, 'boat', 420, 60]] }, { raid: 'boom', txt: 'הורידו את הקומנדו ופוצצו את המכ״ם', sea: [['boat', -620, 0]], more: [[2, 'corv', 560, -60], [3, 'boat', -480, 60]] }] },
  { id: 'port', n: 'נמל האויב', tag: 'תקיפת חוף', txt: 'הנמל מלא דלק ותחמושת. השמידו את המתקנים לפני שהצי שלהם יוצא.', map: 'harbor', time: 'sunset', weather: 'clear', start: [0, 1250], par: 190,
    land: [['fuel', -260, 60, 'p'], ['fuel', -190, 130, 'p'], ['crane', 60, 26, 'p'], ['crane', 180, 26, 'p'], ['ammo', 330, 110, 'p'], ['battery', -560, 60, 'x'], ['battery', 610, 60, 'x'], ['tower', -60, 70, 'x'], ['hq', 40, 210, 'q']], towns: [[-420, 340, 210, 60], [340, 360, 230, 70]], piers: [-80, 130],
    steps: [{ kill: 'd', txt: 'הטביעו את הספינות בכניסה לנמל', sea: [['corv', -220, 80], ['corv', 260, 60], ['boat', 0, 220]] }, { kill: 'p', txt: 'השמידו מחסנים, מנופים ומכלי דלק', sea: [['boat', -500, -180], ['boat', 520, -160]] }, { kill: 'q', txt: 'השמידו את מפקדת הנמל', sea: [['frig', 0, -260]] }] },
  { id: 'strait', n: 'מיצר המוקשים', tag: 'פריצה', txt: 'ערפל כבד, מוקשים במים ותותחים משני הצדדים. פרצו דרך ונטרלו את המבצר.', map: 'strait', time: 'day', weather: 'fog', start: [260, 1700], par: 170,
    land: [['battery', 1, 820, 50, 'x'], ['battery', -1, 520, 50, 'x'], ['bunker', 1, 420, 40, 'x'], ['launcher', -1, 60, 80, 'x'], ['battery', 1, -120, 50, 'x'], ['battery', -1, -420, 50, 'x'], ['fort', 1, -900, 60, 'f'], ['battery', -1, -980, 50, 'x'], ['light', -1, 1150, 12]], towns: [[1, 100, 260, 130, 30]], mines: [[980, 7], [640, 8], [150, 8], [-260, 9]],
    steps: [{ go: [0, 260], txt: 'עברו את שדה המוקשים. ירי עליהם מפוצץ אותם', sea: [['boat', 0, 620], ['boat', 60, 380]] }, { kill: 'g', txt: 'סירות תקיפה חוסמות את המיצר', sea: [['corv', 0, -420], ['boat', 90, -300], ['boat', -90, -340]] }, { kill: 'f', txt: 'השמידו את המבצר ששולט על המיצר' }] },
  { id: 'deep', n: 'מכה בעומק', tag: 'תקיפה ביבשה', txt: 'משגרי טילים מסתתרים בגבעות וממטירים אש על הים. השמידו אותם ואת המפקדה.', map: 'green', time: 'day', weather: 'rain', start: [-100, 1200], par: 180,
    land: [['launcher', -520, 200, 'l'], ['launcher', -120, 340, 'l'], ['launcher', 300, 240, 'l'], ['launcher', 620, 380, 'l'], ['radar', 60, 180, 'x'], ['battery', -300, 60, 'x'], ['battery', 460, 60, 'x'], ['hq', 120, 520, 'h'], ['ammo', 260, 500, 'h']], towns: [[-700, 420, 190, 45], [-60, 620, 200, 50]],
    steps: [{ kill: 'a', txt: 'פרצו את קו ההגנה הימי', sea: [['corv', -300, 260], ['corv', 260, 300], ['boat', 0, 380]] }, { kill: 'l', txt: 'השמידו את ארבעת משגרי הטילים' }, { kill: 'h', txt: 'השמידו את המפקדה ואת מחסן התחמושת', sea: [['boat', -500, -200], ['boat', 480, -160]] }] },
  { id: 'rescue', n: 'חילוץ בסופה', tag: 'קומנדו', txt: 'טייסים שבויים במחנה מעל הצוקים. סערה, גלים גבוהים, ואין הרבה זמן.', map: 'cliff', time: 'sunset', weather: 'storm', start: [-200, 1200], par: 210,
    more: [[2, 'battery', 330, 70, 'x'], [2, 'bunker', -40, 190, 'x'], [3, 'launcher', -380, 200, 'x']],
    lz: 80, raid: ['camp', 40, 300], land: [['battery', -260, 70, 'x'], ['bunker', 210, 60, 'x'], ['tower', -20, 130, 'x'], ['launcher', 420, 200, 'x'], ['tower', 150, 240, 'x']], towns: [[-560, 320, 170, 36]],
    steps: [{ kill: 'a', txt: 'הטביעו את ספינות המשמר', sea: [['corv', 160, 340], ['corv', -260, 220], ['boat', -60, 460]], more: [[2, 'boat', 320, 460], [3, 'boat', 0, 160]] }, { raid: 'free', txt: 'הורידו את הקומנדו וחלצו את הטייסים', more: [[2, 'corv', -480, 160], [3, 'boat', 500, 120]] }] },
  { id: 'duel', n: 'דו־קרב בסופה', tag: 'ספינה מול ספינה', txt: 'שתי פריגטות מחכות לכם בלב הסערה. מי שיורה מדויק יותר, חוזר הביתה.', map: 'isles', time: 'night', weather: 'storm', start: [0, 1500], par: 120,
    land: [['light', 300, 30]], towns: [[-200, 260, 170, 40]],
    steps: [{ kill: 'a', txt: 'הטביעו את הפריגטה הראשונה', sea: [['frig', 160, 480], ['boat', -200, 560]] }, { kill: 'b', txt: 'הפריגטה השנייה הגיעה עם ליווי', sea: [['frig', -260, -200], ['corv', 260, -260], ['boat', 0, -300], ['boat', 420, -200]] }] },
  { id: 'boss', n: 'ספינת הדגל', tag: 'המשימה הגדולה', txt: 'ספינת המערכה שלהם מגינה על בונקר הפיקוד. הטביעו אותה, ואז שלחו את הקומנדו לסיים.', map: 'desert', time: 'dawn', weather: 'clear', start: [0, 1500], par: 300,
    lz: 60, raid: ['hq', 40, 350], land: [['battery', -330, 60, 'x'], ['battery', 430, 60, 'x'], ['bunker', 190, 80, 'x'], ['launcher', -180, 260, 'x'], ['tower', -60, 90, 'x'], ['fuel', 230, 300, 'x']], towns: [[-560, 300, 200, 50], [640, 340, 200, 50]],
    steps: [{ kill: 'a', txt: 'פרקו את ספינות הליווי', sea: [['corv', -300, 700], ['corv', 300, 700], ['boat', 0, 820]] }, { kill: 'b', txt: 'הטביעו את ספינת הדגל', sea: [['boss', 0, 120]] }, { raid: 'boom', txt: 'הורידו את הקומנדו ופוצצו את בונקר הפיקוד', sea: [['boat', -420, -120]] }] },
  { id: 'waves', n: 'קרב בלי סוף', tag: 'גלי תקיפה', txt: 'גל אחרי גל של ספינות אויב. כמה זמן תחזיקו?', map: 'isles', time: 'sunset', weather: 'clear', start: [0, 900], endless: true, land: [['light', -300, 30]], towns: [[200, 260, 190, 46]], steps: [] }];

/* turns a mission into positions, before the land is built */
export function layout(m, level = 0) {
  const M = MAPS[m.map], st = m.map === 'strait', bank = (side, z, d) => M.mid(z) + side * (M.wid(z) + d), at = (x, d) => ({ x, z: M.coast(x) - d }), out = { sites: [], beaches: [], towns: [], things: [], mines: [], piers: [] };
  const R = { battery: 13, launcher: 13, radar: 15, dome: 17, hq: 26, fuel: 21, ammo: 19, crane: 18, bunker: 11, tower: 9, fort: 32, camp: 21, light: 8 };
  for (const l of [...m.land || [], ...(m.more || []).filter(q => q[0] <= level).map(q => q.slice(1))]) { const [type, a, b, c, d] = l, p = st ? { x: bank(a, b, c), z: b } : at(a, b), tag = st ? d : c; if (!st && b < 0) { const i = M.isl[0]; p.x = i[0]; p.z = i[1]; } const s = { ...p, r: R[type] + 6, max: type === 'crane' ? 3.5 : 45 }; out.sites.push(s); out.things.push({ type, s, tag }); }
  if (m.raid) { const s = { ...at(m.raid[1], m.raid[2]), r: R[m.raid[0]] + 14, max: 24 }; out.sites.push(s); out.raid = { type: m.raid[0], s }; const b = at(m.lz, 6); out.lz = b; out.beaches.push(b, { x: (b.x + s.x) / 2, z: (b.z + s.z) / 2 }); }
  for (const t of m.towns || []) out.towns.push(st ? { x: bank(t[0], t[1], t[2]), z: t[1], r: t[3], n: t[4], max: 26 } : { ...at(t[0], t[1]), r: t[2], n: t[3], max: 20 });
  for (const x of m.piers || []) out.piers.push(at(x, -62));
  for (const [z, n] of m.mines || []) for (let i = 0; i < n; i++) { const w = M.wid(z) - 40; out.mines.push({ x: M.mid(z) + (i / (n - 1) * 2 - 1) * w + (i * 37 % 5 - 2) * 9, z: z + (i * 53 % 7 - 3) * 14 }); }
  if (st) for (const s of m.steps) { if (s.go) s.at = { x: M.mid(s.go[1]), z: s.go[1] }; for (const e of s.sea || []) e.ox = M.mid(e[2]); }
  out.start = { x: st ? M.mid(m.start[1]) : m.start[0], z: m.start[1] };
  return out;
}
