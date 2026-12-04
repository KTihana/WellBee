# Builds src/data/recipes/starter.json (the bundled starter recipes). Run: python3 scripts/recipes/build-starter.py
# Ingredients are price-foods.json ids (each maps to a food-database entry, so kcal and macros compute). 's' = pantry staple, assumed at home.
# DNA food rules: no dairy, no spinach / chard / beet greens / rhubarb / almonds / tahini / sweet potato / beetroot; lacto-ovo vegetarian only (eggs allowed).
import json, os
R = []
def r(id, minutes, servings, meal, en, hr, ings, en_steps, hr_steps):
    R.append({"id": id, "min": minutes, "servings": servings, "meal": meal, "en": {"name": en, "steps": en_steps}, "hr": {"name": hr, "steps": hr_steps},
              "ings": [[i[0], i[1], "s"] if len(i) > 2 else [i[0], i[1]] for i in ings]})
S = lambda p, g: (p, g, 's')

r("s-overnight-oats", 5, 1, "breakfast", "Overnight oats", "Zobene pahuljice preko noći",
  [("oats_rolled", 50), ("oat_milk", 150), ("chia", 10), ("banana", 100), ("walnuts", 15)],
  ["Stir oats, chia and oat drink in a jar.", "Chill overnight.", "Top with sliced banana and walnuts."],
  ["Promiješaj pahuljice, chiu i zobeno mlijeko u staklenci.", "Ostavi u hladnjaku preko noći.", "Dodaj narezanu bananu i orahe."])
r("s-banana-pancakes", 15, 2, "breakfast", "Banana oat pancakes", "Palačinke od banane i zobi",
  [("oats_rolled", 80), ("banana", 200), ("eggs_10", 110), S("rapeseed_oil", 5)],
  ["Blend oats, banana and eggs into a batter.", "Fry small pancakes in a little oil, 2 minutes a side."],
  ["Izmiksaj pahuljice, bananu i jaja u smjesu.", "Peci male palačinke na malo ulja, po 2 minute sa svake strane."])
r("s-scrambled-tofu", 15, 2, "breakfast", "Scrambled tofu", "Umućeni tofu",
  [("tofu_natural", 250), ("onion", 60), ("bell_pepper", 100), S("turmeric", 2), S("rapeseed_oil", 10), S("salt_iodised", 1)],
  ["Fry chopped onion and pepper in oil for 5 minutes.", "Crumble in the tofu with turmeric and salt.", "Cook 5 more minutes, stirring."],
  ["Propirji narezani luk i papriku na ulju 5 minuta.", "Dodaj izmrvljeni tofu, kurkumu i sol.", "Kuhaj još 5 minuta uz miješanje."])
r("s-berry-porridge", 10, 1, "breakfast", "Berry porridge", "Kaša od zobi i bobičastog voća",
  [("oats_rolled", 50), ("oat_milk", 200), ("frozen_blueberries", 80), ("chia", 5)],
  ["Simmer oats in oat drink for 5 minutes.", "Stir in the berries and chia."],
  ["Kuhaj pahuljice u zobenom mlijeku 5 minuta.", "Umiješaj bobice i chiu."])
r("s-egg-tomato-toast", 10, 1, "breakfast", "Egg and tomato on toast", "Jaje i rajčica na tostu",
  [("eggs_10", 110), ("tomato", 100), ("wholegrain_bread", 80), S("olive_oil_ev", 5)],
  ["Toast the bread.", "Fry the eggs in a little oil.", "Serve on toast with sliced tomato."],
  ["Prepeci kruh.", "Ispeci jaja na malo ulja.", "Poslužuj na kruhu s narezanom rajčicom."])
r("s-chia-pudding", 5, 1, "breakfast", "Strawberry chia pudding", "Chia puding s jagodama",
  [("chia", 30), ("oat_milk", 200), ("frozen_strawberries", 80)],
  ["Stir chia into the oat drink.", "Chill 2 hours or overnight.", "Top with thawed strawberries."],
  ["Umiješaj chiu u zobeno mlijeko.", "Ohladi 2 sata ili preko noći.", "Posluži s odmrznutim jagodama."])
