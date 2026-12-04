// Rule-based EN -> HR names for USDA food descriptions ("Apples, raw, with skin" -> "Jabuke, sirove, s korom").
// Only translates when EVERY comma segment is known (nothing is guessed); otherwise returns null (UI falls back to EN).
// Used only as a fallback for names without a reviewed entry in hr-names.json (source 'machine').

// head nouns: key (EN singular) | HR singular | HR plural ('-' = mass noun) | gender m/f/n
const HEADS = `
apple|jabuka|jabuke|f
apricot|marelica|marelice|f
avocado|avokado|-|m
banana|banana|banane|f
blackberry|kupina|kupine|f
blueberry|borovnica|borovnice|f
cherry|trešnja|trešnje|f
cranberry|brusnica|brusnice|f
currant|ribizl|ribizli|m
date|datulja|datulje|f
fig|smokva|smokve|f
grape|grožđe|-|n
grapefruit|grejp|grejpovi|m
guava|gvajava|gvajave|f
kiwifruit|kivi|-|m
lemon|limun|limuni|m
lime|limeta|limete|f
mango|mango|-|m
melon|dinja|dinje|f
cantaloupe|dinja|dinje|f
nectarine|nektarina|nektarine|f
orange|naranča|naranče|f
papaya|papaja|papaje|f
peach|breskva|breskve|f
pear|kruška|kruške|f
persimmon|kaki|-|m
pineapple|ananas|-|m
plum|šljiva|šljive|f
pomegranate|nar|-|m
raisin|grožđica|grožđice|f
raspberry|malina|maline|f
strawberry|jagoda|jagode|f
tangerine|mandarina|mandarine|f
watermelon|lubenica|lubenice|f
coconut|kokos|-|m
olive|maslina|masline|f
rhubarb|rabarbara|-|f
quince|dunja|dunje|f
artichoke|artičoka|artičoke|f
arugula|rukola|-|f
asparagus|šparoga|šparoge|f
beet|cikla|cikle|f
broccoli|brokula|-|f
brussels sprout|prokulica|prokulice|f
cabbage|kupus|-|m
carrot|mrkva|mrkve|f
cauliflower|cvjetača|-|f
celery|celer|-|m
chard|blitva|-|f
corn|kukuruz|-|m
cucumber|krastavac|krastavci|m
eggplant|patlidžan|patlidžani|m
endive|endivija|-|f
fennel|komorač|-|m
garlic|češnjak|-|m
ginger|đumbir|-|m
kale|kelj|-|m
kohlrabi|koraba|-|f
leek|poriluk|-|m
lettuce|salata|-|f
mushroom|gljiva|gljive|f
okra|bamija|-|f
onion|luk|-|m
parsnip|pastrnjak|-|m
parsley|peršin|-|m
pepper|paprika|paprike|f
potato|krumpir|krumpiri|m
pumpkin|bundeva|bundeve|f
radish|rotkvica|rotkvice|f
spinach|špinat|-|m
squash|tikva|tikve|f
sweet potato|batat|-|m
tomato|rajčica|rajčice|f
turnip|repa|-|f
zucchini|tikvica|tikvice|f
watercress|potočarka|-|f
bean|grah|-|m
chickpea|slanutak|-|m
lentil|leća|leće|f
pea|grašak|-|m
peanut|kikiriki|-|m
soybean|soja|-|f
tofu|tofu|-|m
tempeh|tempeh|-|m
hummus|humus|-|m
almond|badem|bademi|m
hazelnut|lješnjak|lješnjaci|m
walnut|orah|orasi|m
cashew nut|indijski orah|indijski orasi|m
pistachio nut|pistacija|pistacije|f
pecan|pekan orah|pekan orasi|m
chestnut|kesten|kesteni|m
flaxseed|laneno sjeme|-|n
sesame seed|sezam|-|m
sunflower seed kernel|sjemenke suncokreta|-|f
pumpkin and squash seed kernel|sjemenke bundeve|-|f
chia seed|sjemenke chije|-|f
hemp seed|sjemenke konoplje|-|f
rice|riža|-|f
oat|zob|-|f
barley|ječam|-|m
buckwheat|heljda|-|f
bulgur|bulgur|-|m
millet|proso|-|n
quinoa|kvinoja|-|f
rye|raž|-|f
wheat|pšenica|-|f
flour|brašno|-|n
bread|kruh|-|m
pasta|tjestenina|-|f
spaghetti|špageti|-|m
macaroni|makaroni|-|m
noodle|rezanci|-|m
cornmeal|kukuruzno brašno|-|n
couscous|kus-kus|-|m
milk|mlijeko|-|n
cheese|sir|-|m
yogurt|jogurt|-|m
egg|jaje|jaja|n
butter|maslac|-|m
cream|vrhnje|-|n
oil|ulje|-|n
honey|med|-|m
sugar|šećer|-|m
chocolate|čokolada|-|f
jam|džem|-|m
salt|sol|-|f
vinegar|ocat|-|m
tea|čaj|-|m
coffee|kava|-|f
water|voda|-|f
juice|sok|-|m
wine|vino|-|n
beer|pivo|-|n
sauerkraut|kiseli kupus|-|m
mustard|senf|-|m
tahini|tahini|-|m
miso|miso|-|m
seaweed|alge|-|f
wheat flour|pšenično brašno|-|n
corn flour|kukuruzno brašno|-|n
peanut butter|maslac od kikirikija|-|m
soymilk|sojino mlijeko|-|n
margarine|margarin|-|m
taro|taro|-|m
syrup|sirup|-|m
`;
// adjectives (m|f|n); '=' prefix means invariant phrase
const ADJ = `
raw|sirov|sirova|sirovo
cooked|kuhan|kuhana|kuhano
boiled|kuhan|kuhana|kuhano
baked|pečen|pečena|pečeno
roasted|pečen|pečena|pečeno
dry roasted|suho pečen|suho pečena|suho pečeno
oil roasted|pečen na ulju|pečena na ulju|pečeno na ulju
toasted|tostiran|tostirana|tostirano
fried|pržen|pržena|prženo
steamed|kuhan na pari|kuhana na pari|kuhano na pari
drained|ocijeđen|ocijeđena|ocijeđeno
dried|sušen|sušena|sušeno
dry|suh|suha|suho
canned|konzerviran|konzervirana|konzervirano
frozen|smrznut|smrznuta|smrznuto
fresh|svjež|svježa|svježe
whole|cijel|cijela|cijelo
ground|mljeven|mljevena|mljeveno
chopped|sjeckan|sjeckana|sjeckano
sliced|narezan|narezana|narezano
unsweetened|neslađen|neslađena|neslađeno
sweetened|zaslađen|zaslađena|zaslađeno
unsalted|nesoljen|nesoljena|nesoljeno
salted|soljen|soljena|soljeno
plain|običan|obična|obično
red|crven|crvena|crveno
green|zelen|zelena|zeleno
yellow|žut|žuta|žuto
white|bijel|bijela|bijelo
black|crn|crna|crno
brown|smeđ|smeđa|smeđe
purple|ljubičast|ljubičasta|ljubičasto
sweet|sladak|slatka|slatko
hot|ljut|ljuta|ljuto
long-grain|dugozrnat|dugozrnata|dugozrnato
medium-grain|srednjozrnat|srednjozrnata|srednjozrnato
short-grain|kratkozrnat|kratkozrnata|kratkozrnato
whole-wheat|od cjelovite pšenice|od cjelovite pšenice|od cjelovite pšenice
whole grain|cjelovit|cjelovita|cjelovito
lowfat|s malo masti|s malo masti|s malo masti
low fat|s malo masti|s malo masti|s malo masti
nonfat|bez masti|bez masti|bez masti
reduced fat|smanjene masnoće|smanjene masnoće|smanjene masnoće
skim|obran|obrana|obrano
unprepared|nepripremljen|nepripremljena|nepripremljeno
prepared|pripremljen|pripremljena|pripremljeno
unenriched|neobogaćen|neobogaćena|neobogaćeno
enriched|obogaćen|obogaćena|obogaćeno
fortified|obogaćen|obogaćena|obogaćeno
pasteurized|pasteriziran|pasterizirana|pasterizirano
organic|ekološki|ekološka|ekološko
mature seeds|zrelo sjeme|zrelo sjeme|zrelo sjeme
without salt|bez soli|bez soli|bez soli
with salt|sa soli|sa soli|sa soli
with salt added|sa dodanom soli|sa dodanom soli|sa dodanom soli
no salt added|bez dodane soli|bez dodane soli|bez dodane soli
without skin|bez kore|bez kore|bez kore
with skin|s korom|s korom|s korom
includes skin|s korom|s korom|s korom
without peel|bez kore|bez kore|bez kore
with peel|s korom|s korom|s korom
solids and liquids|s tekućinom|s tekućinom|s tekućinom
drained solids|ocijeđeno|ocijeđeno|ocijeđeno
olive|maslinov|maslinova|maslinovo
canola|repičin|repičina|repičino
flaxseed|laneni|lanena|laneno
sunflower|suncokretov|suncokretova|suncokretovo
sesame|sezamov|sezamova|sezamovo
coconut|kokosov|kokosova|kokosovo
peanut|kikirikijev|kikirikijeva|kikirikijevo
walnut|orahov|orahova|orahovo
soybean|sojin|sojina|sojino
corn|kukuruzni|kukuruzna|kukuruzno
palm|palmin|palmina|palmino
avocado|avokadov|avokadova|avokadovo
uncooked|nekuhan|nekuhana|nekuhano
sprouted|proklijao|proklijala|proklijalo
immature seeds|nezrelo sjeme|nezrelo sjeme|nezrelo sjeme
low sodium|s malo natrija|s malo natrija|s malo natrija
gluten-free|bez glutena|bez glutena|bez glutena
sulfured|sumporen|sumporena|sumporeno
flesh and skin|s korom|s korom|s korom
winter|zimski|zimska|zimsko
summer|ljetni|ljetna|ljetno
`;
const DROP = new Set(['all commercial varieties', 'year round average', 'all types', 'regular pack', 'regular', 'unheated', 'fluid', 'russet']);
const KEEP = new Set(['fuji', 'gala', 'granny smith', 'honeycrisp', 'golden delicious', 'red delicious', 'bartlett', 'medjool', 'deglet noor', 'navel', 'valencia', 'cheddar', 'gouda', 'feta', 'parmesan', 'mozzarella', 'ricotta', 'brie', 'edam', 'roma', 'cos or romaine']);
const SPECIAL = { 'cos or romaine': 'rimska' };

