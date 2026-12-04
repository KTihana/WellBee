# Source of src/data/products/ingredients.json. Run: python3 -I scripts/skin/knowledge.py
# Every entry has at least one source that was opened and read (PubMed abstracts / DermNet). Claims stay inside what the source says.
import json
def e(id, kind, names, label, does, good, caution, pmids, flag=None, urls=None):
    d = {"id": id, "kind": kind, "names": names, "label": label, "does": does, "good": good}
    if caution: d["caution"] = caution
    if flag: d["flag"] = flag
    d["sources"] = [{"pmid": p} for p in pmids] + (urls or [])
    return d
L = lambda en, hr: {"en": en, "hr": hr}
PREG = L("If you are pregnant or trying, ask your doctor before using it.", "Ako si trudna ili pokušavaš zatrudnjeti, prvo pitaj liječnika.")
E_ = []
E_.append(e("niacinamide","both",["niacinamide","nicotinamide"],L("Niacinamide","Niacinamid"),
 L("A form of vitamin B3 that supports the skin barrier and evens out tone.","Oblik vitamina B3 koji podupire kožnu barijeru i ujednačava ton."),
 L("Redness, uneven tone, fine lines","Crvenilo, neujednačen ton, fine linije"),None,["16029679","12100180"]))
E_.append(e("retinoid","skin",["retinol","retinal","retinaldehyde","hydroxypinacolone retinoate","tretinoin","adapalene"],L("Retinoid (vitamin A)","Retinoid (vitamin A)"),
 L("A vitamin A that helps smooth fine lines.","Vitamin A koji pomaže izgladiti fine linije."),
 L("Fine lines, uneven texture","Fine linije, neujednačena tekstura"),
 L("Can sting and dry the skin, so start slowly and wear sunscreen. If you are pregnant or trying, ask your doctor before using it.","Može peckati i sušiti kožu pa kreni polako i koristi kremu sa zaštitom od sunca. Ako si trudna ili pokušavaš zatrudnjeti, prvo pitaj liječnika."),
 ["17515510","29947134"]))
E_.append(e("aha","skin",["glycolic acid","lactic acid","mandelic acid"],L("Fruit and milk acids (AHA)","Voćne i mliječne kiseline (AHA)"),
 L("Acids that loosen dead surface cells and improve texture.","Kiseline koje otpuštaju mrtve stanice s površine i poboljšavaju teksturu."),
 L("Dull, rough or uneven skin","Dosadna, gruba ili neujednačena koža"),
 L("Can irritate, so start with a low strength.","Mogu nadražiti pa počni slabijom jačinom."),["39050562"]))
E_.append(e("salicylic","both",["salicylic acid"],L("Salicylic acid (BHA)","Salicilna kiselina (BHA)"),
 L("A beta hydroxy acid used for breakouts.","Beta hidroksi kiselina koja se koristi kod akni."),
 L("Breakouts and clogged pores","Akne i začepljene pore"),
 L("If you are pregnant or trying, ask your doctor before using it.","Ako si trudna ili pokušavaš zatrudnjeti, prvo pitaj liječnika."),["38300170"]))
E_.append(e("azelaic","skin",["azelaic acid"],L("Azelaic acid","Azelainska kiselina"),
 L("An acid used for breakouts and the dark marks they leave.","Kiselina koja se koristi kod akni i tamnih mrlja koje ostave."),
 L("Breakouts, dark marks after pimples","Akne, tamne mrlje nakon prišteva"),None,["26897386","21637899"]))
E_.append(e("vitc","skin",["ascorbic acid","l-ascorbic acid","ascorbyl glucoside","sodium ascorbyl phosphate","magnesium ascorbyl phosphate","ascorbyl tetraisopalmitate","3-o-ethyl ascorbic acid","tetrahexyldecyl ascorbate"],L("Vitamin C","Vitamin C"),
 L("An antioxidant that may modestly improve sun-damaged skin over months.","Antioksidans koji tijekom mjeseci može blago poboljšati kožu oštećenu suncem."),
 L("Dull tone, sun damage","Dosadan ton, oštećenje od sunca"),None,["12823436"]))
E_.append(e("ha","both",["hyaluronic acid","sodium hyaluronate","sodium hyaluronate crosspolymer","hydrolyzed hyaluronic acid"],L("Hyaluronic acid","Hijaluronska kiselina"),
 L("Holds water on the skin so it feels hydrated and plump.","Veže vodu na koži pa je koža hidratizirana i napeta."),
 L("Dry, tight skin","Suha, zategnuta koža"),None,["36200921"]))