r("s-avocado-toast", 5, 1, "breakfast", "Avocado seed toast", "Tost s avokadom i sjemenkama",
  [("wholegrain_bread", 80), ("avocado", 70), ("pumpkin_seeds", 10), ("lemon", 10)],
  ["Toast the bread.", "Mash the avocado with lemon juice and spread.", "Sprinkle with seeds."],
  ["Prepeci kruh.", "Zgnječi avokado s limunovim sokom i namaži.", "Pospi sjemenkama."])
r("s-pb-banana-toast", 5, 1, "breakfast", "Peanut butter banana toast", "Tost s kikiriki maslacem i bananom",
  [("rye_bread", 70), ("peanut_butter", 20), ("banana", 80)],
  ["Toast the bread.", "Spread peanut butter and top with banana slices."],
  ["Prepeci kruh.", "Namaži kikiriki maslac i složi kriške banane."])

r("s-red-lentil-soup", 30, 2, "lunch", "Red lentil soup", "Juha od crvene leće",
  [("lentils_red", 140), ("carrot", 200), ("onion", 120), ("canned_tomatoes", 200), S("olive_oil_ev", 15), S("cumin", 2), S("salt_iodised", 2)],
  ["Soften chopped onion and carrot in oil.", "Add lentils, tomatoes, cumin and 700 ml water.", "Simmer 20 minutes, then blend half."],
  ["Propirji narezani luk i mrkvu na ulju.", "Dodaj leću, rajčice, kumin i 700 ml vode.", "Kuhaj 20 minuta, pa izmiksaj pola."])
r("s-chickpea-stew", 25, 2, "dinner", "Chickpea tomato stew", "Varivo od slanutka i rajčice",
  [("chickpeas_canned", 400), ("passata", 300), ("onion", 100), ("garlic", 8), ("kale", 120), S("paprika_ground", 3), S("olive_oil_ev", 10)],
  ["Soften onion and garlic in oil.", "Add passata, paprika and chickpeas, simmer 10 minutes.", "Stir in chopped kale for the last 5 minutes."],
  ["Propirji luk i češnjak na ulju.", "Dodaj pasiranu rajčicu, papriku i slanutak, kuhaj 10 minuta.", "Zadnjih 5 minuta umiješaj nasjeckani kelj."])
r("s-tofu-stirfry", 20, 2, "dinner", "Tofu veggie stir-fry", "Tofu s povrćem iz woka",
  [("tofu_natural", 300), ("broccoli", 240), ("carrot", 160), ("ginger_root", 10), ("brown_rice", 140), S("soy_sauce", 20), S("rapeseed_oil", 10)],
  ["Cook the rice.", "Fry cubed tofu until golden, then add vegetables and ginger.", "Splash with soy sauce and serve over rice."],
  ["Skuhaj rižu.", "Ispeci kocke tofua do zlatne boje, dodaj povrće i đumbir.", "Prelij sojinim umakom i posluži na riži."])
r("s-chickpea-salad", 10, 2, "lunch", "Chickpea cucumber salad", "Salata od slanutka i krastavca",
  [("chickpeas_canned", 300), ("cucumber", 200), ("tomato", 200), ("onion", 40), ("parsley_fresh", 10), ("lemon", 30), S("olive_oil_ev", 20)],
  ["Chop the vegetables.", "Toss with chickpeas, lemon juice, oil and parsley."],
  ["Nasjeckaj povrće.", "Pomiješaj sa slanutkom, limunovim sokom, uljem i peršinom."])
r("s-lentil-bolognese", 35, 2, "dinner", "Lentil bolognese", "Bolognese od leće",
  [("lentils_green", 140), ("passata", 300), ("onion", 100), ("carrot", 120), ("garlic", 8), ("wholewheat_pasta", 160), S("olive_oil_ev", 10)],
  ["Simmer lentils in water for 20 minutes.", "Fry onion, carrot and garlic, add passata and lentils, cook 10 minutes.", "Serve over cooked pasta."],
  ["Kuhaj leću u vodi 20 minuta.", "Propirji luk, mrkvu i češnjak, dodaj pasiranu rajčicu i leću, kuhaj 10 minuta.", "Posluži na kuhanoj tjestenini."])
