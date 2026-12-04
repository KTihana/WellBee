import json
from common import *
EF=lambda *ids:S("efsa-drv",*ids)
AP={"sex":["female"],"ageMin":18,"ageMax":50,"pregnancy":["not_pregnant","trying","pregnant","lactating"],"diet":["any"],"cyclePhase":["any"]}
items=[]
def nut(id,name,tk,kind,amt,unit,srcs,preg=None,lact=None,ul=None,eng=None,note=None,veg=None,extra=None,ageNote=None):
    it={"id":"bl.nutr."+id,"domain":"nutrition","type":"guideline","nutrient":name,
        "statement":{"en":"%s: %s %s %s for adult women (18-50 y)."%(name,kind,amt,unit)},
        "value":{"kind":kind,"amount":amt,"unit":unit},
        "applicability":AP,
        "grade":{"badge":"Strong","gradeCertainty":"official-reference-value","oxford":"guideline","note":"Official EFSA DRV; %s are derived values, not trial outcomes."%kind},
        "affects":[]}
    if eng is not None:
        it["value"]["engineAmount"]=eng[0]; it["value"]["engineUnit"]=eng[1]
    if tk: it["affects"].append({"target":tk,"op":"set","value":eng[0] if eng else amt,"basis":"default"})
    v={}
    if preg is not None: v["pregnant"]={"amount":preg[0],"unit":unit,"rule":preg[1]}
    if lact is not None: v["lactating"]={"amount":lact[0],"unit":unit,"rule":lact[1]}
    if v: it["variants"]=v
    if ul: it["upperLimit"]=ul
    if note: it["note"]=note
    if veg: it["vegetarianNote"]=veg
    if ageNote: it["ageNote"]=ageNote
    if extra: it.update(extra)
    it["sources"]=EF(*srcs)
    it["lastReviewed"]=REVIEWED; it["reviewDue"]=DUE; it["status"]="active"
    items.append(it)
def ULd(kind,amt,unit,src,appliesTo="total",tk=None,eng=None,note=None):
    d={"kind":kind,"amount":amt,"unit":unit,"appliesTo":appliesTo,"source":src}
    if tk: d["engineTarget"]=tk
    if eng: d["engineAmount"]=eng
    if note: d["note"]=note
    return d
NOUL=lambda note="EFSA found insufficient data to set a UL.":{"kind":"none","note":note}

# ---- energy
items.append({"id":"bl.nutr.energy","domain":"nutrition","type":"guideline","nutrient":"Energy",
 "statement":{"en":"Energy need = resting energy expenditure (REE) x physical activity level (PAL). EFSA Average Requirement for women 18-29 y is 7.9 / 9.0 / 10.1 / 11.2 MJ/day at PAL 1.4 / 1.6 / 1.8 / 2.0 (30-39 y: 7.6 / 8.7 / 9.8 / 10.8)."},
 "value":{"kind":"AR","method":"REE x PAL","palLevels":{"1.4":"low active (sedentary)","1.6":"moderately active","1.8":"active","2.0":"very active"},
   "tableMJperDay":{"18-29":{"1.4":7.9,"1.6":9.0,"1.8":10.1,"2.0":11.2},"30-39":{"1.4":7.6,"1.6":8.7,"1.8":9.8,"2.0":10.8},"40-49":{"1.4":7.5,"1.6":8.6,"1.8":9.7,"2.0":10.7}},
   "mjToKcal":238.83},
 "calculator":{"ree":"Implementation choice: Mifflin-St Jeor, REE(kcal) = 10*kg + 6.25*cm - 5*age - 161. EFSA derived its table from REE predictive equations on EU anthropometry (Henry 2005 type); the app must cross-check its result against the table row for her age/PAL and log the difference in the trace.",
   "pal":"Start at 1.6 (moderately active, table default) and let the activity/steps logs move her between 1.4 and 1.8 in steps of 0.05.",
   "fallbackWeight":"Logged weight; if none, weight at BMI 22 for her height (160 cm gives ~56 kg). App default, not an EFSA value.",
   "referenceCheck":"For a 160 cm, 56 kg, 29 y woman Mifflin gives REE ~1,290 kcal; x1.6 = ~2,060 kcal vs EFSA 9.0 MJ = 2,150 kcal. Agreement within ~5%."},
 "applicability":AP,
 "variants":{"pregnant":{"unit":"MJ/day added to non-pregnant AR","t1":0.29,"t2":1.1,"t3":2.1,"kcalApprox":{"t1":70,"t2":260,"t3":500}},"lactating":{"unit":"MJ/day added","amount":2.1,"months":"0-6"}},
 "grade":{"badge":"Strong","gradeCertainty":"official-reference-value","oxford":"guideline"},
 "affects":[{"target":"nutrition.targets.energyKcal","op":"set","value":"calc:REE*PAL","basis":"default"}],
 "safetyRails":{"kcalFloor":1200,"floorNote":"App safety floor for weight-loss goals (product decision; not EFSA): never display a target below max(1200 kcal, 1.0 x REE). Not applied when pregnant or lactating (floor = baseline AR).","logAdjustBound":"Weight-trend adjustment of the target is bounded to +/-15% of the baseline AR."},
 "sources":EF("efsa-energy"),"lastReviewed":REVIEWED,"reviewDue":DUE,"status":"active"})

# ---- macros
nut("protein","Protein","nutrition.targets.proteinGPerKg","PRI",0.83,"g/kg body weight/day",["efsa-protein"],
    preg=(None,"+1 g/day T1, +9 g/day T2, +28 g/day T3 (PRI additions)"),lact=(None,"+19 g/day first 6 months, +13 g/day after"),ul=NOUL("No UL for protein (EFSA 2012)."),
    veg="EFSA's PRI is for mixed diets (digestibility-corrected). Plant-protein digestibility is a little lower; research items (Morton 2018, Hevia-Larrain 2021) inform optional higher intakes for training, not the baseline.",
    extra={"derived":{"targetGramsPerDay":"0.83 x weight in kg (e.g. 56 kg gives ~46.5 g)","engineTarget":"nutrition.targets.proteinG"}})
items[-1]["variants"]={"pregnant":{"addG":{"t1":1,"t2":9,"t3":28},"unit":"g/day added to PRI"},"lactating":{"addG":{"0-6mo":19,">6mo":13},"unit":"g/day added to PRI"}}
nut("fat","Total fat","nutrition.targets.fatPctRange","RI","20-35","% of energy",["efsa-fats"],ul=NOUL("No UL for total fat."),eng=None)
items[-1]["value"]={"kind":"RI","min":20,"max":35,"unit":"% of energy"}
items[-1]["affects"]=[{"target":"nutrition.targets.fatPctRange","op":"set","value":[20,35],"basis":"default"}]
items[-1]["statement"]["en"]="Total fat: Reference Intake range 20-35 % of energy for adults."
nut("satfat","Saturated fat","nutrition.targets.satFatGMaxPct","limit",10,"% of energy (max)",["efsa-fats"],ul=NOUL("EFSA: as low as possible within a nutritionally adequate diet; no UL. WHO figure used for the numeric cap."),
    note="EFSA gives no numeric cap (ALARA). The numeric 10 % cap is the WHO healthy-diet recommendation; both are cited.")