E_.append(e("ceramide","skin",["ceramide np","ceramide ap","ceramide eop","ceramide ng","ceramide ns","ceramide as","ceramide 1","ceramide 2","ceramide 3","ceramide 6 ii","phytosphingosine"],L("Ceramides","Ceramidi"),
 L("Skin-own fats that help the barrier keep moisture in.","Masti koje koža sama stvara i koje pomažu barijeri zadržati vlagu."),
 L("Dry or sensitive skin","Suha ili osjetljiva koža"),None,["37717558","39912256"]))
E_.append(e("peptide","both",["peptide","tripeptide","tetrapeptide","pentapeptide","hexapeptide","palmitoyl","acetyl hexapeptide-8","copper tripeptide-1"],L("Peptides","Peptidi"),
 L("Short protein pieces that signal skin to make more collagen.","Kratki dijelovi proteina koji koži šalju signal da stvara više kolagena."),
 L("Firmness and fine lines","Čvrstoća i fine linije"),None,["34382523"]))
E_.append(e("panthenol","both",["panthenol","dexpanthenol","d-panthenol","pro-vitamin b5","provitamin b5"],L("Panthenol (vitamin B5)","Pantenol (vitamin B5)"),
 L("Soothes and helps the skin barrier recover.","Smiruje i pomaže oporavku kožne barijere."),
 L("Dry or irritated skin","Suha ili nadražena koža"),None,["12113650"]))
E_.append(e("centella","skin",["centella asiatica","centella asiatica extract","madecassoside","asiaticoside","madecassic acid","asiatic acid"],L("Centella (cica)","Centella (cica)"),
 L("A traditional plant studied for helping small wounds heal.","Tradicionalna biljka koju se proučava zbog zacjeljivanja malih rana."),
 L("Irritated or healing skin","Nadražena koža ili koža u zacjeljivanju"),None,["24399761"]))
E_.append(e("squalane","skin",["squalane","squalene"],L("Squalane","Skvalan"),
 L("A light oil that softens and hydrates.","Lagano ulje koje zaglađuje i hidratizira."),
 L("Dry skin","Suha koža"),None,["22361190"]))
E_.append(e("glycerin","both",["glycerin","glycerol"],L("Glycerin","Glicerin"),
 L("Draws water into the skin; improves dry skin.","Privlači vodu u kožu i poboljšava suhu kožu."),
 L("Dry or winter-rough skin","Suha koža ili koža gruba zimi"),None,["18510666"]))
E_.append(e("urea","skin",["=urea"],L("Urea","Urea"),
 L("Moisturises at low strength and smooths rough patches at higher strength.","Hidratizira u maloj jačini, a u većoj zaglađuje grube dijelove."),
 L("Rough or very dry skin","Gruba ili jako suha koža"),None,["30378232"]))
E_.append(e("bpo","skin",["benzoyl peroxide"],L("Benzoyl peroxide","Benzoil peroksid"),
 L("A strongly recommended acne treatment.","Snažno preporučen tretman za akne."),
 L("Breakouts","Akne"),
 L("Can dry and irritate, and it bleaches towels and pillowcases.","Može sušiti i nadražiti, a izbljeđuje ručnike i jastučnice."),["38300170"],urls=[{"url":"https://dermnetnz.org/topics/benzoyl-peroxide","label":"DermNet"}]))
E_.append(e("txa","skin",["tranexamic acid"],L("Tranexamic acid","Traneksamična kiselina"),
 L("Studied for dark patches (melasma).","Proučava se kod tamnih mrlja (melazma)."),
 L("Dark patches","Tamne mrlje"),None,["37026889"]))
E_.append(e("bakuchiol","skin",["bakuchiol"],L("Bakuchiol","Bakuchiol"),
 L("A plant-based option that compared with retinol in one trial, with less stinging.","Biljna alternativa koja je u jednom ispitivanju bila usporediva s retinolom, uz manje peckanja."),
 L("Fine lines, uneven tone","Fine linije, neujednačen ton"),None,["29947134"]))