r("s-quinoa-arugula-bowl", 20, 2, "lunch", "Quinoa rocket bowl", "Zdjela s kvinojom i rikolom",
  [("quinoa", 140), ("arugula", 80), ("tomato", 160), ("chickpeas_canned", 200), ("avocado", 120), ("lemon", 30), S("olive_oil_ev", 15)],
  ["Cook the quinoa and let it cool a little.", "Top with rocket, tomato, chickpeas and avocado.", "Dress with lemon and oil."],
  ["Skuhaj kvinoju i malo je ohladi.", "Dodaj rikolu, rajčicu, slanutak i avokado.", "Začini limunom i uljem."])
r("s-veg-omelette", 12, 1, "lunch", "Mushroom pepper omelette", "Omlet s gljivama i paprikom",
  [("eggs_10", 165), ("mushrooms", 80), ("bell_pepper", 50), ("parsley_fresh", 5), S("rapeseed_oil", 5)],
  ["Fry sliced mushrooms and pepper for 4 minutes.", "Pour in the beaten eggs and cook until set.", "Fold and sprinkle with parsley."],
  ["Propirji narezane gljive i papriku 4 minute.", "Uspi razmućena jaja i peci dok se ne stegnu.", "Preklopi i pospi peršinom."])
r("s-bean-kale-soup", 30, 2, "dinner", "White bean and kale soup", "Juha od bijelog graha i kelja",
  [("white_beans_canned", 400), ("kale", 150), ("carrot", 150), ("onion", 100), S("olive_oil_ev", 10), S("salt_iodised", 2)],
  ["Soften onion and carrot in oil.", "Add beans and 600 ml water, simmer 15 minutes.", "Stir in chopped kale and cook 5 more minutes."],
  ["Propirji luk i mrkvu na ulju.", "Dodaj grah i 600 ml vode, kuhaj 15 minuta.", "Umiješaj nasjeckani kelj i kuhaj još 5 minuta."])
r("s-tempeh-rice-bowl", 25, 2, "dinner", "Tempeh rice bowl", "Zdjela s tempehom i rižom",
  [("tempeh", 240), ("brown_rice", 140), ("broccoli", 200), ("carrot", 120), S("soy_sauce", 20), S("rapeseed_oil", 10)],
  ["Cook the rice.", "Fry sliced tempeh until crisp, steam the vegetables.", "Serve together with soy sauce."],
  ["Skuhaj rižu.", "Ispeci narezani tempeh do hrskavosti, povrće skuhaj na pari.", "Posluži zajedno sa sojinim umakom."])
r("s-black-bean-bowl", 20, 2, "lunch", "Black bean rice bowl", "Zdjela s crnim grahom i rižom",
  [("black_beans", 300), ("brown_rice", 140), ("avocado", 120), ("tomato", 160), ("lemon", 30)],
  ["Cook the rice and warm the beans.", "Top with chopped tomato and avocado.", "Finish with lemon juice."],
  ["Skuhaj rižu i zagrij grah.", "Dodaj nasjeckanu rajčicu i avokado.", "Završi limunovim sokom."])
r("s-mushroom-barley", 40, 2, "dinner", "Mushroom barley risotto", "Rižoto od ječma i gljiva",
  [("barley", 160), ("mushrooms", 300), ("onion", 100), ("garlic", 8), ("parsley_fresh", 10), S("olive_oil_ev", 15)],
  ["Fry onion, garlic and mushrooms in oil.", "Add barley and 600 ml water, simmer 30 minutes.", "Stir in parsley."],
  ["Propirji luk, češnjak i gljive na ulju.", "Dodaj ječam i 600 ml vode, kuhaj 30 minuta.", "Umiješaj peršin."])
r("s-roasted-veg-hummus", 35, 2, "lunch", "Roasted veg and hummus plate", "Pečeno povrće s humusom",
  [("zucchini", 240), ("bell_pepper", 200), ("eggplant", 200), ("hummus", 120), ("wholegrain_bread", 100), S("olive_oil_ev", 20)],
  ["Roast the sliced vegetables with oil at 200 C for 25 minutes.", "Serve with hummus and bread."],
  ["Peci narezano povrće s uljem na 200 C 25 minuta.", "Posluži s humusom i kruhom."])