items[-1]["sources"]+=S("who-diet")
items[-1]["value"]={"kind":"limit","amount":10,"unit":"% of energy (max)"}
items[-1]["statement"]["en"]="Saturated fat: keep as low as possible (EFSA); WHO caps at under 10 % of energy."
nut("trans","Trans fat","nutrition.targets.transFatPctMax","limit",1,"% of energy (max)",["efsa-fats"],ul=NOUL("EFSA: as low as possible."),note="WHO: under 1 % of energy.")
items[-1]["sources"]+=S("who-diet")
items[-1]["statement"]["en"]="Trans fat: as low as possible (EFSA); WHO under 1 % of energy."
nut("la","Linoleic acid (omega-6)","nutrition.targets.laPct","AI",4,"% of energy",["efsa-fats"])
nut("ala","Alpha-linolenic acid (omega-3)","nutrition.targets.alaPct","AI",0.5,"% of energy",["efsa-fats"],
    veg="ALA converts poorly to EPA/DHA (see research item res.nutr.ala-conversion); EPA+DHA AI is therefore best met with algae oil for a vegetarian who does not eat fish.")
nut("epadha","EPA + DHA (long-chain omega-3)","nutrition.targets.dhaEpaMg","AI",250,"mg/day",["efsa-fats"],
    preg=(350,"250 mg EPA+DHA plus an additional 100-200 mg DHA (EFSA states the addition on top of 250 mg; engine target 350 mg midpoint, display range 350-450)"),lact=(350,"same as pregnancy"),
    ul=NOUL("EFSA (2012): supplemental EPA+DHA up to 5 g/day, EPA alone up to 1.8 g/day, DHA alone up to 1 g/day is not a safety concern; no formal UL."),
    veg="Lacto-ovo vegetarians eat no fish: aim for algae-oil DHA/EPA or fortified eggs; Academy of Nutrition and Dietetics recognises this.")
items[-1]["sources"]+=S("melina16")
nut("carb","Carbohydrate","nutrition.targets.carbPctRange","RI","45-60","% of energy",["efsa-carb"],ul=NOUL())
items[-1]["value"]={"kind":"RI","min":45,"max":60,"unit":"% of energy"}
items[-1]["affects"]=[{"target":"nutrition.targets.carbPctRange","op":"set","value":[45,60],"basis":"default"}]
items[-1]["statement"]["en"]="Carbohydrate: Reference Intake range 45-60 % of energy for adults."
nut("fibre","Dietary fibre","nutrition.targets.fiberG","AI",25,"g/day",["efsa-carb"],ul=NOUL("No UL."),eng=(25,"g/day"),
    note="Research suggests 25-29 g or more is associated with lower disease risk (Reynolds 2019); used as an upper tier of advice, not as baseline.")
nut("water","Water (total, from drinks and food)","nutrition.targets.waterMl","AI",2.0,"L/day",["efsa-water"],preg=(2.3,"2.3 L/day total water"),lact=(2.7,"2.7 L/day total water"),ul=NOUL("No UL for water."),eng=(2000,"mL/day"),
    note="Includes water from food (about 20-30 % of intake); drinks target is therefore lower than 2.0 L. Hot weather, workouts and cycle phase add to it (engine).")
items[-1]["variants"]["pregnant"]["engineAmount"]=2300; items[-1]["variants"]["lactating"]["engineAmount"]=2700
# ---- vitamins
nut("vitA","Vitamin A","nutrition.targets.vitAMcgRae","PRI",650,"ug RE/day",["efsa-vita"],preg=(700,"PRI 700 ug RE/day"),lact=(1300,"PRI 1300 ug RE/day"),
    ul=ULd("UL",3000,"ug RE/day","efsa-ul","preformed-only","nutrition.targets.vitAMcgRae",3000,"UL applies to preformed vitamin A (retinol, retinyl esters), not to beta-carotene (EFSA 2024). Pregnancy UL is also 3000, but the app does not recommend any stand-alone retinol supplement when trying/pregnant (see pregnancyOverrides)."),
    eng=(650,"ug RE/day"),veg="RE = 1 ug retinol = 6 ug beta-carotene. A lacto-ovo vegetarian gets retinol from dairy/eggs plus carotenoids; very high preformed intake is unlikely from food.")
items[-1]["sources"]+=S("efsa-ul")
nut("vitD","Vitamin D","nutrition.targets.vitDIu","AI",15,"ug/day",["efsa-vitd"],preg=(15,"unchanged"),lact=(15,"unchanged"),
    ul=ULd("UL",100,"ug/day","efsa-ul","total","nutrition.targets.vitDIu",4000,"100 ug = 4000 IU; EFSA 2012/2023 for adults, also pregnancy and lactation."),eng=(600,"IU/day"),
    note="AI assumes minimal cutaneous synthesis; in Croatia (about 45 N) winter sun (Oct-Mar) does not make vitamin D, so food/supplement matters in winter. 25(OH)D lab overrides.")
items[-1]["sources"]+=S("efsa-ul")
nut("vitE","Vitamin E (alpha-tocopherol)","nutrition.targets.vitEMg","AI",11,"mg/day",["efsa-vite"],preg=(11,"unchanged"),lact=(11,"unchanged"),ul=ULd("UL",300,"mg/day","efsa-ul","supplemental","nutrition.targets.vitEMg",300,"SCF 2003 UL; EFSA review ongoing."))
nut("vitK","Vitamin K (phylloquinone)","nutrition.targets.vitKMcg","AI",70,"ug/day",["efsa-vitk"],ul=NOUL("No UL."))
nut("thiamin","Thiamin (B1)","nutrition.targets.thiaminMg","PRI",0.1,"mg per MJ energy",["efsa-thiamin"],ul=NOUL(),extra={"derived":{"targetMgPerDay":"0.1 x energy in MJ (e.g. 9.0 MJ gives 0.9 mg)"}})
nut("riboflavin","Riboflavin (B2)","nutrition.targets.riboflavinMg","PRI",1.6,"mg/day",["efsa-riboflavin"],preg=(1.9,"PRI 1.9 mg/day"),lact=(2.0,"PRI 2.0 mg/day"),ul=NOUL(),
    veg="Dairy and eggs are good riboflavin sources for lacto-ovo vegetarians.")
nut("niacin","Niacin","nutrition.targets.niacinMgNe","PRI",1.6,"mg NE per MJ energy",["efsa-niacin"],
    ul=ULd("UL",900,"mg/day (nicotinamide); 10 mg/day (nicotinic acid)","efsa-ul","supplemental","nutrition.targets.niacinMgNe",None,"UL applies to supplements: nicotinamide 900 mg/day, nicotinic acid 10 mg/day (flushing)."),extra={"derived":{"targetMgNePerDay":"1.6 x energy in MJ (e.g. 9.0 MJ gives 14.4 mg NE)"}})
