import { buildIndex, searchIndex, type Index } from '../search/engine.ts';
import type { Food, FoodHit } from './types.ts';

export interface FoodSearchIndex { index: Index; byId: Map<string, Food> }

/** Extra everyday bilingual search synonyms for USDA comfort foods and phrased entries. */
function extraTerms(f: Food): string {
  const out: string[] = [];
  const en = f.en.toLowerCase();
  const hr = (f.hr ?? '').toLowerCase();
  if (/french fried|french fries/i.test(en) || /pomfrit/i.test(hr)) out.push('fries french fries chips pomfrit krumpirici przeni krumpirici');
  if (/fried cheese|breaded cheese|mozzarella sticks/i.test(en) || /pohani sir|mozzarella/i.test(hr)) out.push('fried cheese breaded cheese pohani sir panirani sir przena mozzarella pohanci mozzarella sticks');
  if (/sweet potato/i.test(en) || /batat/i.test(hr)) out.push('sweet potato fries yam fries pomfrit od batata peceni batat batat krumpirici');
  if (/hash brown|croquette/i.test(en) || /popecci|kroketi/i.test(hr)) out.push('hashbrowns hash browns popecci od krumpira kroketi kroketi od krumpira rosti rösti potato croquettes');
  if (/onion rings/i.test(en) || /kolutici luka/i.test(hr)) out.push('onion rings kolutici luka pohani kolutici luka pohani luk przeni luk');
  if (/pizza/i.test(en) || /pizza/i.test(hr)) out.push('cheese pizza pizza margherita margarita pizza sa sirom sir pizza');
  if (/grilled cheese|toastie/i.test(en) || /tost sa sirom|sendvic/i.test(hr)) out.push('grilled cheese cheese toastie tost tost sa sirom topli sendvic sirni tost cheese sandwich');
  if (/burek/i.test(en) || /burek/i.test(hr)) out.push('cheese burek burek sa sirom sirnica pita sa sirom cheese pastry burek');
  if (/macaroni and cheese|mac & cheese/i.test(en) || /makaroni sa sirom/i.test(hr)) out.push('mac and cheese mac cheese macaroni and cheese makaroni sa sirom tjestenina sa sirom');
  if (/quesadilla/i.test(en) || /quesadilla/i.test(hr)) out.push('cheese quesadilla quesadilla sa sirom kesadilja');
  if (/nachos/i.test(en) || /nachos/i.test(hr)) out.push('nachos with cheese nachos nachosi sa sirom nachosi tortilja cips sa sirom');
  if (/veggie burger|soyburger/i.test(en) || /veggie burger/i.test(hr)) out.push('veggie burger vege burger biljni burger veganski burger hamburger burger pljeskavica');
  if (/falafel/i.test(en) || /falafel/i.test(hr)) out.push('falafel falafl slanutak popecci od slanutka');
  if (/eggs?, scrambled/i.test(en) || /kajgana/i.test(hr)) out.push('scrambled eggs kajgana');
  if (/vindi|vindija|iso sport/i.test(en) || /vindi|vindija|sokić|sokic|iso sport/i.test(hr)) out.push('vindija vindi sok sokic sokić juice tetrapak tetra pak vocni sok voćni sok vindi sok');
  if (/jogobella/i.test(en) || /jogobella/i.test(hr)) out.push('jogobella jogobela zott vocni jogurt voćni jogurt fruit yogurt');
  if (/dukat|zbregov|'z bregov|posni sir|dukatela|zdenka|monte/i.test(en) || /dukat|zbregov|'z bregov|posni sir|dukatela|zdenka|monte/i.test(hr)) out.push('dukat vindija zbregov z bregov jogurt tekuci jogurt tekući jogurt posni sir svjezi sir svježi sir dukatela mliječni namaz zdenka topljeni sir monte desert cokoladno mlijeko čokoladno mlijeko');
  if (/strukli|štrukli|klipic|klipić|strudla|štrudla|krafna|satars|sataraš/i.test(en) || /strukli|štrukli|klipic|klipić|strudla|štrudla|krafna|satars|sataraš/i.test(hr)) out.push('strukli štrukli zagorski strukli zagorski štrukli klipic klipić varazdinski varaždinski pekarski klipic savijaca savijača strudla štrudla strudla od sira strudla od jabuka krafna krafne sataras sataraš dinstana paprika');
  if (/cokolino|čokolino|domacica|domaćica|napolitanke|bajadera|bananko|zivotinjsko|životinjsko|lino lada|cedevita|cipi cips|čipi čips|smoki|ajvar/i.test(en) || /cokolino|čokolino|domacica|domaćica|napolitanke|bajadera|bananko|zivotinjsko|životinjsko|lino lada|cedevita|cipi cips|čipi čips|smoki|ajvar/i.test(hr)) out.push('cokolino čokolino podravka cokolino domacica domaćica kras kraš keks cajno pecivo čajno pecivo napolitanke vafli bajadera nougat bananko bananica zivotinjsko carstvo životinjsko carstvo lino lada lješnjak namaz cedevita sok cedevita naranca limun cipi cips čipi čips franck slani cips smoki kikiriki flips stark štark ajvar podravka ajvar blagi ajvar');
  if (/sports factory|protein iced coffee/i.test(en) || /sports factory|protein iced coffee/i.test(hr)) out.push('sports factory protein iced coffee iced coffee caramel coffee protein kava ledena kava muller muller whey protein shake');
  if (/mogador|dobra zobena|dobra ovsena/i.test(en) || /mogador|dobra zobena|dobra ovsena/i.test(hr)) out.push('mogador dobra zobena kasa dobra zobena kaša dobra ovsena kasa zobena kaša zobena kasa instant zobena kasa oatmeal porridge dorucak doručak pahuljice');
  if (/jana ice tea/i.test(en) || /jana ice tea/i.test(hr)) out.push('jana ice tea breskva peach ledeni caj ledeni čaj caj sok pice piće jamnica');
  if (/merci/i.test(en) || /merci/i.test(hr)) out.push('merci storck finest selection chocolates cokolada čokolada cokoladice čokoladice praline slatkis slatkiš');
  if (/cappuccino 3 in 1|cappuccino 3 u 1/i.test(en) || /cappuccino 3 u 1/i.test(hr)) out.push('cappuccino capucino kapucino 3 in 1 3 u 1 3in1 3u1 nescafe franck instant kava coffee');
  return out.join(' ');
}