r("s-cauli-chickpea-curry", 30, 2, "dinner", "Cauliflower chickpea curry", "Curry od cvjetače i slanutka",
  [("cauliflower", 300), ("chickpeas_canned", 300), ("canned_tomatoes", 200), ("onion", 100), ("brown_rice", 120), S("curry_powder", 6), S("rapeseed_oil", 10)],
  ["Cook the rice.", "Fry onion with curry powder, add cauliflower, tomatoes and chickpeas.", "Simmer 15 minutes and serve over rice."],
  ["Skuhaj rižu.", "Propirji luk s curry začinom, dodaj cvjetaču, rajčice i slanutak.", "Kuhaj 15 minuta i posluži na riži."])
r("s-buckwheat-mushroom-egg", 25, 2, "lunch", "Buckwheat with mushrooms and egg", "Heljda s gljivama i jajem",
  [("buckwheat", 140), ("mushrooms", 240), ("eggs_10", 110), ("onion", 80), ("parsley_fresh", 10), S("rapeseed_oil", 10)],
  ["Cook the buckwheat.", "Fry onion and mushrooms, fry the eggs.", "Serve buckwheat topped with both and parsley."],
  ["Skuhaj heljdu.", "Propirji luk i gljive, ispeci jaja.", "Posluži heljdu s gljivama, jajem i peršinom."])
r("s-potato-egg-salad", 25, 2, "lunch", "Potato and egg salad", "Salata od krumpira i jaja",
  [("potato", 400), ("eggs_10", 110), ("cucumber", 160), ("onion", 40), S("apple_cider_vinegar", 15), S("olive_oil_ev", 15)],
  ["Boil potatoes and eggs.", "Slice with cucumber and onion.", "Dress with vinegar and oil."],
  ["Skuhaj krumpir i jaja.", "Nareži s krastavcem i lukom.", "Začini octom i uljem."])
r("s-zucchini-fritters", 25, 2, "dinner", "Zucchini fritters", "Lepinjice od tikvica",
  [("zucchini", 400), ("eggs_10", 110), ("wholewheat_flour", 80), ("parsley_fresh", 10), S("rapeseed_oil", 15), S("salt_iodised", 2)],
  ["Grate the zucchini and squeeze out the water.", "Mix with eggs, flour, parsley and salt.", "Fry spoonfuls in oil until golden."],
  ["Naribaj tikvice i iscijedi vodu.", "Pomiješaj s jajima, brašnom, peršinom i soli.", "Peci žlice smjese na ulju do zlatne boje."])
r("s-lentil-salad", 25, 2, "lunch", "Green lentil salad", "Salata od zelene leće",
  [("lentils_green", 160), ("carrot", 160), ("cucumber", 160), ("parsley_fresh", 10), ("lemon", 30), S("olive_oil_ev", 20)],
  ["Simmer the lentils 20 minutes and drain.", "Toss with grated carrot, cucumber, parsley, lemon and oil."],
  ["Kuhaj leću 20 minuta i ocijedi.", "Pomiješaj s naribanom mrkvom, krastavcem, peršinom, limunom i uljem."])
r("s-edamame-rice", 20, 2, "dinner", "Edamame veggie rice", "Riža s edamameom i povrćem",
  [("frozen_edamame", 200), ("frozen_broccoli", 200), ("brown_rice", 140), ("ginger_root", 10), S("soy_sauce", 20), S("rapeseed_oil", 10)],
  ["Cook the rice.", "Fry ginger, edamame and broccoli for 6 minutes.", "Stir through the rice with soy sauce."],
  ["Skuhaj rižu.", "Propirji đumbir, edamame i brokulu 6 minuta.", "Umiješaj u rižu sa sojinim umakom."])
r("s-tofu-tray-bake", 35, 2, "dinner", "Tofu veggie tray bake", "Tofu i povrće iz pećnice",
  [("tofu_natural", 300), ("bell_pepper", 200), ("zucchini", 200), ("onion", 80), S("paprika_ground", 3), S("olive_oil_ev", 20)],
  ["Cube the tofu and vegetables onto a tray.", "Toss with oil and paprika.", "Roast at 200 C for 25 minutes."],
  ["Složi kocke tofua i povrća na lim.", "Pomiješaj s uljem i paprikom.", "Peci na 200 C 25 minuta."])

r("s-hummus-carrots", 5, 1, "snack", "Hummus and carrot sticks", "Humus i štapići mrkve",
  [("hummus", 60), ("carrot", 120)], ["Cut the carrots into sticks and dip."], ["Nareži mrkvu na štapiće i umakaj."])