nut("pantothenic","Pantothenic acid (B5)","nutrition.targets.pantothenicMg","AI",5,"mg/day",["efsa-pantothenic"],lact=(7,"AI 7 mg/day"),ul=NOUL())
nut("b6","Vitamin B6","nutrition.targets.vitB6Mg","PRI",1.6,"mg/day",["efsa-b6"],preg=(1.8,"PRI 1.8 mg/day"),lact=(1.7,"PRI 1.7 mg/day"),
    ul=ULd("UL",12,"mg/day","efsa-ul","total","nutrition.targets.vitB6Mg",12,"EFSA 2023: 12 mg/day for adults including pregnancy and lactation."),eng=(1.6,"mg/day"))
items[-1]["sources"]+=S("efsa-ul")
nut("biotin","Biotin (B7)","nutrition.targets.biotinMcg","AI",40,"ug/day",["efsa-biotin"],lact=(45,"AI 45 ug/day"),ul=NOUL(),
    note="Biotin supplements can falsely alter some lab assays (thyroid, troponin); pause 2-3 days before blood tests if taking more than a multivitamin dose (general lab guidance, not an EFSA statement).")
nut("folate","Folate","nutrition.targets.folateDfeMcg","PRI",330,"ug DFE/day",["efsa-folate"],preg=(600,"PRI 600 ug DFE/day"),lact=(500,"PRI 500 ug DFE/day"),
    ul=ULd("UL",1000,"ug/day","efsa-ul","supplemental","nutrition.targets.folicAcidSuppMcg",1000,"UL applies to folic acid / 5-MTHF salts from supplements and fortified foods, not naturally occurring food folate (EFSA 2023)."),eng=(330,"ug DFE/day"),
    note="1 ug folic acid = 1.7 ug DFE. Women trying to conceive: 400 ug folic acid/day supplement from at least 4 weeks before conception until week 12 (see pregnancyOverrides).")
items[-1]["sources"]+=S("efsa-ul")
nut("b12","Vitamin B12 (cobalamin)","nutrition.targets.b12Mcg","AI",4,"ug/day",["efsa-b12"],preg=(4.5,"AI 4.5 ug/day"),lact=(5,"AI 5 ug/day"),ul=NOUL("No defined adverse effects (SCF 2000)."),eng=(4,"ug/day"),
    veg="EFSA does not give a vegetarian-specific value. Vegetarians, including lacto-ovo, have a documented risk of low B12 status (Pawlak 2013 review); the Academy of Nutrition and Dietetics recommends a reliable source (fortified food or supplement) and periodic B12 status checks. Engine: add `supplements.suggest` B12 for any vegetarian whose logged dairy/egg/fortified B12 is below the AI; lab (B12, holoTC or MMA) overrides.")
items[-1]["sources"]+=S("melina16")
nut("vitC","Vitamin C","nutrition.targets.vitCMg","PRI",95,"mg/day",["efsa-vitc"],preg=(105,"PRI 105 mg/day"),lact=(155,"PRI 155 mg/day"),ul=NOUL("EFSA (2004) found insufficient data for a UL; supplements up to 1000 mg/day showed no adverse effects in healthy adults (EFSA 2024 guidance)."),eng=(95,"mg/day"),
    veg="Vitamin C taken with meals raises non-haem iron absorption; engine can surface this in iron advice.")
nut("choline","Choline","nutrition.targets.cholineMg","AI",400,"mg/day",["efsa-choline"],preg=(480,"AI 480 mg/day"),lact=(520,"AI 520 mg/day"),ul=NOUL("EFSA set no UL; engine safety rail from dna-engine.md (<= 550 mg/day from DNA add-ons) stays."),eng=(400,"mg/day"),
    note="NOTE: docs/dna-engine.md quotes 425 mg (US NIH AI). EFSA, Europe first, is 400 mg for adults (480 pregnancy). Use 400; DNA PEMT/MTHFD1 `add` rules apply on top.")
# ---- minerals
nut("calcium","Calcium","nutrition.targets.calciumMg","PRI",950,"mg/day (age >= 25)",["efsa-calcium"],preg=(950,"unchanged (age >= 25); 1000 if 18-24"),lact=(950,"unchanged"),
    ul=ULd("UL",2500,"mg/day","efsa-ul","total","nutrition.targets.calciumMg",2500,"Total from food and supplements."),eng=(950,"mg/day"),ageNote="18-24 y: 1000 mg/day.",
    veg="Lacto-ovo vegetarians usually reach this with dairy; EPIC-Oxford shows slightly higher fracture risk in vegetarians (research item), so keep calcium + vitamin D + protein adequate.")
items[-1]["sources"]+=S("efsa-ul")
nut("phosphorus","Phosphorus","nutrition.targets.phosphorusMg","AI",550,"mg/day",["efsa-phosphorus"],ul=NOUL("EFSA (2005) found insufficient data for a UL."))
nut("magnesium","Magnesium","nutrition.targets.magnesiumMg","AI",300,"mg/day",["efsa-magnesium"],ul=ULd("UL",250,"mg/day","efsa-ul","supplemental","nutrition.targets.magnesiumSuppMg",250,"UL applies to readily dissociable Mg salts in supplements, fortified foods and water; Mg naturally in food does not count."),eng=(300,"mg/day"))
items[-1]["sources"]+=S("efsa-ul")
nut("potassium","Potassium","nutrition.targets.potassiumMg","AI",3500,"mg/day",["efsa-potassium"],ul=NOUL(),note="WHO also advises at least 3.5 g/day (WHO healthy diet fact sheet).")
nut("sodium","Sodium","nutrition.targets.sodiumMgMax","safe-and-adequate",2000,"mg/day",["efsa-sodium"],eng=(2000,"mg/day (max for advice)"),ul=NOUL("No UL; 2.0 g/day is the 'safe and adequate intake' (about 5 g salt)."),
    note="WHO: reduce sodium to under 2 g/day (under 5 g salt). The two agree.")
items[-1]["sources"]+=S("who-sodium")
items[-1]["value"]={"kind":"safe-and-adequate / WHO limit","amount":2000,"unit":"mg/day","engineAmount":2000,"engineUnit":"mg/day (max)"}
items[-1]["affects"]=[{"target":"nutrition.targets.sodiumMgMax","op":"set","value":2000,"basis":"default"}]
nut("chloride","Chloride","nutrition.targets.chlorideMg","safe-and-adequate",3100,"mg/day",["efsa-chloride"],ul=NOUL())
nut("iron","Iron","nutrition.targets.ironMg","PRI",16,"mg/day (premenopausal women)",["efsa-iron"],preg=(16,"PRI unchanged at 16 mg/day (EFSA 2015); ferritin lab decides supplementation"),lact=(16,"unchanged"),
    ul=ULd("safe-level",40,"mg/day","efsa-ul","total","nutrition.targets.ironMg",40,"EFSA 2024 could not set a UL; the 'safe level of intake' for adults, including pregnancy, is 40 mg/day (EFSA summary table 2). The engine also applies it to the sum of diet goal + any supplement dose. Not a recommendation to take iron."),eng=(16,"mg/day"),
    veg="EFSA's 16 mg assumes ~15 % absorption (mixed diet). Vegetarian diets absorb ~10 % or less (Hurrell & Egli 2010). NIH/IOM (not EFSA) applies a 1.8 x factor for vegetarians. Engine: `vegetarianFactor` 1.8 gives a food-intake goal of 28.8 mg/day (16 x 1.8), shown as 'aim for' with the EFSA 16 mg as the reference. Clamp: never above the 40 mg safe level; never push supplements, because ferritin (lab) overrides and HFE genotype can forbid iron.",
    extra={"vegetarianAdjustment":{"factor":1.8,"authority":"IOM 2001 (NIH ODS), Academy of Nutrition and Dietetics 2016","resultMg":28.8,"appliesWhen":"diet in [lacto-ovo, vegetarian, vegan]","caveat":"Factor is an IOM estimate; EFSA does not endorse it. Labs (ferritin; WHO threshold < 15 ug/L = depleted stores) override."}})