const heads = new Map();
for (const l of HEADS.trim().split('\n')) { const [k, s, p, g] = l.split('|'); heads.set(k, { s, p, g }); }
const adjs = new Map();
for (const l of ADJ.trim().split('\n')) { const [k, m, f, n] = l.split('|'); adjs.set(k, { m, f, n }); }

function plural(s) { return s; }
const lookupHead = (seg) => {
  const k = seg.toLowerCase();
  if (heads.has(k)) return { h: heads.get(k), pl: false };
  for (const suf of ['s', 'es']) if (k.endsWith(suf) && heads.has(k.slice(0, -suf.length))) return { h: heads.get(k.slice(0, -suf.length)), pl: true };
  if (k.endsWith('ies') && heads.has(k.slice(0, -3) + 'y')) return { h: heads.get(k.slice(0, -3) + 'y'), pl: true };
  return null;
};
function agree(a, g, pl) {
  // invariant phrases have identical forms; derive plural from f/m
  if (a.m === a.f && a.f === a.n) return a.n;
  if (!pl) return g === 'm' ? a.m : g === 'f' ? a.f : a.n;
  if (g === 'm') return a.m + 'i';
  if (g === 'f') return a.f.slice(0, -1) + 'e';
  return a.f;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function translateHr(en) {
  const segs = en.split(', ').map((s) => s.trim()).filter(Boolean);
  let i = 0;
  // "Nuts, almonds, ..." / "Seeds, flaxseed ..." / "Cereals, oats ..." / "Oil, olive": category word then real head
  const first = segs[0].toLowerCase();
  let headSeg = segs[0];
  let prefixOil = false;
  if ((first === 'nuts' || first === 'seeds') && segs[1]) { headSeg = segs[1]; i = 1; }
  else if (first === 'cereals' && segs[1] && /^oats?$/i.test(segs[1])) { headSeg = segs[1]; i = 1; }
  else if (first === 'oil') prefixOil = true;
  const found = lookupHead(headSeg.replace(/\s+\(.*\)$/, ''));
  if (!found) return null;
  const { h, pl } = found;
  const sing = !pl || h.p === '-';
  const head = sing ? h.s : h.p;
  const out = [];
  for (let j = i + 1; j < segs.length; j++) {
    const k = segs[j].toLowerCase();
    if (DROP.has(k)) continue;
    if (KEEP.has(k)) { out.push(SPECIAL[k] ?? segs[j]); continue; }
    const a = adjs.get(k);
    if (!a) return null;
    out.push(agree(a, h.g, !sing));
  }
  const dedup = out.filter((x, idx) => out.indexOf(x) === idx);
  return cap([head, ...dedup].join(', '));
}