r("s-apple-pb", 3, 1, "snack", "Apple with peanut butter", "Jabuka s kikiriki maslacem",
  [("apple", 150), ("peanut_butter", 20)], ["Slice the apple and spread with peanut butter."], ["Nareži jabuku i namaži kikiriki maslacem."])
r("s-date-walnut-bites", 10, 4, "snack", "Date walnut bites", "Kuglice od datulja i oraha",
  [("dates", 120), ("walnuts", 60), ("oats_rolled", 40)], ["Blend all three into a sticky dough.", "Roll into 8 bites and chill."], ["Izmiksaj sve u ljepljivo tijesto.", "Oblikuj 8 kuglica i ohladi."])
r("s-roasted-chickpeas", 30, 2, "snack", "Crunchy roasted chickpeas", "Hrskavi pečeni slanutak",
  [("chickpeas_canned", 300), S("paprika_ground", 2), S("olive_oil_ev", 10), S("salt_iodised", 1)],
  ["Dry the chickpeas well and toss with oil, paprika and salt.", "Roast at 200 C for 25 minutes."],
  ["Dobro osuši slanutak i pomiješaj s uljem, paprikom i soli.", "Peci na 200 C 25 minuta."])
r("s-nice-cream", 5, 1, "snack", "Banana berry nice cream", "Sladoled od banane i bobica",
  [("banana", 150), ("frozen_strawberries", 80)], ["Blend frozen banana slices with the berries until creamy."], ["Izmiksaj smrznute kriške banane s bobicama do kremaste teksture."])

# --- whole-food plant-based set: no added oil, salt or sugar, no eggs or dairy; every name and step is original wording ---
r("s-berry-flax-bowl", 5, 1, "breakfast", "Berry flax breakfast bowl", "Zdjela bobica i lanenog sjemena",
  [("oats_rolled", 40), ("strawberries_fresh", 100), ("flaxseed_ground", 15), ("walnuts", 10), ("soy_milk_fortified", 150), S("cinnamon", 1)],
  ["Soak the oats in soy drink for 5 minutes.", "Top with sliced strawberries, flax, walnuts and a dusting of cinnamon."],
  ["Namoči pahuljice u sojinom mlijeku 5 minuta.", "Dodaj narezane jagode, lan, orahe i prstohvat cimeta."])
r("s-kale-bean-stew", 40, 2, "dinner", "Herby kale and white bean stew", "Varivo od kelja i bijelog graha s biljem",
  [("white_beans_canned", 400), ("kale", 150), ("carrot", 150), ("onion", 100), ("garlic", 8), S("oregano", 2), S("black_pepper", 1)],
  ["Simmer chopped onion, carrot and garlic in a splash of water for 8 minutes.", "Add rinsed beans, oregano and 400 ml water, simmer 15 minutes.", "Fold in the kale and cook until just tender. Finish with pepper."],
  ["Kuhaj nasjeckani luk, mrkvu i češnjak u malo vode 8 minuta.", "Dodaj isprani grah, origano i 400 ml vode, kuhaj 15 minuta.", "Umiješaj kelj i kuhaj dok ne omekša. Završi paprom."])
r("s-rocket-orange-salad", 10, 2, "lunch", "Rocket, orange and walnut salad", "Salata od rikole, naranče i oraha",
  [("arugula", 80), ("orange", 250), ("red_cabbage", 80), ("walnuts", 25), ("lemon", 20)],
  ["Peel and slice the oranges, shred the cabbage.", "Toss with rocket and lemon juice, then scatter the walnuts on top."],
  ["Oguli i nareži naranče, nasjeckaj kupus.", "Pomiješaj s rikolom i limunovim sokom, odozgo pospi orahe."])
r("s-black-bean-broccoli-bowl", 25, 2, "lunch", "Black bean broccoli rice bowl", "Zdjela s crnim grahom, brokulom i rižom",
  [("black_beans", 300), ("brown_rice", 140), ("broccoli", 240), ("lemon", 30), ("garlic", 6), S("cumin", 2)],
  ["Cook the rice. Steam the broccoli for 5 minutes.", "Warm the beans with crushed garlic and cumin.", "Pile everything into bowls and squeeze lemon over."],
  ["Skuhaj rižu. Brokulu kuhaj na pari 5 minuta.", "Zagrij grah sa zgnječenim češnjakom i kuminom.", "Sve složi u zdjele i prelij limunom."])