items[-1]["sources"]+=S("efsa-ul","iom-iron","hurrell10","melina16","who-ferritin")
nut("zinc","Zinc","nutrition.targets.zincMg","PRI",11.0,"mg/day (at 900 mg/day phytate intake)",["efsa-zinc"],preg=(12.6,"PRI +1.6 mg/day"),lact=(13.9,"PRI +2.9 mg/day"),
    ul=ULd("UL",25,"mg/day","efsa-ul","total","nutrition.targets.zincMg",25,"SCF 2003."),eng=(11.0,"mg/day"),
    veg="EFSA's zinc PRI depends on phytate intake (the vegetarian-specific mechanism): women 7.5 mg at 300 mg/day phytate, 9.3 at 600, 11.0 at 900, 12.7 at 1200. Default for a lacto-ovo vegetarian who eats legumes/whole grains: 900 mg phytate level = 11.0 mg. User can choose 600 (more refined foods). Soaking, sprouting and fermenting lowers phytate.",
    extra={"phytateTable":{"300":7.5,"600":9.3,"900":11.0,"1200":12.7,"unit":"mg zinc/day at mg phytate/day"}})
items[-1]["sources"]+=S("efsa-ul")
nut("copper","Copper","nutrition.targets.copperMg","AI",1.3,"mg/day",["efsa-copper"],preg=(1.5,"AI 1.5 mg/day"),lact=(1.5,"AI 1.5 mg/day"),ul=ULd("UL",5,"mg/day","efsa-ul","total","nutrition.targets.copperMg",5,"SCF 2003; note EFSA SC 2023 ADI 0.07 mg/kg bw."))
nut("selenium","Selenium","nutrition.targets.seleniumMcg","AI",70,"ug/day",["efsa-selenium"],lact=(85,"AI 85 ug/day"),ul=ULd("UL",255,"ug/day","efsa-ul","total","nutrition.targets.seleniumMcg",255,"EFSA 2023 (updated from 300)."),eng=(70,"ug/day"))
items[-1]["sources"]+=S("efsa-ul")
nut("iodine","Iodine","nutrition.targets.iodineMcg","AI",150,"ug/day",["efsa-iodine"],preg=(200,"AI 200 ug/day"),lact=(200,"AI 200 ug/day"),ul=ULd("UL",600,"ug/day","efsa-ul","total","nutrition.targets.iodineMcg",600,"SCF 2002; same in pregnancy."),eng=(150,"ug/day"),
    veg="Vegetarians who skip fish have lower iodine intakes (Eveleigh 2020 review); dairy and iodised salt are the main sources. Croatia iodises table salt; advice: use iodised salt.")
items[-1]["sources"]+=S("efsa-ul")
nut("manganese","Manganese","nutrition.targets.manganeseMg","AI",3,"mg/day",["efsa-manganese"],ul=ULd("safe-level",8,"mg/day","efsa-ul","total","nutrition.targets.manganeseMg",8,"EFSA 2023 could not set a UL; safe level 8 mg/day for adults including pregnancy."),
    veg="Whole grains and nuts are rich in manganese; supplement-free diets rarely approach 8 mg.")
items[-1]["sources"]+=S("efsa-ul")
nut("molybdenum","Molybdenum","nutrition.targets.molybdenumMcg","AI",65,"ug/day",["efsa-molybdenum"],ul=ULd("UL",600,"ug/day","efsa-ul","total","nutrition.targets.molybdenumMcg",600,"SCF 2000 (0.6 mg/day)."))
items[-1]["sources"]+=S("efsa-ul")
nut("fluoride","Fluoride","nutrition.targets.fluorideMg","AI",2.9,"mg/day",["efsa-fluoride"],ul=ULd("safe-level",3.3,"mg/day","efsa-ul","total","nutrition.targets.fluorideMg",3.3,"EFSA SC 2025 safe level of intake for adults (not a UL)."),note="Chromium: EFSA judged setting an AI or PRI not appropriate (no DRV).")
items[-1]["sources"]+=S("efsa-ul")
# chromium explicit
items.append({"id":"bl.nutr.chromium","domain":"nutrition","type":"guideline","nutrient":"Chromium","statement":{"en":"EFSA set no Dietary Reference Value for chromium (and no UL); the app shows no chromium target."},
 "value":{"kind":"none"},"applicability":AP,"grade":{"badge":"Strong","gradeCertainty":"official-reference-value","oxford":"guideline"},"affects":[],"sources":S("efsa-drv","efsa-ul"),"lastReviewed":REVIEWED,"reviewDue":DUE,"status":"active"})

# ---- limits & lifestyle
def lim(id,domain,type_,en,value,affects,srcs,grade,variants=None,note=None,applicability=None,**kw):
    it={"id":id,"domain":domain,"type":type_,"statement":{"en":en},"value":value,"applicability":applicability or AP,"grade":grade,"affects":affects,"sources":srcs,"lastReviewed":REVIEWED,"reviewDue":DUE,"status":"active"}
    if variants: it["variants"]=variants
    if note: it["note"]=note
    it.update(kw); items.append(it)
G_OFF={"badge":"Strong","gradeCertainty":"official-reference-value","oxford":"guideline"}
lim("bl.limit.caffeine","nutrition","safety","Caffeine: up to 400 mg/day from all sources is not a safety concern for healthy adults (single doses up to 200 mg); pregnant and breast-feeding women should stay at or below 200 mg/day.",
    {"kind":"limit","amount":400,"unit":"mg/day","singleDoseMg":200},[{"target":"nutrition.targets.caffeineMgMax","op":"set","value":400,"basis":"default"}],S("efsa-caffeine"),G_OFF,
    variants={"trying":{"amount":200,"rule":"App policy: apply the 200 mg pregnancy limit while trying (precautionary)"},"pregnant":{"amount":200,"rule":"EFSA: 200 mg/day"},"lactating":{"amount":200}},
    note="EFSA: 200 mg taken within 2 hours before intense exercise, or ~3 hours before bedtime, may affect sleep/performance. DNA CYP1A2/ADORA2A rules may only LOWER this limit (strictest wins, `min` op). 1 espresso ~ 60-80 mg, filter coffee 200 ml ~ 90 mg, black tea ~ 40 mg, 330 ml cola ~ 30-35 mg, 50 g dark chocolate ~ 25 mg (approximate typical values; food DB is authoritative).")