E_.append(e("spf","skin",["zinc oxide","titanium dioxide","avobenzone","butyl methoxydibenzoylmethane","octocrylene","homosalate","ethylhexyl triazone","bis-ethylhexyloxyphenol methoxyphenyl triazine","diethylamino hydroxybenzoyl hexyl benzoate","ethylhexyl salicylate","ethylhexyl methoxycinnamate","drometrizole trisiloxane","methylene bis-benzotriazolyl tetramethylbutylphenol"],L("Sun filter","UV filtar"),
 L("Blocks UV light; daily use slows skin ageing.","Blokira UV svjetlo; svakodnevna uporaba usporava starenje kože."),
 L("Sun protection","Zaštita od sunca"),None,["23732711","21135266"]))
E_.append(e("fragrance","both",["parfum","fragrance","linalool","limonene","geraniol","citronellol","citral","eugenol","coumarin","hexyl cinnamal","benzyl salicylate","isoeugenol","alpha-isomethyl ionone","butylphenyl methylpropional","benzyl benzoate","farnesol","amyl cinnamal"],L("Fragrance","Miris"),
 L("Adds scent; it can be a trigger for allergic skin reactions.","Dodaje miris, a može biti okidač alergijskih reakcija kože."),
 L("Nothing for the skin","Ništa za kožu"),
 L("A known cause of contact allergy. Skip if your skin is sensitive.","Poznat uzrok kontaktne alergije. Preskoči ako ti je koža osjetljiva."),["25207685"],flag="caution"))
E_.append(e("essential-oil","both",["lavandula angustifolia oil","lavender oil","ylang ylang","cananga odorata","cymbopogon","lemongrass","jasminum","jasmine","santalum album","sandalwood","eugenia caryophyllus","clove","citrus aurantium","orange peel","lemon peel","mentha piperita","peppermint","eucalyptus","melaleuca alternifolia","essential oil"],L("Essential oil","Eterično ulje"),
 L("Plant scent oils; some can cause skin allergy.","Biljna mirisna ulja; neka mogu izazvati alergiju kože."),
 L("Scent only","Samo miris"),
 L("Some are contact allergens, so patch test first.","Neka su kontaktni alergeni pa prvo testiraj na malom dijelu kože."),["35417610"],flag="caution"))
E_.append(e("sls","both",["sodium lauryl sulfate","sodium lauryl sulphate"],L("Sodium lauryl sulfate","Natrijev lauril sulfat"),
 L("A strong cleansing agent that doctors use as a standard skin irritant in tests.","Jako sredstvo za čišćenje koje liječnici koriste kao standardni nadražujući agens u testovima."),
 L("Deep cleansing","Dubinsko čišćenje"),
 L("Can irritate sensitive skin and scalp.","Može nadražiti osjetljivu kožu i vlasište."),["31562780"],flag="caution"))
# hair
E_.append(e("silicone","hair",["dimethicone","amodimethicone","dimethiconol","cyclopentasiloxane","cyclohexasiloxane","cyclomethicone","phenyl trimethicone"],L("Silicones","Silikoni"),
 L("Coat the hair for slip and shine.","Oblažu kosu za bolje češljanje i sjaj."),
 L("Frizz, tangles, shine","Neposlušna kosa, čvorići, sjaj"),None,["25878443"]))
E_.append(e("protein","hair",["hydrolyzed keratin","hydrolyzed wheat protein","hydrolyzed silk","hydrolyzed collagen","hydrolyzed soy protein","hydrolyzed rice protein","hydrolyzed vegetable protein"],L("Hydrolysed proteins","Hidrolizirani proteini"),
 L("Small protein pieces used in conditioners to strengthen the feel of hair.","Mali dijelovi proteina u regeneratorima koji kosi daju osjećaj snage."),
 L("Dry, damaged-feeling hair","Suha kosa koja djeluje oštećeno"),None,["25878443"]))
E_.append(e("coconut-oil","hair",["cocos nucifera oil","coconut oil"],L("Coconut oil","Kokosovo ulje"),
 L("Soaks into the hair and reduces protein loss from washing.","Prodire u kosu i smanjuje gubitak proteina pri pranju."),
 L("Brittle, dry hair","Lomljiva, suha kosa"),None,["12715094","35816075"]))
E_.append(e("argan-oil","hair",["argania spinosa kernel oil","argan oil"],L("Argan oil","Arganovo ulje"),
 L("Popular for shine and softness, but studies have not shown clear benefits for hair.","Popularno za sjaj i mekoću, ali studije nisu pokazale jasnu korist za kosu."),
 L("Shine and feel","Sjaj i osjećaj kose"),None,["35816075"]))