r("s-lentil-cabbage-soup", 35, 3, "dinner", "Lentil cabbage soup", "Juha od leće i kupusa",
  [("lentils_green", 180), ("white_cabbage", 300), ("kale", 100), ("carrot", 150), ("onion", 100), S("turmeric", 2), S("black_pepper", 1)],
  ["Simmer lentils, carrot and onion in 1 litre of water for 15 minutes.", "Add shredded cabbage and turmeric, cook 10 minutes.", "Stir in kale, simmer 3 minutes and season with pepper."],
  ["Kuhaj leću, mrkvu i luk u litri vode 15 minuta.", "Dodaj nasjeckani kupus i kurkumu, kuhaj 10 minuta.", "Umiješaj kelj, kuhaj 3 minute i začini paprom."])
r("s-turmeric-cauli-chickpeas", 35, 2, "dinner", "Turmeric cauliflower and chickpea tray", "Cvjetača i slanutak s kurkumom iz pećnice",
  [("cauliflower", 350), ("chickpeas_canned", 300), ("lemon", 30), ("parsley_fresh", 10), S("turmeric", 3), S("cumin", 2), S("paprika_ground", 2)],
  ["Toss cauliflower florets and drained chickpeas with the spices and a little water.", "Roast at 200 C for 30 minutes, turning once.", "Finish with lemon juice and parsley."],
  ["Pomiješaj ružice cvjetače i ocijeđeni slanutak sa začinima i malo vode.", "Peci na 200 C 30 minuta, jednom okreni.", "Završi limunovim sokom i peršinom."])
r("s-buckwheat-berry-porridge", 15, 1, "breakfast", "Buckwheat berry porridge", "Kaša od heljde i bobica",
  [("buckwheat", 70), ("frozen_blueberries", 100), ("flaxseed_ground", 15), ("apple", 100), S("cinnamon", 1)],
  ["Simmer buckwheat in 250 ml water for 10 minutes.", "Stir in grated apple, berries, flax and cinnamon."],
  ["Kuhaj heljdu u 250 ml vode 10 minuta.", "Umiješaj naribanu jabuku, bobice, lan i cimet."])
r("s-edamame-quinoa-salad", 25, 2, "lunch", "Edamame quinoa crunch salad", "Hrskava salata od edamamea i kvinoje",
  [("frozen_edamame", 150), ("broccoli", 150), ("quinoa", 120), ("red_cabbage", 100), ("pumpkin_seeds", 15), ("lemon", 25), ("parsley_fresh", 10)],
  ["Cook the quinoa and cool it. Steam edamame and broccoli for 4 minutes.", "Mix with shredded cabbage, parsley and lemon juice.", "Top with pumpkin seeds."],
  ["Skuhaj kvinoju i ohladi je. Edamame i brokulu kuhaj na pari 4 minute.", "Pomiješaj s nasjeckanim kupusom, peršinom i limunovim sokom.", "Odozgo pospi bučine sjemenke."])
r("s-barley-mushroom-kale", 45, 2, "dinner", "Barley mushroom and kale pot", "Lonac s ječmom, gljivama i keljom",
  [("barley", 140), ("mushrooms", 250), ("kale", 120), ("onion", 100), ("garlic", 8), S("basil_dried", 2), S("black_pepper", 1)],
  ["Cook onion, garlic and mushrooms in a dry pan with a splash of water until golden.", "Add barley, basil and 600 ml water, simmer 30 minutes.", "Stir in kale for the last 5 minutes."],
  ["Peci luk, češnjak i gljive u suhoj tavi uz malo vode dok ne porumene.", "Dodaj ječam, bosiljak i 600 ml vode, kuhaj 30 minuta.", "Zadnjih 5 minuta umiješaj kelj."])
r("s-carrot-ginger-dahl", 30, 3, "dinner", "Carrot ginger red dahl", "Dahl od crvene leće, mrkve i đumbira",
  [("lentils_red", 180), ("carrot", 250), ("ginger_root", 15), ("onion", 100), ("brown_rice", 150), S("turmeric", 2), S("curry_powder", 4)],
  ["Cook the rice.", "Simmer lentils, grated carrot, onion, ginger and spices in 700 ml water for 20 minutes.", "Beat smooth with a spoon and serve over rice."],
  ["Skuhaj rižu.", "Kuhaj leću, naribanu mrkvu, luk, đumbir i začine u 700 ml vode 20 minuta.", "Izmuti žlicom i posluži na riži."])