lim("bl.limit.alcohol","nutrition","safety","Alcohol: WHO Europe states no level of alcohol consumption is safe for health. If she drinks, the app caps advice at 7 standard drinks (10 g alcohol each) per week with at least 2 alcohol-free days; none when trying or pregnant.",
    {"kind":"limit","amount":7,"unit":"standard drinks (10 g) per week","hardCeilingGramsPerWeek":100},[{"target":"nutrition.targets.alcoholDrinksPerWeekMax","op":"set","value":7,"basis":"default"}],
    S("who-alcohol-eu","wood18"),{"badge":"Strong","gradeCertainty":"high (no-safe-level statement) / moderate (numeric cap)","oxford":"1a-2a"},
    variants={"trying":{"amount":0},"pregnant":{"amount":0,"rule":"No alcohol at any stage of pregnancy"},"lactating":{"amount":0,"rule":"Avoid; if drinking, wait 2+ hours per drink before feeding (general guidance)"}},
    note="PRODUCT DECISION: the 7-drink soft cap is below the 100 g/week (about 10 drinks) mortality-risk threshold of Wood 2018 and the 14 UK-unit figure; it is a conservative longevity default, not an official limit. WHO says no safe level exists, so the UI wording is 'less is better'. Croatia: a standard drink is taken as 10 g pure alcohol (0.33 l beer 5 %, 1.25 dl wine 12 %, 4 cl spirits 40 %).")
lim("bl.limit.sugars","nutrition","guideline","Free sugars: under 10 % of total energy (strong WHO recommendation); under 5 % (about 25 g at 2000 kcal) gives additional benefit (conditional). EFSA found insufficient data for a UL and advises intake as low as possible.",
    {"kind":"limit","amount":10,"unit":"% of energy (free sugars)","idealPct":5},[{"target":"nutrition.targets.addedSugarGMax","op":"set","value":"pct:10*energyKcal/4/100","basis":"default"},{"target":"nutrition.targets.addedSugarGIdeal","op":"set","value":"pct:5*energyKcal/4/100","basis":"default"}],
    S("who-sugars","efsa-sugars"),G_OFF,note="Free sugars include added sugars plus sugars in honey, syrups, fruit juices and concentrates; not sugars in whole fruit or milk. g = pct x kcal / 4 / 100.")
lim("bl.limit.salt","nutrition","guideline","Salt: under 5 g/day (sodium under 2 g/day).",{"kind":"limit","amount":5,"unit":"g salt/day"},[{"target":"nutrition.targets.saltGMax","op":"set","value":5,"basis":"default"}],S("who-sodium","efsa-sodium"),G_OFF)
lim("bl.limit.produce","nutrition","guideline","At least 400 g of fruit and vegetables a day (five portions), excluding starchy roots.",{"kind":"minimum","amount":400,"unit":"g/day"},[{"target":"nutrition.targets.fruitVegG","op":"set","value":400,"basis":"default"}],S("who-diet"),G_OFF)
# activity
lim("bl.pa.aerobic","fitness","guideline","Adults 18-64: 150-300 minutes of moderate-intensity aerobic activity a week, or 75-150 minutes vigorous, or an equivalent mix. Beyond 300 minutes gives additional benefit.",
    {"kind":"range","minModerateMinWeek":150,"maxModerateMinWeek":300,"vigorousMinWeek":[75,150],"vigorousEquivalent":"1 vigorous minute = 2 moderate minutes"},
    [{"target":"fitness.targets.aerobicModerateMinWeek","op":"set","value":150,"basis":"default"},{"target":"fitness.targets.aerobicModerateMinWeekUpper","op":"set","value":300,"basis":"default"}],S("who-pa"),
    {"badge":"Strong","gradeCertainty":"moderate-high","oxford":"1a-2a","note":"WHO: strong recommendation, moderate certainty of evidence."},
    variants={"pregnant":{"rule":"At least 150 minutes of moderate aerobic activity a week plus strength and light stretching; if previously inactive, build up gradually; stop and seek care on bleeding, dizziness, chest pain, reduced foetal movement.","minModerateMinWeek":150},"trying":{"rule":"Same as baseline"}})
lim("bl.pa.strength","fitness","guideline","Muscle-strengthening activities of moderate or greater intensity involving all major muscle groups on 2 or more days a week.",{"kind":"minimum","daysPerWeek":2},[{"target":"fitness.targets.strengthDaysWeek","op":"set","value":2,"basis":"default"}],S("who-pa"),G_OFF)
lim("bl.pa.sedentary","fitness","guideline","Limit sedentary time; replace sitting with physical activity of any intensity.",{"kind":"qualitative"},[{"target":"fitness.note","op":"flag","value":"limitSitting","basis":"default"}],S("who-pa"),G_OFF)
# sleep
SL=dict(AP); SL["ageMin"]=18; SL["ageMax"]=64
lim("bl.sleep.duration","sleep","guideline","Adults should sleep 7 or more hours a night regularly (AASM/SRS); the National Sleep Foundation range for adults 18-64 is 7-9 hours.",
    {"kind":"range","minH":7,"maxH":9,"unit":"h/night"},[{"target":"sleep.targets.durationMinH","op":"set","value":7,"basis":"default"},{"target":"sleep.targets.durationMaxH","op":"set","value":9,"basis":"default"}],S("aasm-sleep","nsf-sleep"),
    {"badge":"Strong","gradeCertainty":"expert-panel consensus (systematic evidence review)","oxford":"2a","note":"AASM/SRS used RAND/UCLA appropriateness method on systematic review; consensus, not RCT."},
    note="Pregnancy: need often rises in T1 and T3; no separate official figure; keep 7-9 h and flag persistent insomnia to a doctor.",applicability=SL)
lim("bl.sleep.regularity","sleep","guideline","Keep a consistent sleep schedule: bedtime and wake time within about 60 minutes of each other across the week, including weekends (AASM sleep hygiene advice; the 60-minute band is the app's operationalisation of cohort evidence, see research item res.sleep.regularity).",
    {"kind":"limit","maxBedtimeDriftMin":60,"maxWakeDriftMin":60},[{"target":"sleep.targets.regularityMaxDriftMin","op":"set","value":60,"basis":"default"}],
    S("aasm-sleep")+[P(37738616,"Windred 2024, Sleep regularity is a stronger predictor of mortality risk than sleep duration, Sleep","10.1093/sleep/zsad253",2024)],
    {"badge":"Moderate","gradeCertainty":"low-moderate (observational) plus guideline wording","oxford":"2b","note":"No official numeric regularity threshold exists; the numeric band is a product decision."})
