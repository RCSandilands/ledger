// Turns "2 eggs on toast and a latte" into foods and amounts, on the phone. Nothing typed here is sent anywhere.
import { fold, terms, match, score } from './food.js';
// names | food table code | grams of one | what one is called | how many when nobody says
const TABLE = `egg,boiled egg|12-940|50|egg
fried egg|12-944|50|egg
poached egg|12-943|50|egg
scrambled egg,egg scrambled|12-945|60|egg|2
omelette|12-946|120|2 egg omelette
cheese omelette|12-947|150|omelette
toast,white toast,slice of toast|11-1001|33|slice|2
wholemeal toast,brown toast|11-982|35|slice|2
bread,white bread|11-980|38|slice
brown bread|11-971|38|slice
wholemeal bread|11-981|38|slice
seeded bread,granary bread,granary|11-947|44|slice
sourdough,sourdough toast,sourdough bread|11-923|50|slice
roll,bread roll,white roll,bap,bun,barm,cob,morning roll|11-1006|60|roll
wholemeal roll,brown roll|11-986|60|roll
baguette,french stick|11-978|100|portion
ciabatta|11-969|80|roll
garlic bread|11-937|35|slice|3
naan,naan bread|11-973|130|naan
pitta,pitta bread|11-974|60|pitta
wrap,tortilla,tortilla wrap|11-925|60|wrap
bagel|11-970|90|bagel
croissant|11-988|60|croissant
crumpet|11-989|50|crumpet|2
english muffin|11-541|65|muffin
muffin,blueberry muffin|11-738|85|muffin
chocolate muffin|11-737|85|muffin
chapati,roti|11-987|55|chapati
pancake|11-959|60|pancake|2
waffle|11-1130|65|waffle
scone|11-958|50|scone
cheese scone|11-1112|50|scone
fruit scone|11-993|50|scone
potato scone,tattie scone|11-1113|50|scone
butter|17-685|10|thin spread
margarine,spread,flora|17-710|10|thin spread
jam,strawberry jam|17-073|15|spoonful
marmalade|17-078|15|spoonful
honey|17-050|15|spoonful
peanut butter|14-892|20|spoonful
chocolate spread,nutella|17-659|15|spoonful
marmite,yeast extract,vegemite|17-517|4|scrape
porridge|11-789|220|bowl
porridge oats,oats|11-788|40|bowl, dry
cornflakes,cereal|11-745|35|bowl
weetabix,wheat biscuit|11-773|19|biscuit|2
shredded wheat|11-775|22|biscuit|2
muesli|11-781|50|bowl
granola|11-939|50|bowl
milk,semi-skimmed milk,semi skimmed milk|12-313|200|glass
skimmed milk|12-307|200|glass
whole milk,full fat milk|12-596|200|glass
soya milk|12-523|200|glass
yogurt,yoghurt,natural yogurt|12-379|125|pot
fruit yogurt,strawberry yogurt|12-380|125|pot
greek yogurt,greek yoghurt|12-555|125|pot
quark|12-174|100|portion
cottage cheese|12-539|100|portion
cheese,cheddar,cheddar cheese|12-346|30|matchbox piece
light cheese,reduced fat cheese|12-548|30|matchbox piece
feta|12-525|40|portion
halloumi|12-496|60|portion
mozzarella|12-360|60|half a ball
parmesan|12-526|10|sprinkle
brie|12-344|30|portion
stilton,blue cheese|12-367|30|portion
soft cheese,cream cheese,philadelphia|12-537|30|portion
cream,single cream|12-332|30|splash
double cream|12-334|30|splash
custard|12-519|120|portion
ice cream|12-508|60|scoop|2
bacon,bacon rasher,rasher,back bacon|19-500|25|rasher|2
bacon medallion|19-499|25|medallion|2
sausage,pork sausage,banger|19-509|50|sausage|2
square sausage,lorne sausage,lorne|19-489|50|slice
veggie sausage,vegetarian sausage|15-658|50|sausage|2
black pudding|19-114|40|slice
haggis|19-132|120|portion
ham|19-496|25|slice|2
salami,pepperoni|19-517|5|slice|5
chorizo|19-516|30|portion
chicken,chicken breast,grilled chicken,chicken fillet|18-323|130|breast
roast chicken|18-331|130|portion
chicken thigh|18-319|70|thigh|2
chicken drumstick,drumstick|18-334|50|drumstick|2
turkey|18-359|120|portion
steak,rump steak|18-474|170|steak
sirloin,sirloin steak|18-070|170|steak
mince,beef mince|18-507|120|portion
roast beef,beef|18-062|100|portion
roast lamb,lamb|18-131|100|portion
lamb chop|18-124|70|chop|2
pork chop,pork|18-534|120|chop
burger,beef burger,beefburger|19-554|215|burger in a bun
cheeseburger|19-545|120|cheeseburger
big mac|19-493|215|Big Mac
doner,doner kebab,kebab,donner kebab|19-526|350|kebab
salmon,salmon fillet|16-359|130|fillet
smoked salmon|16-412|50|portion
tuna,tuna in brine,tin of tuna|16-416|102|small tin, drained
cod,cod fillet|16-373|130|fillet
battered cod,battered fish,fish supper|16-427|200|fish
fish finger|16-405|28|fish finger|3
mackerel,smoked mackerel|16-414|75|fillet
prawn,king prawn|16-389|10|prawn|8
scampi|16-409|15|piece|10
bean,baked bean|13-532|200|half a tin
kidney bean|13-660|120|half a tin
chickpea|13-670|120|half a tin
lentil|13-658|120|portion
tofu|13-570|120|portion
falafel|15-795|25|falafel|4
houmous,hummus|13-556|40|2 spoonfuls
quorn,quorn mince|13-574|100|portion
rice,white rice,boiled rice|11-864|180|portion, cooked
basmati rice|11-860|180|portion, cooked
egg fried rice,fried rice|11-444|270|tub
brown rice|11-869|180|portion, cooked
pilau rice|11-968|180|portion
pasta|11-1129|180|portion, cooked
spaghetti|11-722|180|portion, cooked
noodle,egg noodle|11-724|180|portion, cooked
couscous|11-902|150|portion, cooked
potato,boiled potato,tattie,tatty|13-490|60|potato|3
new potato|13-495|40|new potato|4
jacket potato,baked potato|13-491|180|potato
mash,mashed potato|13-553|180|portion
roast potato,roastie|13-534|65|roast potato|3
chips,oven chips|13-487|165|portion
chip shop chips|13-485|240|bag
fries,french fries|13-486|110|medium fries
wedges,potato wedges|13-483|165|portion
sweet potato fries,sweet potato wedges,sweet potato chips|13-647|120|portion
sweet potato|13-672|150|sweet potato
broccoli|13-504|80|portion
carrot|13-496|80|carrot
pea,garden pea|13-536|80|portion
sweetcorn|13-529|80|portion
green bean|13-514|80|portion
cauliflower|13-512|80|portion
cauliflower cheese|15-637|200|portion
sprout,brussels sprout|13-177|10|sprout|8
cabbage|13-511|80|portion
spinach|13-521|40|handful
mushroom|13-505|80|portion
onion|13-499|60|half an onion
pepper,red pepper|13-317|80|half a pepper
green pepper|13-318|80|half a pepper
tomato|13-517|80|tomato
cherry tomato|13-519|15|cherry tomato|5
cucumber|13-523|50|chunk
lettuce,salad leaves|13-520|40|handful
rocket|13-522|20|handful
salad,side salad,green salad|15-648|100|bowl
greek salad|15-871|200|bowl
coleslaw|15-635|50|spoonful
avocado|14-386|140|avocado|0.5
courgette|13-627|80|portion
beetroot|13-633|40|portion
banana|14-318|100|banana
apple|14-319|120|apple
orange|14-327|150|orange
clementine,satsuma,tangerine,mandarin|14-327|60|clementine
pear|14-321|140|pear
peach,nectarine|14-299|130|peach
plum|14-372|55|plum
kiwi,kiwi fruit|14-371|60|kiwi
grape|14-350|80|handful
strawberry|14-324|80|handful
blueberry|14-325|80|handful
raspberry|14-375|80|handful
berry,mixed berry|14-375|80|handful
mango|14-378|80|portion
pineapple|14-376|80|portion
cherry|14-382|80|handful
raisin|14-393|30|small handful
sultana|14-263|30|small handful
almond|14-896|28|small handful
cashew|14-811|28|small handful
peanut|14-834|28|small handful
walnut|14-879|28|small handful
nut,mixed nut|14-880|28|small handful
crisps,packet of crisps,bag of crisps|17-671|25|bag
popcorn|17-692|25|bag
tortilla chips,nachos,doritos|17-644|30|handful
prawn cracker|11-1023|3|cracker|8
oatcake|11-823|10|oatcake|2
cream cracker,cracker|11-820|8|cracker|2
crispbread,ryvita|11-822|10|crispbread|2
biscuit,digestive,digestive biscuit|11-799|15|biscuit
chocolate digestive,chocolate biscuit|11-807|17|biscuit
cookie|11-816|25|cookie
custard cream,bourbon|11-813|12|biscuit
ginger nut,ginger biscuit|11-798|10|biscuit
flapjack|11-814|60|flapjack
brownie|11-1127|50|brownie
doughnut,donut,jam doughnut|11-849|75|doughnut
cake,victoria sponge,sponge cake|11-831|65|slice
chocolate cake|11-830|65|slice
fruit cake|11-829|60|slice
cheesecake|12-542|100|slice
apple crumble,crumble|11-1055|170|portion
mince pie|11-848|55|pie
chocolate,milk chocolate,dairy milk|17-648|25|4 to 6 squares
dark chocolate|17-491|20|2 squares
mars bar,mars|17-668|51|bar
marshmallow|17-114|5|marshmallow
sausage roll|19-468|100|sausage roll
pasty,cornish pasty|19-466|200|pasty
pork pie|19-467|75|small pork pie
scotch egg|19-518|113|scotch egg
quiche|12-936|140|slice
pie,steak pie,meat pie|18-506|230|pie
fish pie|16-410|300|portion
cottage pie,shepherds pie,shepherd's pie|19-494|300|portion
lasagne|19-523|350|portion
macaroni cheese,mac and cheese,macaroni and cheese|11-954|300|portion
spaghetti bolognese,spag bol,bolognese|19-628|400|plate
chilli con carne,chilli,chilli and rice|19-527|400|plate
chicken curry,curry,chicken tikka masala,tikka masala|19-296|250|portion
chicken korma,korma|19-565|250|portion
chow mein,chicken chow mein|19-321|350|portion
sweet and sour chicken|19-324|300|portion
stew,beef stew|19-473|300|bowl
soup,vegetable soup|17-712|300|bowl
tomato soup|17-636|300|bowl
chicken soup|17-695|300|bowl
lentil soup|17-698|300|bowl
mushroom soup|17-713|300|bowl
pizza,margherita,cheese pizza,margherita pizza|11-936|50|slice|4
pepperoni pizza,meat feast|11-1015|50|slice|4
yorkshire pudding,yorkie|11-960|30|small pudding
gravy|17-725|70|ladle
ketchup,tomato ketchup,red sauce|17-709|15|squeeze
brown sauce,hp sauce|17-678|15|squeeze
mayo,mayonnaise|17-654|15|spoonful
light mayo,light mayonnaise|17-679|15|spoonful
salad cream|17-703|15|spoonful
pesto|17-622|30|2 spoonfuls
soy sauce|17-721|10|splash
golden syrup,syrup|17-065|15|spoonful
mustard|17-364|5|teaspoon
salad dressing,dressing,vinaigrette|17-701|15|spoonful
olive oil,oil|17-038|11|tablespoon
sugar|17-063|4|teaspoon
tea,cup of tea,mug of tea,cuppa,brew|17-169|260|mug
black tea|17-165|260|mug
green tea,mint tea,peppermint tea,herbal tea,fruit tea|17-172|260|mug
coffee,white coffee,instant coffee|17-157|260|mug
black coffee,americano,espresso|17-833|200|cup
latte,cappuccino,flat white|17-632|300|cup
hot chocolate|17-790|260|mug
cola,coke,pepsi|17-175|330|can
diet cola,diet coke,coke zero,pepsi max,diet pepsi|17-505|330|can
tonic water,tonic|17-736|150|small can
lemonade|17-179|330|can
energy drink,red bull,monster|17-672|250|can
squash,diluting juice,cordial|17-846|250|glass
orange juice,oj|14-329|150|small glass
apple juice|14-331|150|small glass
water,sparkling water,tap water|0|0|glass
beer,lager|17-749|568|pint
bitter,ale|17-506|568|pint
cider|17-222|568|pint
wine,red wine|17-752|175|medium glass
white wine|17-755|175|medium glass
rose,rose wine|17-754|175|medium glass
prosecco,champagne,fizz|17-755|125|flute
gin,vodka,whisky,rum,spirit,brandy|17-247|25|single measure`;
// In a recipe the same words mean the raw ingredient.
const RAW = `egg|12-937|50|egg
chicken,chicken breast,chicken fillet|18-290|150|breast
chicken thigh|18-289|80|thigh
mince,beef mince|18-469|500|pack
lean mince,lean beef mince|18-508|500|pack
salmon,salmon fillet|16-356|120|fillet
prawn,king prawn|16-387|150|pack
sausage,pork sausage|19-510|57|sausage
bacon,bacon rasher|19-497|30|rasher
rice,white rice|11-861|75|portion, dry
basmati rice|11-857|75|portion, dry
brown rice|11-868|75|portion, dry
pasta,spaghetti,penne,macaroni|11-716|75|portion, dry
noodle,egg noodle|11-719|60|nest
couscous|11-901|60|portion, dry
quinoa|14-843|60|portion, dry
potato|13-489|180|potato
sweet potato|13-463|200|sweet potato
oats,porridge oats|11-788|40|portion
onion,red onion|13-499|120|onion
carrot|13-496|80|carrot
pepper,red pepper|13-317|140|pepper
green pepper|13-318|140|pepper
courgette|13-627|200|courgette
leek|13-624|150|leek
aubergine|13-161|280|aubergine
avocado|14-386|140|avocado
garlic,garlic clove,clove of garlic|13-244|4|clove
ginger|13-890|5|thumbnail piece
chopped tomato,tinned tomato|13-530|400|tin
baked bean|13-532|415|tin
kidney bean|13-660|240|tin, drained
chickpea|13-670|240|tin, drained
butter|17-685|15|knob
flour,plain flour|11-886|15|tablespoon
sugar,caster sugar|17-063|4|teaspoon
milk|12-313|100|splash
cream,double cream|12-334|50|splash
coconut milk|14-889|400|tin
light coconut milk|14-890|400|tin
cheese,cheddar|12-346|50|handful, grated
curry paste|17-720|20|tablespoon
stock pot|17-680|28|stock pot
stock cube,vegetable stock cube,chicken stock cube,beef stock cube,veg stock cube,oxo cube|17-680|10|cube
stock,vegetable stock,chicken stock,beef stock,veg stock,fish stock,hot stock|17-681|250|cup, made up
red lentil,lentil,split red lentil|13-657|50|portion, dry
green lentil,brown lentil,puy lentil|13-089|50|portion, dry
tinned lentil,tinned green lentil|13-661|240|tin, drained
fusilli,pasta shape,lasagne sheet,linguine,tagliatelle,rigatoni,orzo|11-716|75|portion, dry
wholewheat pasta,wholemeal pasta,wholewheat spaghetti|11-718|75|portion, dry
arborio rice,risotto rice,long grain rice,jasmine rice,white rice|11-857|60|portion, dry
bulgur wheat,bulgur|11-904|60|portion, dry
yellow split pea,split pea|13-141|50|portion, dry
pea,garden pea,petits poi|13-527|80|portion
butter bean,tinned butter bean|13-559|240|tin, drained
cannellini bean,tinned cannellini bean,white bean|13-666|240|tin, drained
red kidney bean,black bean,tinned black bean,mixed bean,tinned mixed bean|13-660|240|tin, drained
tuna,tuna in water,tuna in spring water,tuna in brine,tuna chunk|16-416|102|tin, drained
sweetcorn,sweetcorn kernel|13-529|80|portion
tinned coconut milk|14-889|400|tin
tinned light coconut milk,reduced fat coconut milk|14-890|400|tin
yellow pepper,orange pepper|13-317|140|pepper
lemon,lemon juice,juice of lemon|14-277|40|lemon, juiced
lime,lime juice,juice of lime|14-279|25|lime, juiced
tomato puree,tomato paste|13-531|15|tablespoon
cornflour,corn flour|11-1045|10|tablespoon
self raising flour,self-raising flour|11-888|15|tablespoon
strong white flour,strong white bread flour,bread flour|11-887|15|tablespoon
wholemeal flour|11-889|15|tablespoon
gram flour|11-896|15|tablespoon
mustard,dijon mustard,english mustard|17-364|5|teaspoon
curry powder|13-876|3|teaspoon
garam masala|13-829|3|teaspoon
salt,pepper,black pepper,salt and pepper,salt and black pepper,sea salt,water,boiling water,cold water,hot water,cumin,ground cumin,cumin seed,paprika,smoked paprika,sweet paprika,ground coriander,coriander seed,turmeric,ground turmeric,cinnamon,ground cinnamon,cinnamon stick,oregano,dried oregano,thyme,dried thyme,mixed herb,dried mixed herb,bay leaf,bay leave,chilli powder,chilli flake,cayenne pepper,cayenne,nutmeg,ground ginger,five spice,rosemary,basil,dried basil,parsley,coriander,mint,chive,dill,sage,baking powder,bicarbonate of soda,vanilla extract,yeast,garlic powder,handful of coriander,handful of parsley,handful of basil,seasoning|0|0|`;
const one = w => w.length > 3 && !/(ss|us|is|ous|hips|ries|kes|ses)$/.test(w) && w.endsWith('s') ? w.replace(/ies$/, 'y').replace(/(tomat|potat)oes$/, '$1o').replace(/s$/, '') : w === 'fries' ? w : w.replace(/ies$/, 'y');
/** One spelling for a food's name: no accents, no plurals, no filler. */
export const plain = s => fold(s).replace(/&/g, ' and ').replace(/[^a-z0-9%' -]+/g, ' ').replace(/^(some|my|the|fresh|homemade|plain|of|a bit of|a little)\s+/g, '').trim().split(/\s+/).map(one).join(' ');
const load = t => new Map(t.split('\n').flatMap(l => { const [names, code, g, label, d] = l.split('|'); return names.split(',').map(n => [plain(n), { code, g: +g, label, d: +d || 1 }]); }));
export const WORDS = load(TABLE), RAWS = load(RAW);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: .5, 'half a': .5, 'half an': .5, couple: 2, 'a couple of': 2, 'couple of': 2, 'a few': 3, few: 3, quarter: .25, 'a quarter of': .25, double: 2 };
const FRAC = { '½': .5, '¼': .25, '¾': .75, '⅓': .33, '⅔': .67 };
const WEIGHT = { g: 1, gram: 1, grams: 1, gm: 1, kg: 1000, ml: 1, l: 1000, litre: 1000, litres: 1000, oz: 28.35, lb: 454, tsp: 5, teaspoon: 5, teaspoons: 5, tbsp: 15, tablespoon: 15, tablespoons: 15, pint: 568, pints: 568, handful: 30, handfuls: 30, knob: 10, splash: 30 };
const EACH = 'slices?|rashers?|bowls?|plates?|portions?|servings?|mugs?|cups?|glass(?:es)?|pots?|pieces?|scoops?|bags?|packets?|packs?|bars?|squares?|cans?|tins?|bottles?|cloves?|fillets?|spoonfuls?|spoons?|bunch(?:es)?|heads?|sticks?|shots?|measures?', SIZE = { small: .75, medium: 1, large: 1.3, big: 1.3, massive: 1.5, huge: 1.5, double: 2 };
const numWords = Object.keys(NUM).sort((a, b) => b.length - a.length).join('|');
/** Splits an amount from a name: "200g chicken", "2 slices of toast", "half a tin of beans", "banana x2". */
export function amount(t) {
  let n = null, g = null, each = '', size = 1, s = t.trim().toLowerCase().replace(/[½¼¾⅓⅔]/g, c => ' ' + FRAC[c] + ' ').replace(/(\d+)\s+(0\.\d+)/, (_, a, b) => +a + +b).replace(/(\d+)\s+(\d)\/(\d)/, (_, a, b, c) => +a + b / c).replace(/(\d)\/(\d)/, (_, a, b) => String(b === '0' ? 0 : a / b)).replace(/\s+/g, ' ').trim(), m;
  s = s.replace(/^(i had|i ate|had|ate|then|also|plus|and|with)\s+/, '');
  if (m = s.match(/^(.*\D)\s+x?\s?(\d+(?:\.\d+)?)\s?(g|grams?|kg|ml|oz)$/)) { return { ...amount(m[1]), g: m[2] * WEIGHT[m[3]], n: null }; }
  if (m = s.match(/^(.*\D)\s+x\s?(\d+)$/)) { return { ...amount(m[1]), n: +m[2] }; }
  if (m = s.match(/^(\d+(?:\.\d+)?)\s?x?\s*/)) { n = +m[1]; s = s.slice(m[0].length); } else if (m = s.match(new RegExp(`^(${numWords})\\s+`))) { n = NUM[m[1]]; s = s.slice(m[0].length); }
  if (m = s.match(/^(half|quarter)\s+(?:a |an |of )?/)) { n = (n || 1) * (m[1] === 'half' ? .5 : .25); s = s.slice(m[0].length); }
  if (m = s.match(/^(small|medium|large|big|massive|huge|double)\s+/)) { size = SIZE[m[1]]; s = s.slice(m[0].length); }
  if (m = s.match(new RegExp(`^(?:heaped |level )?(${Object.keys(WEIGHT).sort((a, b) => b.length - a.length).join('|')})\\b\\.?\\s*(?:of\\s+)?(?=\\S)`))) { g = (n ?? 1) * WEIGHT[m[1]]; n = null; s = s.slice(m[0].length); }
  else if (m = s.match(new RegExp(`^(${EACH})\\s+(?:of\\s+)?(?=\\S)`))) { each = m[1].replace(/(?<=ss)es$|s$/, x => m[1] === 'glass' ? x : ''); if (m[1] === 'glass') each = 'glass'; s = s.slice(m[0].length); }
  if (m = s.match(/^(small|medium|large|big)\s+/)) { size = SIZE[m[1]]; s = s.slice(m[0].length); }
  return { n, g, each, size, name: s.trim() };
}
const DRINK = /beer|lager|ale|bitter|cider/, TINS = { 'baked bean': 415, bean: 415, 'chopped tomato': 400, 'kidney bean': 240, chickpea: 240, tuna: 102 };
/** Grams of one, once a container is named. */
function per(w, name, each) {
  if (each === 'bottle') return /wine|prosecco|rose/.test(name) ? 750 : DRINK.test(name) ? 330 : /17-(175|505|179)/.test(w.code) ? 500 : w.g;
  if (each === 'can' || each === 'tin') return DRINK.test(name) ? 440 : TINS[name] || (/soup/.test(name) ? 400 : w.g);
  if (each === 'slice' && /pizza|toast|bread|cake|ham/.test(name)) return w.g; if (each === 'square' && /chocolate/.test(name)) return 7; if (each === 'slice' && /cheese|cheddar/.test(name)) return 20;
  if (each === 'bowl' && w.g < 60 && !/cereal|flakes|oat|muesli|granola/.test(name)) return 200;
  if (each === 'cup' && w.g < 120) return 120; return w.g;
}
const JOINED = [...WORDS.keys()].filter(k => / and | with | on /.test(k)), FULL = 'full english|full scottish|full breakfast|fry up|fry-up|cooked breakfast';
const COMBO = [[new RegExp(`\\b(?:a )?(?:${FULL})\\b`), '2 bacon, 2 sausage, fried egg, 130g baked beans, 60g mushrooms, tomato, 2 toast'], [/\bfish (?:and|&) chips\b/, 'battered cod, chip shop chips'], [/\b(?:sausages?|bangers) (?:and|&) mash\b/, '2 sausage, mash, gravy'], [/\b(?:pie|haggis) (?:and|&) chips\b/, null], [/\b(?:a )?blt\b/, '2 bacon, 2 slices of bread, lettuce, tomato, mayo'], [/\b(?:a )?gin (?:and|&) (?:slimline )?tonic\b/, 'gin, tonic'], [/\bcheese (?:and|&) onion crisps\b|\bsalt (?:and|&) vinegar crisps\b|\bready salted crisps\b/, 'crisps'], [/\b(?:a )?roast (?:chicken )?dinner\b/, 'roast chicken, 3 roast potatoes, carrot, broccoli, 1 yorkshire pudding, gravy']];
const HOLD = { sandwich: [2, 'bread'], sarnie: [2, 'bread'], butty: [2, 'bread'], toastie: [2, 'toast'], piece: [2, 'bread'], roll: [1, 'roll'], bap: [1, 'roll'], baguette: [1, 'baguette'], wrap: [1, 'wrap'], bagel: [1, 'bagel'], pitta: [1, 'pitta'] };
const FILL = { cheese: 40, cheddar: 40, chicken: 70, 'chicken breast': 70, tuna: 60, avocado: 50, houmous: 40, banana: 100, turkey: 60, beef: 60, 'roast beef': 60, coleslaw: 40, steak: 100, halloumi: 60 };
/** The text as separate things that were eaten, each with an amount. */
export function split(text, raw) {
  let t = ' ' + text.toLowerCase().replace(/[’`]/g, "'").replace(/\s*\n\s*/g, ' , ') + ' '; const out = [];
  if (!raw) for (const [re, to] of COMBO) if (to) t = t.replace(re, ` ${to} `);
  JOINED.forEach(k => { t = t.replace(new RegExp(`\\b${k}\\b`, 'g'), k.replace(/ /g, '_')); });
  if (raw) return text.split(/\n|;/).flatMap(l => /^\s*[\d½¼¾a-z].*,\s*\d/i.test(l) ? l.split(/,(?=\s*[\d½¼¾])/) : [l]).map(l => l.replace(/^\s*[-*•]\s*/, '').replace(/\(.*?\)/g, '').replace(/,.*$/, '').replace(/\b(finely|roughly|freshly|chopped(?! tomato)|diced|sliced|crushed|grated|peeled|skinless|boneless|to serve|optional)\b/gi, '').replace(/\s+/g, ' ').trim()).filter(Boolean).map(l => ({ text: l, ...amount(l) }));
  const push = s => { const x = s.replace(/_/g, ' ').trim(); if (x) out.push({ text: x, ...amount(x) }); };
  for (let seg of t.split(/,|;|\+| then | followed by | plus |(?<=\d\s?g [a-z ]+) (?=\d+\s?g )| and (?=(?:a|an|some|one|two|three|four|half|\d+)\b)/)) {
    seg = seg.trim(); if (!seg) continue; let bread = '', m = seg.match(/ on (white|brown|wholemeal|seeded|sourdough)(?: bread)?$/); if (m) { bread = m[1]; seg = seg.slice(0, -m[0].length); }
    const a = amount(seg), h = a.name.match(/^(.+?)\s+(sandwich|sarnie|butty|toastie|piece|roll|bap|baguette|wrap|bagel|pitta)(?:s|es|ies)?$/), whole = plain(a.name.replace(/_/g, ' '));
    if (h && !WORDS.has(whole)) {
      const [n, base] = HOLD[h[2]], k = a.n || 1, kind = bread ? bread === 'sourdough' ? 'sourdough' : `${bread} ${base}` : base; push(`${n * k} ${WORDS.has(plain(kind)) ? kind : base}`); if (/bread|roll|toast|baguette/.test(base)) out.push({ text: 'butter', n: k, g: null, each: '', size: 1, name: 'butter' });
      h[1].split(/\s+and\s+|\s*&\s*|\s+/).length && fillings(h[1]).forEach(f => { const g = FILL[plain(f)]; out.push({ text: f, n: g ? null : null, g: g ? g * k : null, each: '', size: 1, name: f, mul: k }); }); continue;
    }
    seg = seg.replace(/ on (?:\w+ )?toast$/, x => ` and ${x.slice(4)}`); if (bread) seg += ` and ${bread} bread`;
    seg.split(/ and | with | & /).forEach(push);
  }
  // Milk "in" a tea or coffee is already counted; on cereal it is a splash rather than a glass.
  return out.filter((x, i) => { const p = out.slice(0, i).map(y => plain(y.name)), m = /^(semi-skimmed |skimmed |whole )?milk$/.test(plain(x.name)) && x.n == null && x.g == null; if (m && /tea|coffee|latte/.test(p.at(-1) || '')) return false; if (m && p.some(y => /cereal|flake|weetabix|wheat|muesli|granola/.test(y))) x.g = 125; return true; });
}
const fillings = s => s.replace(/_/g, ' ').split(/\s+and\s+|\s*&\s*/).flatMap(f => WORDS.has(plain(f)) || !/ /.test(f) ? [f] : /\bmayo$/.test(f) ? [f.replace(/\s*mayo$/, ''), 'mayo'] : [f]).filter(Boolean);
/** An ingredient as bought: "dried spaghetti" is spaghetti and "frozen peas" are peas, but cooked rice stays cooked. */
const rawWord = n => { if (/^(cooked|leftover|boiled)\b/.test(n)) return WORDS.get(n) || WORDS.get(n.replace(/^\S+ /, '')); const t = n.replace(/\b(of|in (?:spring )?water|in brine|drained|rinsed|heaped|level|pinch|bunch|sprig|good|unsalted|salted|beaten|softened|melted|toasted|cubed|large|small|ripe|extra virgin|organic|free range|free-range|british)\b/g, ' ').replace(/\s+/g, ' ').trim(), u = t.replace(/\b(dried|dry|uncooked|raw|frozen|fresh)\b/g, ' ').replace(/\s+/g, ' ').trim(); for (const k of [n, t, u, u.replace(/^(tinned|canned) /, '')]) if (RAWS.has(k)) return RAWS.get(k); return WORDS.get(n) ? null : WORDS.get(u); };
/** What a word stands for: the person's own corrections, then their own foods, then the word list, then a search. */
export function resolve(item, { map, list, own = [], words = {}, raw }) {
  const name = plain(item.name), w = (raw && rawWord(name)) || WORDS.get(name), learnt = !raw && words[name]; let f, each, d = 1, sure = true;
  if (w && w.code === '0') return { ...item, skip: true };
  if (learnt) { f = learnt.f; each = learnt.g; }
  else if (f = own.find(x => plain(x.name) === name)) each = f.sv?.g || 100;
  else if (w && map.get('g' + w.code)) { f = map.get('g' + w.code); f = { ...f, ...(!f.std && !raw && { name: item.name[0].toUpperCase() + item.name.slice(1) }), sv: { g: w.g, label: w.label } }; each = per(w, name, item.each); d = item.each ? 1 : w.d; }
  else { const T = terms(item.name); if (!T.length) return { ...item, f: null }; const best = list.filter(x => match(x.k, T)).map(x => [score(x.name, T) + (x.std ? 8 : 0), x]).sort((a, b) => b[0] - a[0])[0]; if (!best || !T.some(a => a.some(q => fold(best[1].name).startsWith(q)))) return { ...item, f: null }; f = best[1]; each = f.sv?.g || 100; sure = !!f.std; }
  /* A 400 g tin of beans is about 240 g once drained. */ if (raw && item.g >= 100 && w?.label === 'tin, drained' && /^(tinned|canned) /.test(name)) item = { ...item, g: item.g * (/tuna/.test(name) ? .7 : .6) };
  const g = item.g ?? (item.n ?? (d * (item.mul || 1))) * each * item.size; return { ...item, f, g: Math.max(1, Math.round(g)), one: { g: each, label: learnt ? learnt.label : w?.label || f.sv?.label }, sure };
}
