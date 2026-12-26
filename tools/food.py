"""Builds data/food/uk.bin, the offline shop product list, from an Open Food Facts export cut to the United Kingdom.
usage: python3 -I tools/food.py uk.tsv data/food/uk.bin
Open Food Facts data is under the Open Database Licence 1.0; so is the file this makes."""
import csv, gzip, html, re, sys, unicodedata, collections
src, out = sys.argv[1:3]; csv.field_size_limit(10**9)
SHOPS = [('T', r'tesco'), ('S', r'sainsbur'), ('A', r'\basda\b'), ('M', r'morrison'), ('D', r'\baldi\b'), ('L', r'\blidl\b'), ('W', r'waitrose'), ('K', r'\bm ?& ?s\b|marks ?(&|and) ?spencer|\bm and s\b'), ('C', r'\bco-?op(erative)?\b'), ('I', r'\biceland\b'), ('O', r'ocado'), ('B', r'\bboots\b'), ('H', r'holland ?(&|and) ?barrett'), ('N', r'home ?bargains|\bb ?& ?m\b'), ('F', r'farmfoods'), ('P', r'\bspar\b|one stop|premier stores')]
SHOPS = [(k, re.compile(v)) for k, v in SHOPS]
OWN = [('D', r'^(village bakery|everyday essentials|specially selected|brooklea|harvest morn|the fishmonger|ashfields|nature.?s pick|emporium|four seasons|bramwells|cowbelle|dairyfine|snackrite|the foodie market|inspired cuisine|plant menu|worldwide foods|holly lane|ready,? set.*cook|corale|gianni.?s|solesta|benton.?s|passions? deli|rivercote|acti ?leaf|slim well|earls grove|let.?s party|the deli|grandessa|oaklands farm|merevale|everyday essentials|harvest basket)\b'), ('L', r'^(deluxe|milbona|crownfield|birchwood( farm)?|vemondo|snackrite|snaktastic|newgate|simply|crivit|alesto|freeway|chef select|baresa|combino|kania|solevita|meadow fresh|oaklands|tower gate|harvest basket|bellarom|freshona|belbake|batts|vitasia|italiamo|ocean ?(sea|trader)|lighthouse bay|dulano|eridanous|j\.?d\.? gross|sol ?& ?mar|gelatelli|strathvale|warren ?& ?sons|dairy manor|valley spire|mcennedy|rowan hill|nixe|perlenbacher|mister choc|fin carré|favorina|sondey|braemoor|redmond.?s|hatherwood|bon gelati|deluxe)\b'), ('T', r'^(stockwell|grower.?s harvest|hearty food|creamfields|ms molly|redmere|rosedene|boswell|suntrail|nightingale|willow farm|eastman|butcher.?s choice|wicked kitchen|the grower.?s harvest|h\.?w\.? nevill|plant chef)\b'), ('S', r'^(taste the difference|so organic|j\.? ?james|hubbard|stamford street|mary ann.?s|be good to yourself|plant pioneers|greengrocer)\b'), ('A', r'^(extra special|farm stores|just essentials|smart price|chosen by you)\b'), ('M', r'^(the best|m savers|savers|nutmeg)$'), ('W', r'^(duchy|essential waitrose|no\.? ?1$)')]
OWN = [(k, re.compile(v)) for k, v in OWN]
W1252 = {'’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\u200b': '', '\u2009': ' ', '\u202f': ' ', 'œ': 'oe', 'Œ': 'OE', '™': '', '®': '', '©': '', '•': ' ', '\ufeff': '', '℮': ''}
def clean(s):
    s = html.unescape(html.unescape(s or ''))
    for a, b in W1252.items(): s = s.replace(a, b)
    s = unicodedata.normalize('NFC', s).encode('latin-1', 'ignore').decode('latin-1')
    return re.sub(r'\s+', ' ', re.sub(r'[\x00-\x1f\x7f-\x9f\t|]', ' ', s)).strip(' ,.-;:')
def cap(s):  # shouting or all-lower-case names read badly in a list
    letters = [c for c in s if c.isalpha()]
    if len(letters) > 3 and all(c.isupper() for c in letters): s = s.lower()
    return s[:1].upper() + s[1:]
