# Food data provenance and limitations

The built-in food table is a product-planning dataset, not a laboratory database. Values represent common foods and practical portions; recipes and brands can differ materially.

Fields `k`, `p`, `f`, `cb`, and `fb` describe energy, protein, fat, carbohydrate, and fiber per 100 g. The quality fields `na`, `sf`, and `sug` are explicit only where present. When absent, the UI's quality indicator uses documented heuristics and must remain labelled as an estimate.

## Provenance policy for future records

Every new or revised record should be reviewed against a named authoritative composition source or a photographed manufacturer label and should carry, in a versioned source table:

- stable product ID;
- source organization or brand;
- source URL or label reference;
- retrieval/review date;
- prepared/raw basis and serving basis;
- confidence: measured label, authoritative database, recipe estimate, or heuristic;
- reviewer and change reason.

The current legacy table does not yet provide that metadata per record. Until it does, sodium, saturated-fat, and free-sugar totals must not be represented as clinical measurements. Version history belongs in Git and material data changes belong in [CHANGELOG.md](CHANGELOG.md).

## Reviewed quality metrics

USDA FoodData Central SR Legacy reference values reviewed on 2026-12-01. Sodium and saturated fat are per 100 g of the stated food. Free sugar is zero for the plain oil and intact, unsweetened produce according to the [WHO definition](https://www.who.int/news-room/fact-sheets/detail/healthy-diet).

| Product ID | Food and basis | Source | Sodium (mg) | Saturated fat (g) | Free sugar (g) |
| --- | --- | --- | ---: | ---: | ---: |
| `f01` | Plain olive oil | [USDA FDC 171413](https://fdc.nal.usda.gov/food-details/171413/nutrients) | 2 | 13.808 | 0 |
| `v01` | Raw cucumber with peel | [USDA FDC 168409](https://fdc.nal.usda.gov/food-details/168409/nutrients) | 2 | 0.037 | 0 |
| `r01` | Raw apple with skin | [USDA FDC 171688](https://fdc.nal.usda.gov/food-details/171688/nutrients) | 1 | 0.028 | 0 |

Each daily quality card reports how many nonzero portions use an estimated value for that metric. Explicit values on other legacy records can still be approximations. Brand-specific ingredients and cross-contact are outside the preset data. Built-in dietary exclusions are recorded on individual products and recipes under `excludes`.

## Records corrected on 2026-12-25

These older records had more fibre than total carbohydrate, which cannot be. Their energy, protein, fat, carbohydrate and fibre now follow USDA SR Legacy. Values were read through a copy of the USDA table, not on the FDC site itself.

| Product ID | Food | Source |
| --- | --- | --- |
| `f07` | Hazelnuts or filberts | USDA FDC 170581 |
| `f11` | Flaxseed | USDA FDC 169414 |
| `v11` | Spinach, raw | USDA FDC 168462 |
| `v12` | White mushrooms, raw | USDA FDC 169251 |

## Records added on 2026-12-16

Values per 100 g were read on 2026-12-16. `cb` is carbohydrate by difference. Each record also carries its source in `source`.

| Product ID | Food | Source |
| --- | --- | --- |
| `p43` | Tilapia, raw | [USDA FDC 175176](https://fdc.nal.usda.gov/food-details/175176/nutrients) |
| `p44` | Rainbow trout, farmed, raw | [USDA FDC 173717](https://fdc.nal.usda.gov/food-details/173717/nutrients) |
| `p45` | Shrimp, cooked | [USDA FDC 175180](https://fdc.nal.usda.gov/food-details/175180/nutrients) |
| `p46` | Squid, raw | [USDA FDC 174223](https://fdc.nal.usda.gov/food-details/174223/nutrients) |
| `p47` | Rabbit, domesticated, raw | [USDA FDC 172521](https://fdc.nal.usda.gov/food-details/172521/nutrients) |
| `p48` | Frankfurter, meat | [USDA FDC 172968](https://fdc.nal.usda.gov/food-details/172968/nutrients) |
| `p14` | Atlantic mackerel, cooked, dry heat | [USDA FDC 175120](https://fdc.nal.usda.gov/food-details/175120/nutrients) |
| `c34` | Mashed potatoes with whole milk and butter | [USDA FDC 168555](https://fdc.nal.usda.gov/food-details/168555/nutrients) |
| `c35` | Pasta, dry, enriched (vermicelli) | [USDA FDC 169736](https://fdc.nal.usda.gov/food-details/169736/nutrients) |
| `c36` | Rice noodles, dry | [USDA FDC 169742](https://fdc.nal.usda.gov/food-details/169742/nutrients) |
| `c37` | Soba noodles, dry | [USDA FDC 168906](https://fdc.nal.usda.gov/food-details/168906/nutrients) |
| `c38` | Sweet potato, baked in skin | [USDA FDC 168483](https://fdc.nal.usda.gov/food-details/168483/nutrients) |
| `c39` | Corn flakes (contains about 8 g sugars) | [USDA FDC 174648](https://fdc.nal.usda.gov/food-details/174648/nutrients) |
| `c40` | Muesli (FAMILIA; total sugars 23.2 g, incl. dried fruit) | [USDA FDC 169076](https://fdc.nal.usda.gov/food-details/169076/nutrients) |
| `d20` | Greek yogurt, plain, whole milk | [USDA FDC 171304](https://fdc.nal.usda.gov/food-details/171304/nutrients) |
| `d21` | Cottage cheese, 2% milkfat | [USDA FDC 172182](https://fdc.nal.usda.gov/food-details/172182/nutrients) |
| `f30` | Avocado, raw | [USDA FDC 171705](https://fdc.nal.usda.gov/food-details/171705/nutrients) |
| `f31` | Pistachios, raw | [USDA FDC 170184](https://fdc.nal.usda.gov/food-details/170184/nutrients) |
| `f32` | Chia seeds, dried | [USDA FDC 170554](https://fdc.nal.usda.gov/food-details/170554/nutrients) |
| `f33` | Sesame seeds, whole | [USDA FDC 170150](https://fdc.nal.usda.gov/food-details/170150/nutrients) |
| `f34` | Pork backfat, raw (sodium left to the salted-fat estimate) | [USDA FDC 167811](https://fdc.nal.usda.gov/food-details/167811/nutrients) |
| `v41` | Tomatoes, canned in tomato juice | [USDA FDC 170051](https://fdc.nal.usda.gov/food-details/170051/nutrients) |
| `r35` | Pomegranate, raw | [USDA FDC 169134](https://fdc.nal.usda.gov/food-details/169134/nutrients) |
| `r36` | Pineapple, raw | [USDA FDC 169124](https://fdc.nal.usda.gov/food-details/169124/nutrients) |
| `r37` | Nectarine, raw | [USDA FDC 169914](https://fdc.nal.usda.gov/food-details/169914/nutrients) |
| `r38` | Blackberries, raw | [USDA FDC 173946](https://fdc.nal.usda.gov/food-details/173946/nutrients) |
| `d22` | Ayran 1% | Manufacturer label, «Гормолзавод №1», via zakaz.ua |
| `d23` | Vanilla protein pudding | Manufacturer label, Ehrmann High Protein |
| `d24` | Vanilla curd dessert 7% | Manufacturer label, «Наше», via zakaz.ua |
| `m32`–`m38` | Pelmeni, Olivier, meat patty, roast chicken, goulash, kapusniak, pea soup | Calculated from the recipe ingredients and yield; flour from [USDA FDC 168894](https://fdc.nal.usda.gov/food-details/168894/nutrients) |

## Allergen tags (2026-12-16)

`ALLERGEN_TAGS` in `food-data.js` adds allergen tags after the product table; dishes then inherit every tag of their recipe parts. Rule: tag a product when the allergen is an ingredient, and also when its usual label carries a "may contain" warning for nuts or peanuts or for gluten-containing cereals. For a generic product (chocolate, sweets, cakes, frankfurters, ham) the tag follows the typical recipe, because brands differ and an allergy filter should over-exclude rather than miss.

Branded labels checked (UK retailer label PDFs or the manufacturer page):

| Product | Contains | May contain | Source |
|---|---|---|---|
| Mars | barley, eggs, milk, soya | peanuts | https://www.onestop.co.uk/wp-content/uploads/Mars-Chocolate-Bar-51g-380332.pdf |
| Snickers | eggs, milk, peanuts, soya | | https://www.onestop.co.uk/wp-content/uploads/Snickers-Chocolate-Bar-48g-380333.pdf |
| Twix | milk, soya, wheat | almonds, barley, gluten, hazelnuts, oats | https://www.onestop.co.uk/wp-content/uploads/Twix-Chocolate-Biscuit-Twin-Bars-50g-378461.pdf |
| KitKat Chunky | milk, wheat | nuts, peanuts | https://www.onestop.co.uk/wp-content/uploads/Kit-Kat-Chunky-4-x-32g-128g-403646.pdf |
| Bounty | milk, soya | | https://www.onestop.co.uk/wp-content/uploads/Bounty-Coconut-Milk-Chocolate-Duo-Bar-57g-221350.pdf |
| Kinder Bueno | hazelnuts, wheat, milk, soy lecithin | | https://www.kinder.com/me/en/kinder-bueno |
| Oreo | soya, wheat | milk | https://www.onestop.co.uk/wp-content/uploads/Oreo-Original-Sandwich-Biscuits-154g-368891.pdf |
| M&M's Peanut | milk, peanuts, soya | almonds, hazelnuts | https://www.onestop.co.uk/wp-content/uploads/MandMs-Peanut-Chocolate-Pouch-Bag-125g-397420.pdf |
| Milka Alpine Milk | hazelnuts, milk, soya | other nuts, gluten | https://www.ocado.com/products/milka-alpine-milk-chocolate-bar/14286011 |
| Nutella | hazelnuts, milk, soya | | https://www.nutella.com/uk/en/products/nutella |

Ukrainian packaging can differ from these UK labels; the tags follow the stricter reading. Sesame (f33, hummus vp11) has no preset yet.

## v63 selection rules

The catalog keeps the conservative union of tags in `excludes`. The `contains` list describes ingredients in the reference recipe or usual formulation. The `mayContain` list covers potential traces and variable formulations. Both apply to allergy presets. These are planning estimates. Check the exact packaging and recipe before relying on any selection. The three generic bakery products s20, s21 and s22 have no confirmed egg-free formulation, so vegan menus omit them.

The `cuisine` profile groups foods by flavor, role and meal. Preparation times are rough estimates in minutes, using the longest component for a meal prepared in parallel. Local month ranges include both endpoints and can span New Year. The planner uses the device month. It prefers in-season ingredients when available and keeps manual selection available throughout the year.

### Dish planner and recipe nutrition (v64)

For recipes with weighed parts, kcal, protein, fat, carbs and fibre per 100 g are the sum of ingredient values multiplied by each ingredient weight, divided by the finished recipe yield in grams. The same numbers drive the professional planner and dish drafts. Water evaporation changes the denominator, not the ingredient totals. Losses during cooking, oil retained in the pan, fibre variations and actual yield are not measured here. The noncaloric sweetener amount is a recipe assumption. Pantry-only inputs use approximate generic USDA SR Legacy equivalents ([FoodData Central](https://fdc.nal.usda.gov/)); do not substitute brand-specific values silently. Shopping expands each recipe by serving weight ÷ declared yield. The appended quick recipes are also estimates; custom recipes use the user's measured yield.

### Shopping weights of ready dishes (v100)

`BUY_AS` in food-data.js turns ready dishes into the foods people buy. Only the shopping list uses it; menu nutrition stays as in the tables above. Grams per 100 g of the ready dish (vegetables are peeled weight):

| ID | Bought as | Source and check |
|---|---|---|
| `c34` | 85.5 g raw potatoes, 15 g milk, 4.6 g butter 82% | Potatoes and milk: school recipe card 10.22, yield 1000 g ([recipe cards on znaimo.gov.ua](https://znaimo.gov.ua/media/Документи/Техкарти/Категорія%20гарніри%20ТК%2010.1-10.54.pdf)). The card has 2.5 g butter; 4.6 g brings fat to the 4.22 g of FDC 168555. Sum: 108 kcal against 113. |
| `c28` | 47 g pumpkin, 15 g dry millet | Card 10.34 of the same collection has 53 g pumpkin and 17 g dry grain (rice) per 100 g of a thicker 78 kcal porridge with milk and sugar. The same proportion on water, with millet, is scaled to the 63 kcal of `c28`. Sum: 63 kcal, 12.1 g carbohydrate against 12. |
| `c38` | 105 g raw sweet potato | Energy ratio 90/86: FDC 168483 baked, [FDC 168482](https://fdc.nal.usda.gov/food-details/168482/nutrients) raw. |
| `vp10` | 40 g dry split peas | Energy ratio 118/298 of the two table entries. Card 4.8 of the [legume cards on the same site](https://znaimo.gov.ua/media/Документи/Техкарти/Категорія%20страви%20з%20бобових%20ТК4.1-4.24.pdf) has 50 g for a thicker 157 kcal mash, which scales to 38 g. |
| `v18` | 32 g lettuce, 36 g cucumber, 30 g tomato, 4.5 g sunflower oil | Card 1.13 of the [cold dishes](https://znaimo.gov.ua/media/Документи/Техкарти/Категорія-%20холодні%20страви%20ТК1.1-1.83.pdf). The card has 3 g oil; 4.5 g matches the fat of `v18`. Sum: 57 kcal against 60. |
| `dpfries` | 226 g raw potatoes, 14.7 g sunflower oil | FDC 170698 fries: 38.5% water, 14.7% fat, so 46.8 g of potato solids; raw potatoes hold 20.7%. The oil is only what the fries absorb; deep-frying needs more in the pan. Sum: 306 kcal against 312. |
| `p14` | 128 g raw mackerel fillet | Same fish before and after baking: 262 kcal (FDC 175120) / 205 kcal (FDC 175119); protein gives the same 1.28. Since v102 `p14` itself uses FDC 175120, so energy matches as well. |
| `dpbacon` | 327 g raw bacon | USDA study "Cooking yields and nutrient retention factors of bacon, liver, and sausages": pan-fried yield 30.55%. Most of the fat stays in the pan, so energy does not match by design. |