/** Index both names; the shared matcher folds diacritics (č/ć/š/ž/đ) and case, every token must match a word. */
export function buildFoodSearch(foods: Food[]): FoodSearchIndex {
  return {
    index: buildIndex(foods.map((f) => ({ id: f.id, group: 'foods' as const, title: f.en, terms: [f.hr ?? '', extraTerms(f)].filter(Boolean).join(' ') }))),
    byId: new Map(foods.map((f) => [f.id, f])),
  };
}

const PREFERENCE: Record<Food['source'], number> = { 'usda-foundation': 3, 'usda-sr': 2, off: 1 };
const fold = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Best matches first: higher score (treating Croatian name prefix equally to English title prefix), then Foundation > SR > products, then shorter (more basic) names. */
export function searchFoods(s: FoodSearchIndex, query: string, limit = 20): FoodHit[] {
  const hits = searchIndex(s.index, query, 400);
  const q = fold(query);
  const out: FoodHit[] = [];
  for (const h of hits) {
    const food = s.byId.get(h.entry.id);
    if (!food) continue;
    out.push({ food, score: h.score });
  }
  const starts = (f: Food) => (q.length > 0 && (fold(f.en).startsWith(q) || fold(f.hr ?? '').startsWith(q)) ? 1 : 0);
  out.sort((a, b) => starts(b.food) - starts(a.food) || PREFERENCE[b.food.source] - PREFERENCE[a.food.source] || b.score - a.score || a.food.en.length - b.food.en.length);
  return out.slice(0, limit);
}