E_.append(e("ketoconazole","hair",["ketoconazole"],L("Ketoconazole","Ketokonazol"),
 L("An anti-fungal shown to work on dandruff.","Antifungik koji djeluje protiv prhuti."),
 L("Dandruff","Prhut"),None,["8245236","27148560"]))
E_.append(e("zpt","hair",["zinc pyrithione"],L("Zinc pyrithione","Cinkov pirition"),
 L("An anti-dandruff ingredient shown to reduce flaking.","Sastojak protiv prhuti koji smanjuje ljuštenje."),
 L("Dandruff","Prhut"),None,["3158327","27148560"]))
E_.append(e("selenium","hair",["selenium sulfide","selenium disulfide"],L("Selenium sulfide","Selenijev sulfid"),
 L("An anti-dandruff ingredient shown to work.","Sastojak protiv prhuti za koji je pokazano da djeluje."),
 L("Dandruff","Prhut"),None,["8245236"]))
E_.append(e("caffeine","hair",["caffeine"],L("Caffeine","Kofein"),
 L("In one small study, a caffeine and adenosine shampoo reduced hair loss.","U jednoj maloj studiji šampon s kofeinom i adenozinom smanjio je gubitak kose."),
 L("Thinning hair","Rjeđa kosa"),None,["38764299"]))
E_.append(e("rosemary","hair",["rosmarinus officinalis leaf oil","rosmarinus officinalis oil","rosemary oil","rosmarinus officinalis leaf extract"],L("Rosemary","Ružmarin"),
 L("One small trial found rosemary oil comparable to minoxidil 2% after 6 months; the evidence is thin.","Jedno malo ispitivanje pokazalo je da je ružmarinovo ulje nakon 6 mjeseci usporedivo s minoksidilom 2%; dokazi su slabi."),
 L("Thinning hair","Rjeđa kosa"),
 L("Evidence is for the oil, not for a little extract in a shampoo.","Dokaz vrijedi za ulje, ne za malo ekstrakta u šamponu."),["25842469"]))
E_.append(e("sles","both",["sodium laureth sulfate","ammonium laureth sulfate"],L("Laureth sulfate (SLES)","Laureth sulfat (SLES)"),
 L("A common foaming cleanser that can irritate skin when not well formulated.","Uobičajeno sredstvo za pjenjenje koje može nadražiti kožu ako nije dobro formulirano."),
 L("Foaming cleansing","Pjenušavo čišćenje"),
 L("Can irritate sensitive skin and scalp.","Može nadražiti osjetljivu kožu i vlasište."),["20634505","11278060"]))
E_.append(e("arbutin","skin",["alpha-arbutin","alpha arbutin","arbutin"],L("Arbutin","Arbutin"),
 L("A skin-lightening ingredient studied for dark marks.","Sastojak za posvjetljivanje studiran kod tamnih mrlja."),
 L("Dark marks, uneven tone","Tamne mrlje, neujednačen ton"),
 L("Rarely causes dermatitis; in some products it can release hydroquinone.","Rijetko izaziva dermatitis; u nekim proizvodima može osloboditi hidrokinon."),["34356362","33724594"]))
E_.append(e("bond","hair",["bis-aminopropyl diglycol dimaleate"],L("Bond builder","Bond builder"),
 L("Sold as a hair repair ingredient; in one lab study it made the hair surface look smoother, but did not prove it rebuilds bonds.","Prodaje se kao sastojak za popravak kose; u jednoj laboratorijskoj studiji površina kose izgledala je glađe, ali nije dokazano da obnavlja veze."),
 L("Bleached or damaged-looking hair","Kosa oštećena izbjeljivanjem"),None,["33279560"]))
E_.append(e("heat-polymer","hair",["vp/acrylates/lauryl methacrylate copolymer","polyquaternium-55","polyquaternium-28","pvm/ma copolymer"],L("Heat-protect polymer","Polimer za zaštitu od topline"),
 L("Polymers that in a lab study reduced hair breakage from flat ironing.","Polimeri koji su u laboratorijskoj studiji smanjili lomljenje kose pri ravnanju glačalom."),
 L("Heat styling","Oblikovanje toplinom"),None,["21635854"]))
json.dump({"v":1,"items":E_}, open("src/data/products/ingredients.json","w"), ensure_ascii=False, indent=0, separators=(",",":"))
print(len(E_))