# skin
lim("bl.skin.spf","skin","guideline","Use broad-spectrum sunscreen SPF 30 or higher every day on exposed skin; reapply every 2 hours when outdoors or after swimming/sweating; choose water-resistant products for sport. Under the EU Recommendation, a product must label UVA protection of at least one third of the SPF; 'high protection' is SPF 30-50.",
    {"kind":"minimum","spfMin":30,"reapplyHours":2,"uvaFraction":"UVAPF >= SPF/3 (EU 2006/647/EC)","note":"WHO: protection mandatory from UV index 3; use all year in Croatia, where UVI is >= 3 roughly from March to October."},
    [{"target":"skin.spfMin","op":"set","value":30,"basis":"default"}],S("aad-sunscreen","eu-sun","who-uvi","who-uv","hughes13"),
    {"badge":"Strong","gradeCertainty":"high (RCT: Nambour) / consensus (dermatology)","oxford":"1b"},
    note="DNA skin rules may raise spfMin (`max`), never lower it. Pregnancy: unchanged (SPF is safe); prefer products without oxybenzone is optional preference, not a safety requirement.",
    variants={"pregnant":{"spfMin":30,"rule":"Unchanged; melasma risk rises with UV exposure so daily SPF matters more"}})
# ---- screening
screen=[]
def sc(id,name,when,interval,national,srcs,grade,appDefault,note=None):
    d={"id":id,"domain":"checkups","type":"guideline","name":name,"applicability":when,"interval":interval,"nationalSpecific":national,"appDefault":appDefault,"grade":grade,"affects":[{"target":"screening.note","op":"flag","value":id,"basis":"default"}],"sources":srcs,"lastReviewed":REVIEWED,"reviewDue":DUE,"status":"active"}
    if note: d["note"]=note
    screen.append(d)
G_PRG={"badge":"Strong","gradeCertainty":"organised-programme guidance","oxford":"guideline"}
sc("bl.screen.cervical","Cervical cancer screening",{"sex":["female"],"ageMin":20,"ageMax":64},
   {"intervalMonths":36,"test":"Pap (cytology) at age 25-64: every 3 years at 25-49 and every 5 years at 50-64 when earlier results were normal; HPV testing is recommended after age 30 (Croatian programme)"},
   {"country":"HR","programme":"Nacionalni program ranog otkrivanja raka vrata maternice - Neću rak! (HZJZ): all women in Croatia aged 25-64 are covered (first round started 1 Dec 2012). The 2023 HZJZ protocol of the reorganised programme (age 20-29 Pap, age 30-64 Pap + HPV co-testing) was run as a regional pilot and is not confirmed as nationwide.","verified":"verified 2026-11-12 on necurak.hzjz.hr (ages 25-64; Pap interval 3 y at 25-49 and 5 y at 50-64; HPV recommended after 30); nationwide HPV co-testing interval NOT confirmed","note":"Her age (29): Pap every 3 years. Confirm invitation status with her chosen gynaecologist (HZZO-covered)."},
   S("hzjz-necurak","hzjz-hpv","hzjz-cervix","eu-screening"),G_PRG,{"firstDueAge":25,"remindEveryMonths":36,"flagIfNeverLogged":True})
sc("bl.screen.bp","Blood pressure",{"sex":["female"],"ageMin":18,"ageMax":120},{"intervalMonths":24,"test":"Office or home BP measurement"},
   {"country":"HR","programme":"No Croatian population programme verified; BP is part of GP check-ups.","verified":"unverified"},S("esh23","esc21")[:2],{"badge":"Strong","gradeCertainty":"guideline","oxford":"guideline"},
   {"remindEveryMonths":12,"rule":"Check at any doctor visit; at least every 12-24 months when normal (< 130/85), every 12 months if 130-139/85-89, and a home-BP series if repeatedly >= 140/90 (consult doctor)."},
   "Exact screening interval for normotensive young adults differs across guidelines; the app uses a conservative 12-24 month default (product decision).")
sc("bl.screen.lipids","Lipid profile (total, LDL, HDL, triglycerides, +/- Lp(a) once)",{"sex":["female"],"ageMin":20,"ageMax":120},{"intervalMonths":60,"test":"Fasting or non-fasting lipid panel"},
   {"country":"HR","programme":"None verified; GP can order.","verified":"unverified"},S("acc-aha19","escEas19")[:2],{"badge":"Moderate","gradeCertainty":"guideline (risk-based in Europe)","oxford":"guideline"},
   {"remindEveryMonths":60,"rule":"Once in her 20s/30s, then every 4-6 years if normal (ACC/AHA); earlier or more often with family history of early CVD or familial hypercholesterolaemia, obesity, or DNA/lab flags (ESC/EAS risk-based). Lp(a): once in a lifetime is advised by ESC/EAS 2019 (measure at least once)."})
sc("bl.screen.glucose","Fasting glucose / HbA1c",{"sex":["female"],"ageMin":18,"ageMax":120},{"intervalMonths":36,"test":"Fasting glucose or HbA1c"},
   {"country":"HR","programme":"None verified.","verified":"unverified"},S("ada25"),{"badge":"Moderate","gradeCertainty":"guideline","oxford":"guideline"},
   {"startAge":35,"rule":"Routine from 35 (ADA); earlier with BMI >= 25 plus a risk factor, PCOS, gestational diabetes history or family history. If trying/pregnant: OGTT at 24-28 weeks per obstetrician."})
sc("bl.screen.skin","Skin check (self-exam and dermatologist)",{"sex":["female"],"ageMin":18,"ageMax":120},{"intervalMonths":12,"test":"Monthly self-exam (ABCDE, ugly-duckling sign); full-body dermatologist exam"},
   {"country":"EU/HR","programme":"No organised national skin-cancer screening verified for Croatia.","verified":"unverified"},S("uspstf-skin"),{"badge":"Moderate","gradeCertainty":"I statement: evidence insufficient for population screening","oxford":"5"},
   {"selfExamMonths":1,"dermatologistMonths":12,"rule":"Self-check monthly. Dermatologist visit yearly if fair skin, > 50 moles, atypical moles, sunburn history, sunbed use, or family history of melanoma; otherwise when a lesion changes. Evidence for population screening is insufficient (USPSTF I statement) so this is shown as a Moderate/optional prompt, not as a requirement."})
sc("bl.screen.ferritin-b12","Vegetarian nutrient labs: ferritin + CBC, vitamin B12 (holotranscobalamin or MMA), 25(OH)D",{"sex":["female"],"ageMin":18,"ageMax":50,"diet":["lacto-ovo","vegetarian","vegan"]},{"intervalMonths":12,"test":"Ferritin, haemoglobin, B12 (holoTC/MMA), 25(OH)D"},
   {"country":"HR","programme":"Private/GP lab order; not a screening programme.","verified":"n/a"},S("melina16","who-ferritin"),{"badge":"Moderate","gradeCertainty":"professional-body position","oxford":"guideline"},
   {"remindEveryMonths":12,"rule":"Yearly while vegetarian, 6 months after any change of supplements, and before conception. WHO threshold: ferritin < 15 ug/L = depleted iron stores in healthy adults (higher cut-offs with inflammation)."})