UNITS = re.compile(r'(?:(?:\d+|half|two|1/2|1/4) )?(?:mini |small |medium |large |slim |thin )?(?:pack|packet|slice|bar|can|scoop|pot|bottle|bag|biscuit|teaspoon|tablespoon|tsp|tbsp|roll|cookie|fillet|burger|sausage|piece|steak|sachet|pie|bun|pizza|egg|wrap|sandwich|cake|rasher|pouch|stick|lolly|glass|bite|muffin|skewer|tub|tart|pancake|meal|square|bowl|bagel|ball|sweet|pudding|kebab|jar|cracker|flatbread|cup|crumpet|naan|pitta|croissant|crisp|chocolate|pastry|scone|doughnut|brownie|waffle|finger|nugget|capsule|tablet|oatcake|crispbread|cheese|triangle|portion|handful|thin|yogurt|fishcake|quiche|slab|segment|loaf|tin|carton)(?:s|es)?')
CANON = dict(tesco='Tesco', asda='Asda', aldi='Aldi', lidl='Lidl', waitrose='Waitrose', morrisons='Morrisons', sainsburys="Sainsbury's", coop='Co-op', spar='Spar', **{'m&s': 'M&S'})
def num(v):
    try: x = float(v)
    except (TypeError, ValueError): return None
    return x if 0 <= x < 1e5 else None
def ean(c):
    if not re.fullmatch(r'\d{8}|\d{12,14}', c): return None
    d = c.zfill(14); s = sum(int(x) * (3 if i % 2 == 0 else 1) for i, x in enumerate(d[:13]))
    return (10 - s % 10) % 10 == int(d[13])
def grams(q):
    m = re.search(r'(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grams?|ml|cl|l|litres?|ltr)\b', q.lower())
    if not m: return None, False
    u = m[3]; v = float(m[2].replace(',', '.')) * int(m[1] or 1) * (1000 if u in ('kg', 'l', 'litre', 'litres', 'ltr') else 10 if u == 'cl' else 1)
    return (v if 1 <= v <= 20000 else None), u in ('ml', 'cl', 'l', 'litre', 'litres', 'ltr')