r("s-cabbage-bean-slaw", 15, 2, "lunch", "Crunchy cabbage and bean slaw", "Hrskava salata od kupusa i graha",
  [("white_beans_canned", 250), ("white_cabbage", 250), ("carrot", 100), ("apple", 100), ("sunflower_seeds", 20), ("parsley_fresh", 10), S("apple_cider_vinegar", 15)],
  ["Shred the cabbage, carrot and apple.", "Mix with rinsed beans, vinegar and parsley.", "Scatter sunflower seeds on top."],
  ["Nasjeckaj kupus, mrkvu i jabuku.", "Pomiješaj s ispranim grahom, octom i peršinom.", "Odozgo pospi sjemenke suncokreta."])
r("s-strawberry-chia-jar", 5, 1, "breakfast", "Strawberry oat chia jar", "Staklenka s jagodama, zobi i chijom",
  [("chia", 25), ("soy_milk_fortified", 200), ("frozen_strawberries", 100), ("oats_rolled", 30)],
  ["Stir chia and oats into the soy drink.", "Layer with the strawberries and chill overnight."],
  ["Umiješaj chiu i pahuljice u sojino mlijeko.", "Složi slojeve s jagodama i ohladi preko noći."])
r("s-brussels-chickpea-bowl", 30, 2, "dinner", "Brussels sprout chickpea bowl", "Zdjela s prokulicama i slanutkom",
  [("brussels_sprouts", 300), ("chickpeas_canned", 250), ("quinoa", 120), ("lemon", 30), ("walnuts", 20)],
  ["Cook the quinoa. Halve the sprouts and roast at 200 C for 20 minutes.", "Warm the chickpeas in a little water.", "Combine, squeeze lemon over and add chopped walnuts."],
  ["Skuhaj kvinoju. Prepolovi prokulice i peci na 200 C 20 minuta.", "Zagrij slanutak u malo vode.", "Sve spoji, prelij limunom i dodaj nasjeckane orahe."])
r("s-tofu-mushroom-rocket", 15, 2, "lunch", "Tofu mushroom scramble with rocket", "Tofu s gljivama i rikolom",
  [("tofu_natural", 250), ("mushrooms", 150), ("onion", 60), ("arugula", 60), S("turmeric", 2), S("black_pepper", 1)],
  ["Cook onion and mushrooms in a dry pan with a splash of water for 6 minutes.", "Crumble in the tofu with turmeric and cook 5 minutes.", "Serve on a bed of rocket."],
  ["Peci luk i gljive u suhoj tavi uz malo vode 6 minuta.", "Dodaj izmrvljeni tofu s kurkumom i peci 5 minuta.", "Posluži na krevetu od rikole."])
r("s-baked-apple-oats", 30, 2, "snack", "Baked apples with oats and walnuts", "Pečene jabuke s zobi i orasima",
  [("apple", 300), ("oats_rolled", 40), ("walnuts", 20), ("raisins", 20), S("cinnamon", 2)],
  ["Core the apples and mix oats, chopped walnuts, raisins and cinnamon.", "Stuff the apples and bake at 180 C for 25 minutes."],
  ["Izdubi jabuke i pomiješaj pahuljice, nasjeckane orahe, grožđice i cimet.", "Napuni jabuke i peci na 180 C 25 minuta."])
r("s-stuffed-peppers-quinoa", 45, 2, "dinner", "Quinoa black bean stuffed peppers", "Paprike punjene kvinojom i crnim grahom",
  [("bell_pepper", 400), ("quinoa", 100), ("black_beans", 200), ("tomato", 120), S("cumin", 2), S("paprika_ground", 2)],
  ["Cook the quinoa and mix with beans, diced tomato and spices.", "Halve and seed the peppers, fill them.", "Bake at 190 C for 30 minutes."],
  ["Skuhaj kvinoju i pomiješaj s grahom, narezanom rajčicom i začinima.", "Prepolovi paprike, izvadi sjemenke i napuni ih.", "Peci na 190 C 30 minuta."])

out = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'data', 'recipes', 'starter.json')
json.dump(R, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(R), 'recipes')