sc("bl.screen.preconception","Preconception visit (only when the trying switch is on)",{"sex":["female"],"ageMin":18,"ageMax":50,"pregnancy":["trying"]},{"intervalMonths":None,"test":"Gynaecologist visit before conception"},
   {"country":"HR","programme":"HZZO-covered gynaecologist visit.","verified":"unverified"},S("who-precon","efsa-folate"),{"badge":"Strong","gradeCertainty":"guideline","oxford":"guideline"},
   {"rule":"At least 1-3 months before trying: review medicines, folic acid 400 ug/day from >= 4 weeks before conception, rubella/varicella immunity, Pap up to date, ferritin/B12/TSH as advised, stop alcohol and review skincare (retinoids)."})
sc("bl.screen.breast","Breast cancer screening (not yet due)",{"sex":["female"],"ageMin":49,"ageMax":70},{"intervalMonths":24,"test":"Mammography"},
   {"country":"HR","programme":"Nacionalni program ranog otkrivanja raka dojke (HZJZ): all women in Croatia aged 49-70 are invited to a mammogram every two years. (Older sources, and the earlier text of this file, say 50-69; the HZJZ page and 2025 leaflet say 49-70.)","verified":"verified 2026-11-12 on hzjz.hr (age 49-70, every two years)"},S("hzjz-dojka","eu-screening"),G_PRG,
   {"firstDueAge":49,"remindEveryMonths":24,"rule":"Not due at 29. Breast self-awareness; earlier clinical review if a BRCA/high-risk DNA flag or strong family history is present (DNA module decides, doctor confirms)."})
sc("bl.screen.colorectal","Colorectal cancer screening (not yet due)",{"sex":["female"],"ageMin":50,"ageMax":74},{"intervalMonths":24,"test":"Stool test for hidden blood, sent by post (the programme page does not name the test type)"},
   {"country":"HR","programme":"Nacionalni program ranog otkrivanja raka debelog crijeva (HZJZ): people of both sexes aged 50-74 receive a stool-test kit by post; after a negative result the invitation is repeated after 2 years; a positive result leads to colonoscopy.","verified":"verified 2026-11-12 on rak-debelog-crijeva.hr (age 50-74, repeat after 2 years)"},S("hzjz-dc","eu-screening"),G_PRG,
   {"firstDueAge":50,"remindEveryMonths":24,"rule":"Not due at 29; earlier if family history/Lynch DNA flag (doctor decides)."})
