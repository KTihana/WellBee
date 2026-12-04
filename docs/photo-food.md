# Photo food suggestions (on-device)

Camera button next to the mic in Add food (Nutrition). Take or pick a photo, get the top 3 foods; one tap logs one into the current meal (Added, Undo). "None of these" opens search prefilled. Nothing is logged without a tap.

## Pipeline
`PhotoPicks.tsx` (hidden file input, `accept="image/*"`; on iPhone Safari the system sheet offers Take Photo / Photo Library) -> `lib/vision/engine.ts` (decode with EXIF rotation, short side 256 px, RGBA in memory) -> `lib/vision/food.worker.ts` (Web Worker, transformers.js image-classification, onnxruntime-web WASM) -> top 10 Food-101 labels with probabilities -> `photoSuggest.ts` (map to our food DB, dedupe, top 3, default portion).

## Model
`juan1211/pratos-convnext-tiny-food101`: ConvNeXt-Tiny fine-tuned on Food-101, int8 ONNX.
- Size: 34 MB (`onnx/model_quantized.onnx`), plus tiny config files. Loaded lazily on first use, then cached by the browser (Cache Storage); first time shows "Getting photo ready... n%".
- Accuracy (model card, 25,250 Food-101 test photos): top-1 87.3%, top-5 97.8%. The int8 file gives the same first guess as fp32 on 98.6% of 500 test photos.
- License: Apache-2.0 (model card; base `facebook/convnext-tiny-224` is Apache-2.0). Training data Food-101 (ETH Zurich) is published for research use; the weights' license is Apache-2.0, which allows this use in the app. Revisit if WellBee is ever distributed commercially.
- Alternatives checked: `onnx-community/swin-finetuned-food101-ONNX` (Apache-2.0, 93 MB int8, 91.4%): more accurate, 3x bigger. MobileNetV2 Food-101 (10 MB, 76% top-1): too weak.
- Fetched by `npm run models:fetch` (`-- --only food` for just this one) into `models/` (gitignored), served from `/models` by our own server. `allowRemoteModels = false`: no third-party host.

## Mapping and vegetarian filter (`photoLabels.ts`, `photoSuggest.ts`)
She is lacto-ovo vegetarian, so meat, fish and seafood dishes (27 of the 101 labels) are never suggested: they are dropped from the model's top 10 and the rest renormalised, then the top 3 are shown. If the photo is confidently meat or fish (best guess such a dish at 50% or more, or those dishes hold 60% or more of the top 10), no rows are shown and plain search stays.
Every other label (74) has a mapping: either one ready-made food (ice cream, hummus, waffles) or a composed dish of 2-4 database ingredients with typical grams for one serving (caprese: tomato, mozzarella, olive oil, basil; pizza: flour, tomato sauce, mozzarella, olive oil). Dishes often made with meat show the vegetarian version (pizza margherita, veggie burger, bean tacos, veggie ramen, veggie sushi, spaghetti with tomato or lentil sauce). A composed dish is one row with total kcal; a tap logs one entry per ingredient (source `photo`) in the current meal with a single Undo. Single foods show the database name, default portion (one piece for counted foods, else the usual serving or her last amount) and kcal. Gram amounts are rough, typical servings, not measurements.
Limits: Food-101 is mostly restaurant dishes; plain fruit, vegetables, bread and raw ingredients are not among its 101 classes.

## Privacy
The picture is decoded to small pixels in memory, classified and dropped. Not uploaded, not stored (the app keeps no meal photos; only encrypted progress photos in Fitness exist, a separate feature). No photo cache, no thumbnail.

## Tests
`src/features/nutrition/photoSuggest.test.ts` (label mapping vs the model's config, ranking, dedupe, fallback, logging). Headless: `node scripts/shots/food-photo.mjs [--phone] [--mono] [--webkit] [--hr] [--shots] [--all]` feeds `tests/fixtures/food-photos/` (CC0 / public domain, `LICENSES.md`) through the real model; first-run top-1 was right for cheesecake, french fries, guacamole, ice cream; the hamburger photo shows veggie burger.