f1 = lambda v: '' if v is None else ('%.*f' % (0 if v >= 100 else 1 if v >= 1 else 2, v)).rstrip('0').rstrip('.') if v < 100 else str(round(v))
why = collections.Counter(); rows = {}
for r in csv.DictReader(open(src, encoding='utf-8', newline=''), delimiter='\t', quoting=csv.QUOTE_NONE):
    code = r['code'].strip(); ok = ean(code)
    if ok is None or not ok: why['barcode'] += 1; continue
    name = cap(clean(r['product_name']) or clean(r['generic_name']))
    if len(name) < 3 or not re.search('[A-Za-z]{2}', name) or re.fullmatch(r'(?i)test|unknown|product', name): why['name'] += 1; continue
    kj = num(r['energy-kj_100g']) or num(r['energy_100g']); kcal = num(r['energy-kcal_100g'])
    if kcal is None and kj is not None: kcal = kj / 4.184
    if kcal is None: why['no energy'] += 1; continue
    fat, sat, carb, sug, fib, pro, salt, alc = (num(r[k + '_100g']) for k in ('fat', 'saturated-fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt', 'alcohol'))
    if None in (fat, carb, pro): why['no macros'] += 1; continue
    cats = r['categories_tags']; qty = clean(r['quantity'])[:24]; pack, liquid = grams(qty)
    drink = bool(re.search(r'en:beverages(,|$)', cats)) and not re.search(r'en:(teas|coffees|tea-bags|ground-coffees|instant-coffees|cocoa-and-its|dried-products|plant-based-foods,en:cereals)', cats) or (liquid and re.search(r'en:(beverages|milks|waters|sodas|juices|beers|wines|smoothies|squashes)', cats))
    est = 4 * carb + 4 * pro + 9 * fat + 2 * (fib or 0)
    if kj and num(r['energy-kcal_100g']) and abs(kcal - est) > max(25, .2 * est) and abs(kj / 4.184 - est) <= max(15, .12 * est): kcal = kj / 4.184
    if kcal > 905 or fat + carb + pro > 106 or (sat or 0) > fat * 1.02 + .3 or (sug or 0) > carb * 1.02 + .5: why['impossible'] += 1; continue
    polyol = 'polyol' in cats or re.search(r'(?i)gum|mint|sugar.?free|zero|keto|protein|low.?carb|diet', name); booze = alc or re.search(r'alcohol|beer|wine|spirit|cider|liqueur|gin|vodka|whisk', cats)
    if abs(kcal - est) > max(30, .28 * max(est, kcal)) and not ((polyol and kcal < est) or (booze and kcal > est)): why['energy does not add up'] += 1; continue
    if (salt or 0) > 45 and not re.search('salt|stock|season|bouillon|soy|sauce', name.lower() + cats): salt = None
    brand = cap(clean(r['brands'].split(',')[0]))[:40]; brand = re.sub(r'(?i)^(tesco|asda|aldi|lidl|waitrose|morrisons|sainsbury.?s|co-?op|m&s|spar)\b', lambda m: CANON.get(m[1].lower().replace("'", '').replace('-', ''), m[1]), brand); hay = ' '.join((r['stores'], r['brands'], r['brands_tags'].replace('-', ' '))).lower()
    shops = ''.join(k for k, p in SHOPS if p.search(hay)) or ''.join(dict.fromkeys(k for k, p in OWN if any(p.search(b.strip().lower()) for b in r['brands'].split(','))))
    if brand and name.lower().startswith(brand.lower() + ' ') and len(name) - len(brand) > 4: name = cap(name[len(brand):].strip(' -,'))
    sq = num(r['serving_quantity']); st = clean(r['serving_size'])
    if not sq or not 2 <= sq <= 1000: sq = None; st = ''
    m = re.match(r'(?i)^(?:per |a |approx\.? )?((?:\d+|1/2|half|one|two)?\s*[a-z][a-z \-]{2,18}?)\s*\(?\s*(?:about |approx\.? )?\d', st) if sq else None
    unit = re.sub(r'^(one|1|a)\s+', '', m[1].strip().lower()) if m and not re.search(r'(?i)\b(g|ml|portion size|serving|portion|per)\b|serv|port|average', m[1]) else ''
    if unit and not UNITS.fullmatch(unit): unit = ''
    veg = bool(re.search(r'en:(fresh-vegetables|fresh-fruits|frozen-vegetables|frozen-fruits|canned-vegetables|berries|canned-tomatoes|canned-legumes|salads,|leaf-vegetables)', cats)) and not re.search(r'(?i)potato|chips|dressing|coleslaw|pie|cake|jam|yog|meal|pasta|rice|soup', name)
    flags = ('d' if drink else '') + ('v' if veg else '')
    code = code.lstrip('0').zfill(8) if len(code.lstrip('0')) <= 8 else code.lstrip('0').zfill(12 if len(code) == 12 else 13)
    code = code.zfill(13) if len(code) > 8 else code
    score = min(num(r['unique_scans_n']) or 0, 60) * 2 + (45 if code.startswith('050') or code.startswith('50') else 0) + (30 if shops else 0) + (num(r['completeness']) or 0) * 5 + (1 if None not in (sat, sug, salt) else 0)
    row = (score, [code, name[:90], brand, qty, f1(sq), unit, f1(pack), str(round(kcal)), *map(f1, (fat, sat, carb, sug, fib, pro, salt)), shops, flags])
    if code not in rows or rows[code][0] < score: rows[code] = row
L = sorted(rows.values(), key=lambda x: (-x[0], x[1][1]))
seen, keep = set(), []
for s, r in L:  # the same thing entered under many barcodes only needs listing once per barcode, but exact doubles go
    keep.append('\t'.join(r))
text = '\n' + '\n'.join(keep) + '\n'; raw = text.encode('latin-1')
open(out, 'wb').write(gzip.compress(raw, 9, mtime=0))
import os
print(len(keep), 'products', len(raw) // 1024, 'KB,', os.path.getsize(out) // 1024, 'KB packed'); print(why); print(collections.Counter(c for _, r in L for c in r[15]).most_common()); print(sum(1 for _, r in L if r[4]), 'with serving', sum(1 for _, r in L if r[5]), 'unit'); print(collections.Counter(r[5] for _, r in L if r[5]).most_common(60))
print('\n'.join(keep[:40]))