# ---- pregnancy overrides
PO={
 "states":{"not_pregnant":"default baseline","trying":"switch on: planning conception or in the first weeks before a positive test; uses the trying variant","pregnant":"positive test; adds trimester (t1: weeks 1-13, t2: 14-27, t3: 28+) and uses the pregnant variant","lactating":"reserved for a later release; values included where EFSA gives them"},
 "precedence":"Pregnancy/trying overrides replace the baseline variant BEFORE research, DNA, labs and logs are applied, and their hard stops cannot be overridden by any later layer (they sit in the safety clamp).",
 "overrides":[
  {"id":"po.folate","domain":"nutrition","title":"Folate / folic acid","trying":{"suppFolicAcidMcg":400,"duration":"from at least 4 weeks before conception until week 12","dietFolateDfeMcg":330},"pregnant":{"folateDfeMcg":600,"suppFolicAcidMcg":400,"until":"week 12 of pregnancy, then diet-based PRI 600 ug DFE"},
   "ceiling":{"folicAcidSuppMcg":1000,"note":"EFSA UL 1000 ug/day for supplemental forms"},"escalation":"If a previous neural-tube-defect pregnancy, epilepsy medication or obesity: higher doses (e.g. 4-5 mg) are a DOCTOR decision; the app only flags.","affects":[{"target":"nutrition.targets.folateDfeMcg","op":"set","value":600},{"target":"supplements.suggest","op":"suggest","value":"folic acid 400 ug (trying/first trimester)"}],"sources":S("efsa-folate","efsa-ul")+[P(26662928,"De-Regil 2015, Periconceptional oral folate supplementation, Cochrane","10.1002/14651858.CD007950.pub3",2015)],"grade":"Strong"},
  {"id":"po.vitA","domain":"nutrition","title":"Vitamin A and retinoids","trying":{"vitAMcgRae":650,"policy":"no stand-alone preformed vitamin A supplements; avoid topical and oral retinoids"},"pregnant":{"vitAMcgRae":700,"policy":"no stand-alone retinol supplements; prenatal vitamin only; no oral retinoids ever; avoid topical retinoids"},
   "ceiling":{"vitAMcgRaePreformed":3000,"note":"EFSA 2024 UL 3000 ug RE/day preformed vitamin A; beta-carotene is not counted"},
   "affects":[{"target":"supplements.avoid","op":"avoid","value":"preformed vitamin A (retinol) supplements beyond a prenatal multivitamin"},{"target":"skin.avoid","op":"avoid","value":"retinol, retinal, tretinoin, adapalene, tazarotene, isotretinoin (oral)"},{"target":"skin.routine","op":"prefer","value":"azelaic acid, niacinamide, vitamin C, daily SPF"}],
   "sources":S("efsa-vita","efsa-ul")+[P(26215715,"Kaplan 2015, Pregnancy outcomes following first-trimester exposure to topical retinoids, Br J Dermatol","10.1111/bjd.14053",2015)],"grade":"Strong","note":"Oral retinoids (isotretinoin, acitretin) are teratogenic: contraindicated. Topical retinoids: a meta-analysis found no clear malformation signal but data are limited, so the app applies the precautionary 'avoid' (policy, flagged Moderate). Ingredient list is in the skin shelf DB."},
  {"id":"po.choline","domain":"nutrition","title":"Choline","trying":{"cholineMg":480,"note":"aim to reach 480 mg before conception (product decision; EFSA AI 480 applies in pregnancy)"},"pregnant":{"cholineMg":480},"ceiling":{"cholineMg":550,"note":"engine safety rail (docs/dna-engine.md); EFSA set no UL"},
   "affects":[{"target":"nutrition.targets.cholineMg","op":"set","value":480}],"sources":S("efsa-choline"),"grade":"Strong","note":"For lacto-ovo vegetarians eggs are the main source; soy, quinoa, peanuts, broccoli add."},
  {"id":"po.caffeine","domain":"nutrition","title":"Caffeine","trying":{"caffeineMgMax":200},"pregnant":{"caffeineMgMax":200},"ceiling":{"caffeineMgMax":200},"affects":[{"target":"nutrition.targets.caffeineMgMax","op":"set","value":200}],"sources":S("efsa-caffeine"),"grade":"Strong"},
  {"id":"po.iodine","domain":"nutrition","title":"Iodine","trying":{"iodineMcg":200,"supplementMcg":150,"note":"ETA: 150 ug/day iodine supplement for women planning pregnancy unless iodine-rich diet; check with doctor if thyroid disease"},"pregnant":{"iodineMcg":200,"supplementMcg":150},"ceiling":{"iodineMcg":600,"note":"EFSA UL 600 ug/day total"},
   "affects":[{"target":"nutrition.targets.iodineMcg","op":"set","value":200},{"target":"supplements.suggest","op":"suggest","value":"iodine 150 ug (ETA) if dairy/iodised-salt intake is low"}],"sources":S("efsa-iodine","efsa-ul","eta14"),"grade":"Strong","note":"Use iodised salt; do not take kelp supplements (iodine content very variable)."},
  {"id":"po.dha","domain":"nutrition","title":"DHA / omega-3","trying":{"dhaEpaMg":250},"pregnant":{"dhaEpaMg":350,"displayRangeMg":[350,450]},"ceiling":{"note":"EFSA: no concern up to 1 g DHA/day supplemental"},"affects":[{"target":"nutrition.targets.dhaEpaMg","op":"set","value":350},{"target":"supplements.suggest","op":"suggest","value":"algae-oil DHA (vegetarian)"}],"sources":S("efsa-fats","melina16")+[P(30480773,"Middleton 2018, Omega-3 fatty acid addition during pregnancy, Cochrane","10.1002/14651858.CD003402.pub3",2018)],"grade":"Strong"},
  {"id":"po.energyProtein","domain":"nutrition","title":"Energy, protein, water","pregnant":{"energyAddKcal":{"t1":70,"t2":260,"t3":500},"proteinAddG":{"t1":1,"t2":9,"t3":28},"waterL":2.3},"affects":[],"sources":S("efsa-drv"),"grade":"Strong","note":"Weight-loss goals are disabled when pregnant."},
  {"id":"po.otherNutrients","domain":"nutrition","title":"Other nutrient changes","pregnant":{"vitCMg":105,"b6Mg":1.8,"riboflavinMg":1.9,"b12Mcg":4.5,"zincMg":12.6,"copperMg":1.5},"unchanged":["iron 16 mg (ferritin decides supplements)","calcium 950 mg","vitamin D 15 ug","magnesium 300 mg","selenium 70 ug"],"affects":[],"sources":S("efsa-drv"),"grade":"Strong"},
  {"id":"po.alcohol","domain":"nutrition","title":"Alcohol","trying":{"alcoholDrinksPerWeekMax":0},"pregnant":{"alcoholDrinksPerWeekMax":0},"affects":[{"target":"nutrition.targets.alcoholDrinksPerWeekMax","op":"set","value":0}],"sources":S("who-alcohol-eu"),"grade":"Strong"},
  {"id":"po.foodSafety","domain":"nutrition","title":"Food safety (lacto-ovo specific)","pregnant":{"avoid":["unpasteurised milk and soft cheeses","mould-ripened or blue soft cheeses unless cooked","raw or runny eggs","raw sprouts","unwashed raw vegetables","pate and ready-to-eat deli salads kept for days"],"note":"Listeria risk; pasteurised hard cheeses, yoghurt and fully cooked eggs are fine."},"affects":[{"target":"diet.avoid","op":"avoid","value":"listeria-risk foods"}],"sources":S("ecdc-listeria"),"grade":"Strong"},
  {"id":"po.activity","domain":"fitness","title":"Physical activity","pregnant":{"aerobicModerateMinWeek":150,"avoid":["contact sports","hot yoga and sauna over 15 minutes (hyperthermia)","long supine exercise after the first trimester","scuba diving"]},"affects":[{"target":"fitness.note","op":"flag","value":"pregnancy-safe training"}],"sources":S("who-pa"),"grade":"Strong","note":"Avoid list is a precaution; sauna item rests on emerging evidence, hence conservative."},
  {"id":"po.skinOther","domain":"skin","title":"Other skin ingredients","pregnant":{"avoid":["hydroquinone","oral isotretinoin/acitretin","high-concentration or large-area salicylic acid (> 2 % leave-on over large areas; peels)","chemical peels with high-dose acids"],"ok":["azelaic acid","niacinamide","vitamin C","glycolic/lactic acid at cosmetic strengths","benzoyl peroxide (small areas)","mineral and chemical SPF"]},"affects":[{"target":"skin.avoid","op":"avoid","value":"pregnancy-unsafe ingredients"}],"sources":S("aad-sunscreen"),"grade":"Moderate","note":"Dermatology practice guidance (precautionary); the app's ingredient DB records the reasoning per ingredient. Not an EU regulatory list."},
  {"id":"po.creatine","domain":"supplements","title":"Creatine and optional supplements","pregnant":{"avoid":"creatine and any non-prenatal 'optional tip' supplement unless the doctor agrees"},"affects":[{"target":"supplements.avoid","op":"avoid","value":"optional supplements while pregnant/trying (insufficient safety data)"}],"sources":S("efsa-drv"),"grade":"Moderate","note":"Absence-of-data policy: optional research tips are switched off when trying/pregnant."}
 ],
 "researchGate":"All items with use=optionalTip and domain supplements or training intensity are hidden when pregnancy state is trying or pregnant unless their applicability.pregnancy includes that state."
}
meta={"schema":"wellbee-evidence-baseline/1","releaseId":"evidence-2026.11.0","generated":REVIEWED,"language":"en","hrStatus":"Croatian strings (statement.hr) are NOT yet written; keys are `id`-based i18n lookups","profile":{"sex":"female","age":29,"heightCm":160,"diet":"lacto-ovo vegetarian","country":"HR","latitudeApprox":45,"pregnancyStates":["not_pregnant","trying","pregnant","lactating"],"ageBand":"adult woman 18-50 (EFSA 18-24 and >=25 sub-bands where they differ; premenopausal)"},
 "authorityOrder":["EFSA/SCF (DRVs, ULs)","WHO","NIH/IOM DRIs (only where EFSA is silent: iron vegetarian factor)","AASM/NSF (sleep)","ACSM/WHO (activity)","AHA/ACC and ESC/EAS/ESH (cardio)","Dermatology consensus (AAD, EU Commission recommendation)","Croatian HZJZ/Ministry of Health for national programmes"],
 "unitNotes":{"vitD":"EFSA gives ug; engine target is IU (1 ug = 40 IU)","energy":"EFSA gives MJ; engine kcal (1 MJ = 238.83 kcal)","folate":"ug DFE = ug food folate + 1.7 x ug folic acid"},
 "howToReadItems":"`value` is the non-pregnant baseline for her profile; `variants` give pregnant/lactating; `upperLimit` is clamped by the engine on the SUPPLEMENTAL or TOTAL basis stated in `appliesTo`; `affects` uses the same target paths as the DNA rules (op set/add/min/max/prefer/avoid/flag/suggest).",
 "verification":"EFSA values cross-checked against the EFSA DRV summary v4 (2017) and UL summary v11 (Aug 2025) PDFs; WHO/ISBN pages and PubMed IDs checked; items marked verified:false in nationalSpecific need local confirmation."}
vocab=sorted({a["target"] for it in items+screen+PO["overrides"] for a in it.get("affects",[])})
out={"meta":meta,"items":items,"screening":screen,"pregnancyOverrides":PO,"sources":{k:v for k,v in SRC.items()}}
json.dump(out,open("/Volumes/KINGSTON/Projects/Tihana/WellBee/docs/evidence/baseline.json","w"),indent=1,ensure_ascii=False)
print(len(items),len(screen),len(PO["overrides"]));print("\n".join(vocab))
