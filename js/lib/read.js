// Reading what someone shows Ledger: a till receipt, a body scan on a screen, or a recipe on a web page. Nothing here is sent anywhere.
import { perGram, known } from './cost.js';
/** Lines of text with their place in the picture, put back together the way they read across: a label and the figure beside it end up on one line. */
export function across(boxes) {
  const l = boxes.map(b => ({ ...b, m: b.y + b.h / 2 })).sort((a, b) => a.m - b.m), rows = [];
  for (const b of l) { const r = rows.find(x => Math.abs(x.m - b.m) < Math.min(x.h, b.h) * .55); if (r) { r.l.push(b); r.m = (r.m * (r.l.length - 1) + b.m) / r.l.length; } else rows.push({ m: b.m, h: b.h, l: [b] }); }
  return rows.sort((a, b) => a.m - b.m).map(r => r.l.sort((a, b) => a.x - b.x).map(b => b.t.trim()).join('  ')).join('\n');
}
/* ---------- what is it? ---------- */
export function kindOf(text) {
  const t = text.toLowerCase(); if (/skeletal muscle|body composition|fat mass|body fat/.test(t) && !/per 100|ingredients/.test(t)) return 'scan';
  if (/ingredients?\b|per 100 ?g|typical values|method\b|serves \d/.test(t)) return 'recipe'; if (/\b(total|balance due|to pay|amount due|clubcard|nectar|receipt)\b/.test(t) && (t.match(/\d+\.\d\d\b/g) || []).length > 1) return 'receipt';
  if (/^\s*https?:\/\/\S+\s*$/.test(t)) return 'link'; return '';
}
/* ---------- receipts ---------- */
const SHOPS = [['Tesco', /tesco|clubcard/], ['Sainsbury’s', /sainsbur|nectar/], ['Asda', /\basda\b/], ['Morrisons', /morrison/], ['Aldi', /\baldi\b/], ['Lidl', /\blidl\b/], ['Waitrose', /waitrose/], ['M&S', /marks ?(?:&|and) ?spencer|\bm ?& ?s\b/], ['Co-op', /\bco-?op\b/], ['Iceland', /\biceland\b/], ['Ocado', /\bocado\b/], ['Farmfoods', /farmfoods/], ['Costco', /costco/]];
const FOODS = [
  ['chicken', /ch(?:ic)?ke?n.{0,12}(?:br(?:ea)?st|fil)|ck?n br/], ['thigh', /ch(?:ic)?ke?n.{0,10}thi/], ['mince', /(?:beef|steak|lean|5%|12%).{0,14}mince/], ['turkey', /turk.{0,14}mince|turk.{0,12}(?:br(?:ea)?st|thi)/], ['salmon', /^(?!.*smoked).*salmon/], ['cod', /\bcod\b(?!.*(?:batter|bread|finger))/], ['prawns', /prawn(?!.*crack)/], ['steak', /(?:rump|sirloin|ribeye).{0,8}st(?:ea)?k|st(?:ea)?k.{0,8}(?:rump|sirloin)/], ['pork', /pork.{0,10}(?:loin|chop|steak)/], ['bacon', /\bbacon\b/], ['tuna', /\btuna\b(?!.*(?:sand|mayo))/],
  ['egg', /\beggs?\b(?!.*(?:noodle|plant|choc|creme))/], ['milk', /(?:semi|ss).{0,8}(?:milk|skim)|\bmilk\b(?!.*(?:choc|oat|almond|soy|coco|shake|whole))/], ['soyamilk', /soya.{0,8}(?:drink|milk)/], ['cheddar', /ched/], ['greek', /greek.{0,8}(?:yog|style)/], ['cottage', /cottage ch/], ['quark', /\bquark\b/], ['feta', /\bfeta\b/], ['halloumi', /halloumi/], ['mozz', /mozz?arella/], ['butter', /^(?!.*(?:peanut|nut|bean|squash|spread)).*\bbutter\b/], ['tofu', /\btofu\b/], ['houmous', /h(?:ou|u)mm?ous|hummus/],
  ['oats', /porridge oats|rolled oats|\boats\b(?!.*(?:bar|drink|milk|cake))/], ['bread', /wholemeal.{0,12}(?:br(?:ea)?d|loaf|med|thick)|(?:br(?:ea)?d|loaf).{0,10}w(?:hole)?meal/], ['rice', /basmati|long grain rice/], ['whitepasta', /\b(?:penne|fusilli|spaghetti|pasta)\b(?!.*(?:sauce|bake|salad|w(?:hole)?w))/], ['pasta', /w(?:hole)?w(?:heat)?.{0,8}(?:penne|fusilli|spaghetti|pasta)/], ['redlentil', /red (?:split )?lentil/], ['chickpeas', /chick ?peas?\b/], ['kidney', /kidney bean/], ['beans', /baked bean/], ['toms', /chop(?:ped)?.{0,4}tom|plum tom.{0,8}(?:tin|400)/], ['oil', /olive oil/], ['peanutbutter', /peanut butter/], ['honey', /\bhoney\b(?!.*(?:roast|nut|ham))/],
  ['banana', /\bbananas?\b/], ['apple', /\bapples?\b(?!.*(?:juice|pie|sauce|pine))/], ['blueberry', /blueberr/], ['strawberry', /strawberr(?!.*(?:yog|jam))/], ['berries', /(?:frozen|fzn|mixed).{0,8}berr/], ['grapes', /\bgrapes?\b/], ['avocado', /avocado/], ['potato', /(?:white|maris|baking|mash).{0,10}potato/], ['sweetpot', /sweet potato/], ['carrot', /\bcarrots?\b/], ['onion', /\b(?:brown )?onions?\b(?!.*(?:spring|ring|red))/], ['broccoli', /broccoli/], ['spinach', /spinach/], ['peas', /garden peas|frozen peas|petits pois/], ['mushroom', /mushroom(?!.*soup)/], ['tomato', /tomatoes?\b(?!.*(?:chop|tin|soup|sauce|puree|plum|cherry))/], ['cherry', /cherry.{0,6}tom/], ['courgette', /courgette/], ['pepper', /(?:mixed|red|sweet) peppers?\b/],
];
/** What a line on a receipt is, as an ingredient Ledger knows. */
export const foodOn = name => { const t = name.toLowerCase(); return FOODS.find(([, re]) => re.test(t))?.[0] || null; };
/** Grams printed in a product's name: 500G, 1.5KG, 2X400G, 4PT, 12 eggs. */
export function gramsOn(name, k) {
  const t = name.toLowerCase().replace(/,/g, '.'); let m; if ((m = /(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/.exec(t))) return m[1] * m[2] * (/^(kg|l)$/.test(m[3]) ? 1000 : 1);
  if ((m = /(\d+(?:\.\d+)?)\s*(kg|g|ml|l|ltr|litres?)\b/.exec(t))) return m[1] * (/^(g|ml)$/.test(m[2]) ? 1 : 1000); if ((m = /(\d)\s*(?:pt|pint)s?\b/.exec(t))) return m[1] * 568; if (k === 'egg' && (m = /\b(6|10|12|15|18|24)\b/.exec(t))) return m[1] * 57; return 0;
}
const MONEY = /(-?)\s*£?\s*(\d{1,3}[.,]\d{2})\s*(-?)\s*[A-Z*]?\s*$/;
export function readReceipt(text, today) {
  const l = text.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean), all = l.join('\n').toLowerCase(), items = []; let total = null, saw = 0, done = false, date = null, m;
  const num = s => +s.replace(',', '.'); if ((m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d|\d\d)\b/.exec(all))) { const y = m[3].length === 2 ? '20' + m[3] : m[3], d = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (+m[2] <= 12 && +m[1] <= 31 && (!today || d <= today && d > `${+today.slice(0, 4) - 1}`)) date = d; }
  l.forEach((s, i) => {
    const t = s.toLowerCase(), p = MONEY.exec(s);
    if (/^(?:sub ?-?total|total savings?|promotions?|savings?|discount|you saved|points|change|cash|card|visa|mastercard|debit|contactless|vat|coupon|voucher)/.test(t)) { if (/^sub ?-?total/.test(t) && p) saw = num(p[2]); return; }
    if (/^(?:order |grand |basket )?total\b|^(?:balance|amount) (?:due|to pay|paid)|^to pay\b/.test(t)) { let v = p ? num(p[2]) : (MONEY.exec(l[i + 1] || '') || [])[2]; if (typeof v === 'string') v = num(v); if (v > 0 && !done) { total = v; done = true; } return; }
    const w = /(\d+[.,]\d+)\s*kg\s*(?:@|x|at)\s*£?\s*(\d+[.,]\d\d)\s*(?:\/|per|a)?\s*kg/i.exec(s); if (w) { const it = MONEY.test(l[i - 1] || '') || !p ? items.at(-1) : null, kg = num(w[1]), rate = num(w[2]); if (it) { it.kg = rate; it.g = kg * 1000; } else if (p) items.push({ name: s.slice(0, w.index).trim() || l[i - 1] || '', v: num(p[2]), kg: rate, g: kg * 1000 }); return; }
    if (done || !p) return; if (p[1] || p[3]) { if (items.length) items.at(-1).v = Math.max(0, Math.round((items.at(-1).v - num(p[2])) * 100) / 100); return; }
    const name = s.slice(0, p.index).replace(/^\d+\s*x?\s+(?=[a-z])/i, '').replace(/[£*]+$/, '').trim(); if (/[a-z]{3}/i.test(name) && !/^(?:tel|store|www|clubcard|nectar|thank|date|time|auth|aid|loyalty)/i.test(name)) items.push({ name, v: num(p[2]), n: +(/^(\d+)\s*x?\s+[a-z]/i.exec(s)?.[1] || 1) });
  });
  const sum = Math.round(items.reduce((a, i) => a + i.v, 0) * 100) / 100; return { shop: SHOPS.find(([, re]) => re.test(all))?.[0] || '', date, total: total ?? (saw || (sum > 0 ? sum : null)), sure: total != null || !!saw, items };
}
/** Prices worth remembering from a receipt: { key: £ a kilo }. Anything far from the usual price has been misread, so it is left. */
export function learn(items, book, ing) {
  const out = {}; for (const i of items) { const k = foodOn(i.name); if (!k || !known(k) || !ing[k]) continue; const n = i.n > 1 && i.n < 20 ? i.n : 1, g = i.g || gramsOn(i.name, k) * n, p = i.kg || (g > 20 ? i.v / g * 1000 : 0), usual = perGram(k, book, null, ing[k].a) * 1000; if (p > usual * .33 && p < usual * 2.6) out[k] = Math.round(p * 100) / 100; } return out;
}
/* ---------- body scans ---------- */
const PARTS = [['smm', /skeletal muscle(?: mass)?/, 'kg', 10, 70], ['fatkg', /(?:body )?fat mass/, 'kg', 2, 120], ['fat', /body fat(?: percentage| ratio| %)?|fat (?:percentage|ratio)/, '%', 3, 65], ['bw', /(?:total )?body water/, 'kg|l', 15, 90], ['bmr', /bmr|basal metabolic(?: rate)?/, 'k?cal', 700, 3800], ['kg', /\bweight\b/, 'kg', 30, 250]];
const FIG = (s, unit) => { const m = new RegExp(`(\\d[\\d ,]*(?:\\.\\d+)?)\\s*(?:${unit})(?![a-z])`, 'i').exec(s); return m ? +m[1].replace(/[ ,]/g, '') : null; };
/** Figures from a picture of a body composition screen. The figure may sit beside its label, below it or above it. */
export function readScan(text) {
  const l = text.split(/\r?\n/).map(s => s.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').trim()).filter(Boolean), out = {}, used = new Set(), isLabel = s => PARTS.some(p => p[1].test(s.toLowerCase()));
  for (const [k, re, unit, lo, hi] of PARTS) for (let i = 0; i < l.length && out[k] == null; i++) { const m = re.exec(l[i].toLowerCase()); if (!m) continue; const after = l[i].slice(m.index + m[0].length), ok = v => v != null && v >= lo && v <= hi; let v = FIG(after, unit); if (ok(v)) { out[k] = v; continue; }
    for (const j of [i + 1, i + 2, i - 1]) { if (!l[j] || used.has(j) || isLabel(l[j]) || (j === i + 2 && isLabel(l[i + 1] || ''))) continue; v = FIG(l[j], unit); if (ok(v)) { out[k] = v; used.add(j); break; } } }
  if (out.fat == null && out.fatkg && out.kg) out.fat = Math.round(out.fatkg / out.kg * 1000) / 10; if (out.kg && out.smm > out.kg * .62) delete out.smm; return out;
}
/* ---------- recipes on the web ---------- */
const plain = s => { const t = String(s ?? '').replace(/<[^>]*>/g, ' '); return t.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => { const c = d ? +d : x ? parseInt(x, 16) : 0; return c ? c < 0x110000 ? String.fromCodePoint(c) : '' : { amp: '&', quot: '"', apos: '’', nbsp: ' ', lt: '<', gt: '>', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', rsquo: '’', lsquo: '‘', ndash: '–', mdash: ', ', eacute: 'é', egrave: 'è', ccedil: 'ç', ntilde: 'ñ' }[n.toLowerCase()] ?? ' '; }).replace(/\s+/g, ' ').trim(); };
const list = v => v == null ? [] : Array.isArray(v) ? v : [v], isRecipe = o => list(o?.['@type']).some(t => /(^|\/)recipe$/i.test(t));
const find = (o, deep = 0) => { if (!o || typeof o !== 'object' || deep > 8) return null; if (Array.isArray(o)) { for (const x of o) { const r = find(x, deep + 1); if (r) return r; } return null; } if (isRecipe(o)) return o; for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) { const r = find(o[k], deep + 1); if (r) return r; } return null; };
const steps = v => list(v).flatMap(s => typeof s === 'string' ? s.replace(/<\/(?:p|li)>|<br\s*\/?>/gi, '\n').split(/\n+/) : s?.itemListElement ? steps(s.itemListElement) : [s?.text || s?.name || '']).map(plain).filter(s => s.length > 3).map(s => s.replace(/^(?:step )?\d+[.):]\s+/i, ''));
const mins = v => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(v || ''); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; }, first = v => { const m = /\d+(?:[.,]\d+)?/.exec(String(v ?? '')); return m ? +m[0].replace(',', '.') : null; };
const once = l => [...new Set(l.map(plain))];
/** The recipe as it is laid out on the page: a list under "Ingredients", then what follows "Method". For sites that describe it poorly to search engines. */
export function readList(html) {
  const t = html.replace(/<(script|style|svg|noscript)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ''), heads = [...t.matchAll(/<(h[1-6]|strong|b|p|div|span)\b[^>]*>\s*(ingredients|method|directions|(?:cooking )?instructions|how to make it|preparation)\s*:?\s*<\/\1>/gi)].map(m => ({ at: m.index + m[0].length, from: m.index, lv: /^h/i.test(m[1]) ? +m[1][1] : 6, ing: /^ing/i.test(m[2]) }));
  for (let i = 0; i < heads.length; i++) {
    const a = heads[i], b = heads[i + 1]; if (!a.ing || !b || b.ing) continue;
    const l = once([...t.slice(a.at, b.from).matchAll(/<li\b[^>]*>([\s\S]*?)(?=<\/li>|<li\b|<\/ul>)/gi)].map(m => m[1])).filter(x => x.length > 1 && x.length < 200 && !/^(for the [^\d]*|.*:)$/i.test(x)); if (l.length < 2) continue;
    let how = t.slice(b.at); const end = [...how.matchAll(/<h([1-6])\b/gi)].find(m => +m[1] <= b.lv); how = how.slice(0, end ? end.index : 20000);
    const li = [...how.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m => m[1].replace(/<(h[1-6])\b[^>]*>[\s\S]*?<\/\1>/gi, '')), ps = [...how.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => m[1]);
    const n = /\b(?:serves|servings|makes)\b\D{0,14}(\d{1,2})\b/i.exec(plain(t)) || /class\s*=\s*["'][^"']*\bserv(?:es|ings)\b[^"']*["'][^>]*>\D{0,60}(\d{1,2})\b/i.exec(t);
    return { ingredients: l.slice(0, 60), steps: once(li.length ? li : ps).filter(x => x.length > 12).slice(0, 40), portions: n && +n[1] > 0 && +n[1] <= 50 ? +n[1] : null, name: plain(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(t)?.[1] || /property=["']og:title["'][^>]*content=["']([^"']*)/i.exec(t)?.[1] || '') };
  }
  return null;
}
const amounts = l => l.filter(x => /[\d½¼¾⅓⅔]/.test(x)).length;
/** The recipe a page describes for search engines, in the shape the photo reader gives. null when the page has none. */
export function readPage(html, url) {
  let r = null; for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) { let j; try { j = JSON.parse(m[1].replace(/^\s*<!--|-->\s*$|^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, '').replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } if ((r = find(j))) break; }
  const told = list(r?.recipeIngredient || r?.ingredients).map(plain).filter(Boolean), page = amounts(told) ? null : readList(html), use = page && (!told.length || amounts(page.ingredients)) ? page : null; if (!r && !use) return null; r ||= {}; const n = r.nutrition || {}, kj = /kj|kilojoule/i.test(String(n.calories)) && !/cal/i.test(String(n.calories)), cal = first(String(n.calories ?? '').replace(/(\d),(\d{3})/, '$1$2')), kcal = cal == null ? null : kj ? cal / 4.184 : cal, y = list(r.recipeYield).map(first).find(v => v > 0 && v <= 50) || null, sodium = first(n.sodiumContent), mg = /mg/i.test(String(n.sodiumContent));
  const per = [kcal, first(n.fatContent), first(n.saturatedFatContent), first(n.carbohydrateContent), first(n.sugarContent), first(n.fiberContent), first(n.proteinContent), sodium == null ? null : Math.round((mg ? sodium / 1000 : sodium) * 2.5 * 100) / 100];
  return { kind: 'recipe', name: plain(r.name || use?.name).slice(0, 70), portions: y || use?.portions || null, ingredients: use?.ingredients || told.slice(0, 60), steps: (l => l.length || !use ? l : use.steps)(steps(r.recipeInstructions).slice(0, 40)), nutrition: kcal > 0 ? { basis: 'portion', per } : null, mins: mins(r.totalTime) || mins(r.cookTime) + mins(r.prepTime), url, by: plain(list(r.author).map(a => a?.name || (typeof a === 'string' ? a : '')).filter(Boolean)[0] || '') };
}
