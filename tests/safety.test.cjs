const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const repoRoot = path.join(__dirname, '..');
const repoPath = file => path.join(repoRoot, file);
const readRepo = file => fs.readFileSync(repoPath(file), 'utf8');

const documentHtml = readRepo('index.html');
const foodData = readRepo('food-data.js');
const app = readRepo('app.js');
const css = readRepo('styles.css');
const html = documentHtml+'\n'+css+'\n'+foodData+'\n'+app;
const marker = '/* ============ РЕНДЕР ============ */';
const core = foodData+'\n'+app.slice(0, app.indexOf(marker));
const progressStart = app.indexOf('const fmtW =');
const progressEnd = app.indexOf('/* ============ ВИКЛЮЧЕННЯ: РЕНДЕР І ЛОГІКА ============ */');
assert(progressStart>0&&progressEnd>progressStart,'progress render source is discoverable');
const progressRender = app.slice(progressStart,progressEnd);
const ids = [...documentHtml.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const cache=readRepo('sw.js');
for(const asset of ['styles.css','food-data.js','dish-planner.js','app.js','i18n.js']){
  const versioned=[...documentHtml.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map(m=>m[1]).find(url=>url.startsWith('./'+asset+'?v='));
  assert(versioned && cache.includes(versioned),'external and cached asset: '+asset);
}
assert(!/<script>/.test(documentHtml),'no inline application script');
assert(documentHtml.includes('Content-Security-Policy') && documentHtml.includes("script-src 'self'") &&
  !documentHtml.includes("script-src 'self' 'unsafe-inline'"),
  'CSP blocks inline JavaScript and restricts application scripts to this origin');
assert.equal(new Set(ids).size, ids.length, 'HTML ids remain unique');
for (const id of ['fDiet','healthScreen','safetyWarn','poolWarn','btnGenWeek','btnShareClient','wWaist','wAdaptive',
  'ciDate','ciAdherence','ciHunger','ciEnergy','ciPerformance','btnAddCheckin','ciLatest','ciList',
  'sSodiumContext','sodiumContextHint','btnAutoFit','autoFitMsg','productPicker','productPickerSearch','productPickerClose','productPickerList',
  'shopDetails','shopCount','macroBanner','storageStatus','btnSaveBrowser','btnForgetLocal'])
  assert(ids.includes(id), 'required safety control exists: ' + id);
assert(/id="fAge" min="18"/.test(html), 'age input exposes the adult-only limit');
assert(html.includes('./i18n-safety.js'), 'safety translations are loaded');
assert(readRepo('sw.js').includes('./i18n-safety.js'), 'safety translations are cached offline');
assert(html.includes('./i18n-sprint2.js'), 'Sprint 2 translations are loaded');
assert(readRepo('sw.js').includes('./i18n-sprint2.js'), 'Sprint 2 translations are cached offline');
assert(html.includes('<details class="quality pro-only">'), 'detailed quality metrics are specialist-only and collapsed');
assert(/class="notice pro-only" id="macroWarn"/.test(html), 'technical macro warnings are specialist-only');
assert(readRepo('i18n-sprint2.js').includes('"Детальна оцінка якості раціону"'),
  'specialist quality disclosure has an English translation');
assert(html.includes('class="m-ring"'), 'macro summary uses large circular gauges');
assert(/viewport-fit=cover/.test(html), 'viewport includes safe-area support for foldable screens');
assert(/max-width:1240px/.test(html), 'wide screens use the expanded content width');
assert(/class="sitem"/.test(html), 'calorie legend uses stable non-wrapping items');
assert(html.includes('<details class="shop-details" id="shopDetails">') && !html.includes('<details class="shop-details" id="shopDetails" open>'),
  'the long shopping list is collapsed by default');
assert(html.includes("byId('shopCount').textContent") && html.includes("ukForm(itemCount,'позиція','позиції','позицій')"),
  'shopping menu reports item and category counts with localized plurals');
assert(html.includes('id="macroBanner"') && html.includes('src="./balanced-plate-banner-wide.jpg"') &&
  fs.existsSync(repoPath('balanced-plate-banner-wide.jpg')),
  'the calculation panel uses a local static balanced-plate banner');
assert(!/@keyframes macroPlateFloat/.test(html) && !html.includes("setProperty('--macro-p'"),
  'the previous decorative macro animation and dynamic styling are removed');
assert(readRepo('sw.js').includes('./balanced-plate-banner-wide.jpg'),
  'the balanced-plate banner is available offline');
assert(html.includes('Рідину пийте регулярно протягом дня') && !html.includes("Воду п'ємо до 18:00"),
  'client-note placeholder gives sensible hydration timing');
const uiI18n = readRepo('i18n-ui.js');
assert(uiI18n.includes('Drink fluids regularly throughout the day') && !uiI18n.includes('Finish most fluids by 6 p.m.'),
  'hydration placeholder has a corrected English translation');
assert(/@media\(max-width:560px\)/.test(html) && /@media\(max-width:520px\)/.test(html) && /@media\(max-width:360px\)/.test(html),
  'closed foldable and narrow-phone layouts have dedicated breakpoints');
assert(/horizontal-viewport-segments:2/.test(html), 'dual-segment foldable layout avoids the hinge');
assert(html.includes('container-name:meal-card') && html.includes('@container meal-card (max-width:620px)'),
  'meal rows respond to their actual card width in Fold and split-screen layouts');
assert(html.includes('grid-template-areas:"cat sel sel sel" "g g ck rst"') &&
  html.includes('@container meal-card (max-width:440px)') &&
  html.includes('grid-template-areas:"cat ck" "sel sel" "g rst"'),
  'medium Fold columns use a readable two-row layout while narrow phones keep the established stacked layout');
assert(html.includes('body:not([data-mode="client"]) .comp') &&
  html.includes('body[data-mode="client"] .comp{grid-template-columns:96px 1fr 148px 92px}'),
  'the Fold specialist layout does not alter the dedicated client-mode grid');
assert(readRepo('i18n-sprint2.js').includes('"Умови тренування для оцінки натрію"'),
  'sodium exercise context has an English translation');
assert(html.includes('./i18n-adaptive.js'), 'adaptive translations are loaded');
assert(readRepo('sw.js').includes('./i18n-adaptive.js'), 'adaptive translations are cached offline');
assert(html.includes('manual-choice-note'), 'manual repetition freedom is explained in the menu builder');
assert(html.includes('class="product-select-btn"') && !html.includes('class="selProd"'),
  'meal rows use the bounded custom product picker instead of an unbounded native select');
assert(/\.product-picker\{position:fixed/.test(html) && /max-height:min\(460px,calc\(100dvh - 24px\)\)/.test(html),
  'product picker is viewport-bound and scrollable');
assert(html.includes('function positionProductPicker()') && html.includes("productPickerSearch.addEventListener('input'"),
  'product picker supports viewport-aware placement and live search');
assert(html.includes('role="tablist"') && html.includes('role="tab"') &&
  html.includes("weighTabs.addEventListener('keydown'") && html.includes("productPickerList.addEventListener('keydown'"),
  'tabs and product options expose roles and arrow-key navigation');
const adaptiveI18n = readRepo('i18n-adaptive.js');
assert(adaptiveI18n.includes('"Збалансоване меню · 3 дні"') && adaptiveI18n.includes('"Просте меню · 2 дні"'),
  'practical week-mode labels have English translations');
assert(adaptiveI18n.includes('"Збалансована тарілка з куркою, гречкою та овочами"') && adaptiveI18n.includes('"Відкрити список покупок"'),
  'static banner accessibility and shopping menu have English translations');
assert(html.includes('./i18n-checkin.js'), 'check-in translations are loaded');
assert(readRepo('sw.js').includes('./i18n-checkin.js'), 'check-in translations are cached offline');
assert(html.includes('./i18n-weighing.js'), 'weighing-guide translations are loaded');
assert(readRepo('sw.js').includes('./i18n-weighing.js'), 'weighing-guide translations are cached offline');
assert(readRepo('i18n-weighing.js').includes('"Як правильно зважувати продукти"'),
  'weighing guide has an English translation');
for(const id of ['btnWeighGuide','weighDialog','weighDialogClose','weighDialogSubject','weighScreen1','weighRuleText'])
  assert(ids.includes(id), 'required weighing-guide control exists: ' + id);
assert(html.includes('function weighTopicForProduct(p)') && html.includes("if(p.dish) return 'dish'") &&
  html.includes("if(p.ml) return 'liquid'") && html.includes("if(p.dry) return 'dry'") &&
  html.includes("if(p.raw) return 'raw'"), 'food metadata selects the matching weighing guide');
assert(html.includes('class="weigh-help-btn"') && html.includes("openWeighGuide(weighTopicForProduct(item?.p)"),
  'every rendered food row can open contextual weighing help');
assert(/@keyframes weighFrame/.test(html) && /prefers-reduced-motion:reduce/.test(html),
  'the weighing diagram is animated and respects reduced-motion preferences');
const weighingI18n = readRepo('i18n-weighing.js');
assert(html.includes('class="scale-unit">ОД.</span>') && html.includes('class="scale-power">ВВІМК./ТАРА</span>'),
  'the scale diagram uses common Ukrainian two-button labels');
assert(!html.includes('class="scale-tare"') && weighingI18n.includes('"ВВІМК./ТАРА":"ON/TARE"'),
  'the obsolete anonymous tare control is removed and the new labels are translated');
assert(html.includes('function nutritionHelp(kind,t)') && html.includes('function formulaHelp(t)') &&
  html.includes('function qualityMetricHelp(kind,t,highSweat=false)'),
  'nutrition, formula and quality targets have contextual explanations');
assert(html.includes("setHelpTooltip(byId('tKcal2').closest('.tile')") &&
  html.includes("macroRow('protein','Білки'") && html.includes('quality-item ${cls} has-tooltip'),
  'target cards, macro rings and specialist quality metrics expose tooltips');
assert(html.includes("setHelpTooltip(byId('tFormulaNote'),formulaHelp(t)"),
  'the calculation formula exposes the shared hover, keyboard and touch tooltip');
assert(html.includes('BMR (Basal Metabolic Rate)') && html.includes("'+ 5 (чоловік)'") &&
  html.includes("'− 161 (жінка)'") && html.includes("'How do the formula and BMR work?'"),
  'the formula tooltip expands BMR, shows sex-specific Mifflin constants and supports English');
assert(html.includes("className='nutrition-tooltip'") && html.includes('function positionHelpTooltip(target)') &&
  html.includes("document.addEventListener('pointerover'") && html.includes("document.addEventListener('focusin'"),
  'one viewport-positioned tooltip supports pointer, keyboard and touch without card overlap');
assert(html.includes("!hasSideNeighbor('right')") && html.includes("!hasSideNeighbor('left')") &&
  html.includes('Math.max(pad,Math.min(rawLeft,viewW-box.width-pad))') &&
  html.includes("addEventListener('scroll',()=>{if(activeHelpTarget) closeHelpTooltip()"),
  'tooltips choose a free side, stay inside the viewport and close before detaching during scroll');
assert(html.includes('top:auto!important;right:10px') && html.includes('bottom:max(10px,env(safe-area-inset-bottom))'),
  'narrow and foldable phone layouts use a stable safe-area-aware bottom tooltip');
const swSource = readRepo('sw.js');
const versionedLocalAssets = [
  ...[...documentHtml.matchAll(/<link rel="stylesheet" href="(\.\/[^"]+)">/g)].map(m => m[1]),
  ...[...documentHtml.matchAll(/<script src="(\.\/[^"]+)"><\/script>/g)].map(m => m[1])
];
assert(versionedLocalAssets.length >= 13, 'all local stylesheets and scripts are discovered');
for(const assetUrl of versionedLocalAssets){
  assert(/\?v=\d+$/.test(assetUrl), assetUrl + ' carries a cache-busting version query');
  assert(swSource.includes("'"+assetUrl+"'"), assetUrl + ' uses the same versioned URL online and offline');
}
assert(swSource.includes("ignoreSearch:e.request.mode==='navigate'"),'offline assets only match their exact versioned URL');
assert(swSource.includes('res.ok') && swSource.includes("res.type === 'basic'"),
  'service worker only runtime-caches successful same-origin app responses');
assert(swSource.includes("k.startsWith(CACHE_PREFIX)") && !swSource.includes("keys.filter(k => k !== CACHE)"),
  'service worker deletes only caches owned by this application');
assert(swSource.includes("e.request.mode === 'navigate'") && swSource.includes('Response.error()'),
  'service worker uses the app shell fallback only for navigation requests');
assert(fs.existsSync(repoPath('.github/workflows/safety.yml')), 'GitHub Actions safety workflow exists');
const context = {
  console,
  setTimeout,
  clearTimeout,
  alert: () => {},
  window: { nutriLanguage: 'uk' },
  localStorage: { getItem: () => null, setItem: () => {} }
};
vm.createContext(context);
vm.runInContext('let __seed=123456789; Math.random=()=>((__seed=Math.imul(__seed,1664525)+1013904223>>>0)/4294967296);', context);
vm.runInContext(core + '\nglobalThis.api = {state, PRODUCTS, MEAL_COMPS, PRESETS, fixExcludedInDays, escHtml, sanitizeTime, sanitizeTimes, sanitizeCustomProduct, addCustomProduct, removeCustomProducts, applyPortableState, excludedSet, migrateExclusionState, migrateSettings, setPresetState, setManualExclusion, sanitizeProfile, calculationAge, activityFactor, calcTargets, calcWeight, categoryMatches, dietAllows, pool, selectList, menuPoolReport, medicalSafety, generationBlockReason, safeGenWeek, calcDay, genWeek, genMealForDay, enforceWeeklyProductLimits, gramBounds, portionUnit, dayScore, simpleFitCandidates, simpleFitScore, fitSimpleDay, qualityNutrients, qualityLimits, forecastRange, expectedWeightAt, normalizeWeightEntries, normalizeCheckins, recentCheckin, rollingWeightPoints, robustWeeklyRate, weightFeedback, swapAlternatives, applyClientSwap, holdOtherMeals, clearDayHolds, recommendedForSlot, mealIdeaTip, goalRecommendations};', context);

const a = context.api;
const reset = () => {
  const fresh = vm.runInContext('DEFAULT_STATE()', context);
  Object.assign(a.state, fresh);
};
const close = (got, want, tolerance) => Math.abs(got - want) <= tolerance;

reset();
a.removeCustomProducts();
const unsafe = a.addCustomProduct({
  i:'u_bad',
  c:'sweet',
  n:'<img src=x onerror=alert(1)> Дуже довга назва продукту, яка точно має обрізатися після шістдесяти символів',
  k:'450<script>',
  p:'bad',
  f:'15',
  cb:'70'
});
assert(unsafe, 'valid custom product can be imported after sanitization');
assert(!/[<>]/.test(unsafe.n) && unsafe.n.length <= 60, 'custom product names are stripped and length-limited');
assert.equal(unsafe.k, 450, 'custom calories are clamped through numeric parsing');
assert(a.escHtml('"><script>alert(1)</script>') === '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;',
  'HTML escaping covers quotes and tag delimiters');
a.removeCustomProducts();

assert.equal(a.sanitizeTime('8:05'),'08:05','valid clock time is normalized');
assert.equal(a.sanitizeTime('будь-коли'),'будь-коли','short plain-text time labels remain supported');
assert.equal(a.sanitizeTime('<img src=x onerror=alert(1)>'),'','HTML payload is rejected as a meal time');
reset();
a.state.settings.times=['08:00','<svg onload=alert(1)>','24:99','після тренування'];
a.migrateSettings();
assert.deepEqual(a.state.settings.times,['08:00',null,null,'після тренування'],
  'every imported meal time is normalized to a valid clock or bounded plain text');
assert(html.includes("${escHtml(mealTimes()[mi]||'')}") &&
  html.includes("${escHtml(mealTimes()[d.meals.indexOf(m)]||'')}"),
  'meal times are escaped in both interactive and print HTML sinks');
assert(html.includes('function clientShareProfile()') &&
  !/function clientShareProfile\(\)[\s\S]*?return \{[^}]*health/.test(html),
  'simplified share payload excludes medical screening');
assert(html.includes('importedFromLink=fromLink') &&
  html.includes('importedFromLink || !localPersistenceEnabled') && html.includes("STORAGE_PREF_KEY,'1'"),
  'shared links cannot overwrite the local profile and browser persistence requires opt-in');
assert(html.includes('...localSnapshot()') && html.includes('done:state.done') && html.includes('activeDay:state.activeDay'),
  'JSON backup includes note, checklist and UI position');

reset();
a.applyPortableState({
  profile:{name:'<b>Олена</b>',health:{kidney:'yes',diabetes:true}},
  settings:{times:['<img onerror=alert(1)>'],meals:99,proteinPerKg:99},
  note:'<svg onload=alert(1)>важливо',
  done:{'0:1':true,'__proto__':true},
  days:[]
});
assert(!/[<>]/.test(a.state.profile.name+a.state.note),'imported user text is normalized');
assert.equal(a.state.profile.health.kidney,false,'non-boolean medical flags are rejected');
assert.equal(a.state.profile.health.diabetes,true,'boolean medical flags survive validation');
assert.equal(a.state.settings.meals,4,'invalid imported meal count uses the safe default');
assert.equal(a.state.settings.proteinPerKg,2.4,'imported macro settings are clamped');
assert.deepEqual(a.state.settings.times,[null],'malicious imported meal time is rejected');
assert.deepEqual(a.state.done,{'0:1':1},'only valid checklist keys are imported');

reset();
a.state.settings.sodiumContext='invalid';
a.migrateSettings();
assert.equal(a.state.settings.sodiumContext,'standard','invalid sodium context migrates to the safe default');

reset();
a.state.profile.age = 14;
a.sanitizeProfile();
assert.equal(a.state.profile.age, 14, 'underage input is preserved');
a.calcTargets();
a.calcTargets();
assert.equal(a.safeGenWeek(false),false,'repeated target calculation keeps generation blocked');
assert(a.medicalSafety().blocked, 'an imported under-18 profile remains blocked after normalization');
a.state.profile.age = 30;
a.sanitizeProfile();
assert.equal(a.state.profile.ageRestricted, false, 'adult age clears the imported under-18 flag');

reset();
Object.assign(a.state.profile, {sex:'f', age:30, height:168, weight:70, lifestyle:0, training:0, goal:'loss'});
a.state.settings.lossRate = 1;
let t = a.calcTargets();
assert(t.pace.pct <= 25.0001, 'deficit is capped at 25% TDEE');
assert(t.realRate <= 0.7001, 'loss rate is capped at 1% body weight/week');
assert(t.belowBmr, 'below-BMR intake is surfaced for review');

reset();
Object.assign(a.state.profile, {sex:'m', age:39, height:174, weight:130, muscular:true, goal:'loss'});
a.state.settings.proteinPerKg = 2.4;
t = a.calcTargets();
assert(t.calcW < 130 && t.calcW > 25*1.74*1.74, 'athletic adjusted weight is softened');
assert(t.prot*4 <= t.kcal*0.35 + 4, 'protein cannot crowd out more than 35% energy');

reset();
Object.assign(a.state.profile, {sex:'f', age:28, height:170, weight:52, goal:'loss'});
assert(a.medicalSafety().blocked, 'underweight fat-loss profile is a medical stop');

reset();
a.state.profile.health.kidney = true;
assert(a.medicalSafety().blocked, 'kidney disease blocks automatic generation');
assert(/призупинено/.test(a.generationBlockReason()), 'medical hold has a clear reason');

reset();
const allProtein = a.PRODUCTS.filter(p => a.categoryMatches(p, 'protein') && !p.season && !p.dish).map(p => p.i);
a.setManualExclusion(allProtein, true);
assert.equal(a.pool('protein').length, 0, 'excluded protein foods are never silently restored');
assert(a.menuPoolReport().empty.length > 0, 'empty category is reported');

reset();
assert(!a.pool('protein').some(p=>p.i==='p19'), 'egg whites are not selected automatically as main protein');
assert(!a.pool('snackProtein').some(p=>p.i==='p19'), 'egg whites are not selected automatically as snack protein');
assert(a.selectList('protein').some(p=>p.i==='p19'), 'egg whites remain available for deliberate manual selection');
a.genWeek();
const manualProteinIds = a.selectList('protein').map(p=>p.i).sort();
const manualSnackProteinIds = a.selectList('snackProtein').map(p=>p.i).sort();
assert.deepEqual(manualSnackProteinIds, manualProteinIds,
  'every manual protein slot exposes the same product list');
assert(a.selectList('protein').some(p=>p.i==='d02'),
  'the shared manual protein list includes practical dairy snack proteins');
assert(!a.pool('snackProtein').some(p=>p.i==='p01'),
  'automatic snacks keep their practical narrower protein pool');

assert(!a.state.days.flat(2).some(c=>c.prodId==='p19'), 'a generated week never inserts standalone egg whites');

reset();
assert.equal(a.state.settings.weekMode, 'rot3', 'new profiles default to the balanced three-menu week');
delete a.state.settings.weekMode;
a.migrateSettings();
assert.equal(a.state.settings.weekMode, 'rot3', 'legacy profiles without a week mode migrate to balanced');

reset();
a.setPresetState('vegetarian', true);
assert(a.state.settings.activePresets.includes('vegetarian'), 'preset state is explicit');
assert(a.excludedSet().has('p09'), 'vegetarian preset excludes fish');
a.setPresetState('fish', false);
assert(a.excludedSet().has('p09'), 'disabling an overlapping inactive preset does not undo vegetarian exclusions');
a.setPresetState('vegetarian', false);
assert.equal(a.excludedSet().size, 0, 'disabling a preset removes all exclusions introduced by it');

reset();
a.setPresetState('vegetarian', true);
a.setPresetState('gluten', true);
a.setPresetState('vegetarian', false);
for(const id of a.PRESETS.gluten) assert(a.excludedSet().has(id), 'another active preset keeps its exclusions');
assert(!a.excludedSet().has('p01'), 'products unique to the disabled preset are restored');

reset();
a.setManualExclusion(['p01'], true);
a.setPresetState('vegetarian', true);
a.setPresetState('vegetarian', false);
assert(a.excludedSet().has('p01'), 'manual exclusion survives preset removal');

reset();
a.setPresetState('vegetarian', true);
a.setManualExclusion(['p01'], false);
assert(!a.excludedSet().has('p01'), 'an individual product can be restored inside an active preset');
assert(a.state.settings.activePresets.includes('vegetarian'), 'individual restore keeps preset active');

reset();
const legacy = a.PRESETS.vegetarian.filter(id => !a.PRESETS.fish.includes(id));
a.state.settings = Object.assign({}, a.state.settings, {excluded:legacy});
delete a.state.settings.activePresets;
delete a.state.settings.manualExcluded;
delete a.state.settings.includedOverrides;
a.migrateExclusionState();
assert(a.state.settings.activePresets.includes('vegetarian'), 'legacy partial preset is recovered');
assert(!a.excludedSet().has('p09'), 'legacy products restored by the user remain restored');
a.setPresetState('vegetarian', false);
assert.equal(a.excludedSet().size, 0, 'legacy partial preset can be fully cleared after migration');

reset();
const unavailableIds = new Set([
  'p06','p16','p17','p25','p26','p27','p28','p40',
  'p22','vp01','vp02','vp03','vp04','vp05','vp06','c06','c12','d07','d11','d12','f10','f12','f15','f16','f17','f18','f20',
  'v15','v25','v26','v29','v30','v31','v32','r24','r25','r26','r27','r28','r29','s14','s33','s34'
]);
const unavailableNames = /* Кролик, креветки, кальмари, сосиски, батат, айран, чіа, авокадо, сало, кунжут і ожину
   повернуто 16.12.2026 на прохання власника; решта лишається поза базою. */
/Товстолобик|^Сом$|Горбуша|Ковбаса|Тушонка|перепелині|Темпе|Сейтан|Едамаме|соєв|Кіноа|Простокваша|козяче|Смалець|Олія лляна|Олія гарбузова|Спаржа|Редька|Патисон|Гриби білі|Лисички|Опеньки|мариновані|Аґрус|Журавлина|Обліпиха|Калина|Айва|Інжир|Сушені банани|Пахлава|Макарон(?!и)/i;
assert(!a.PRODUCTS.some(p => unavailableIds.has(p.i) || (unavailableNames.test(p.n) && !(p.manualOnly&&p.estimate&&['dpsausage','dpsoysauce'].includes(p.i)))),
  'hard-to-buy exotic products are removed from the visible food database');
assert(!a.selectList('protein').some(p => unavailableIds.has(p.i) || (unavailableNames.test(p.n) && !(p.manualOnly&&p.estimate&&p.i==='dpsausage'))),
  'protein selector contains no removed exotic products');
assert(!a.simpleFitCandidates('protein').some(p => unavailableIds.has(p.i) || unavailableNames.test(p.n)),
  'simple-food fitting contains no removed exotic products');
const uaEverydayIds = ['p37','p38','p39','p08','p30','p31','p32','c29','c30','c31','c32',
  'd14','d15','d16','d17','f27','v35','v36','v37','v38','r32','r33'];
for(const id of uaEverydayIds)
  assert(a.PRODUCTS.some(p=>p.i===id), 'expanded Ukrainian grocery base contains ' + id);
for(const id of ['p08','p30','p31','p32']){
  const item=a.PRODUCTS.find(p=>p.i===id);
  assert(item.manualOnly, id + ' remains a deliberate manual choice');
  assert(a.selectList('protein').some(p=>p.i===id), id + ' is searchable in manual protein choices');
  assert(!a.pool('protein').some(p=>p.i===id), id + ' is never inserted automatically');
}
assert(a.PRESETS.fish.includes('p38') && a.PRESETS.vegetarian.includes('p38'),
  'new fish respects fish and vegetarian exclusions');
assert(['p39','d14','d15','d16','d17','f27'].every(id=>a.PRESETS.lactose.includes(id)),
  'new dairy foods respect the lactose exclusion');
assert(a.PRESETS.gluten.includes('c30'), 'regular pasta respects the gluten exclusion');

reset();
a.state.profile.diet = 'vegan';
assert(a.pool('protein').length >= 4, 'vegan protein pool keeps accessible legume options');
assert(a.pool('snackProtein').length >= 3, 'vegan snack-protein pool has usable depth');
const veganSweets = a.pool('sweet').filter(p=>p.c==='sweet');
assert(veganSweets.length >= 6 && !veganSweets.some(p=>p.excludes?.includes('egg')), 'vegan sweet pool has explicit sweet products, not just fruit fallback');
for (const p of a.pool('protein')) assert(a.dietAllows(p), 'vegan pool contains only explicitly allowed foods');
a.genWeek();
for (let d=0; d<7; d++) {
  const day = a.calcDay(d);
  for (const meal of day.meals) for (const item of meal.items) {
    assert(a.dietAllows(item.p), 'generated vegan day contains no animal product');
  }
}

reset();
for (const p of a.PRODUCTS) {
  const q = a.qualityNutrients(p);
  for (const key of ['na','sf','sug'])
    assert(Number.isFinite(q[key]) && q[key] >= 0, p.i + ': quality nutrient ' + key + ' is covered');
}
assert(a.qualityNutrients(a.PRODUCTS.find(p=>p.i==='p23')).na > 1000, 'salted herring is surfaced as high sodium');
assert(a.qualityNutrients(a.PRODUCTS.find(p=>p.i==='f03')).sf > a.qualityNutrients(a.PRODUCTS.find(p=>p.i==='f01')).sf,
  'butter has more saturated fat than olive oil');
assert(a.qualityNutrients(a.PRODUCTS.find(p=>p.i==='s06')).sug > 50, 'honey is counted toward free sugars');
assert(a.qualityNutrients(a.PRODUCTS.find(p=>p.i==='s51')).sug > 9, 'sweet soda is counted toward free sugars');

const cola = a.PRODUCTS.find(p=>p.i==='s51');
assert.equal(a.portionUnit(cola), 'мл', 'drinks use milliliters as their portion unit');
assert.deepEqual(a.gramBounds(cola), [150,600], 'soft drinks have drink-sized portion bounds');
assert(a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:3600}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}) >
  a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:1800}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}),
  'sodium excess is a one-sided day-score penalty');
assert(a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:1800,sf:35,sug:20}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}) >
  a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:1800,sf:15,sug:20}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}),
  'saturated fat excess is part of day scoring');
assert(a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:1800,sf:15,sug:80}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}) >
  a.dayScore({k:1800,p:120,f:60,c:190,fb:25,na:1800,sf:15,sug:20}, {kcal:1800,prot:120,fat:60,carb:190,fib:25}),
  'free sugar excess is part of day scoring');

reset();
a.state.days = Array.from({length:7}, () => [[{mealId:'l',prodId:'p15',customG:null}]]);
a.enforceWeeklyProductLimits();
const tunaDays = a.state.days.filter(day => day.flat().some(c => c.prodId==='p15')).length;
assert(tunaDays <= 2, 'weekly product limits cap canned tuna to two days');

reset();
a.genWeek();
const simpleFatIds = new Set(['f02','f01','f03','f04','f21','f05','f07']);
for (const meal of a.state.days[0]) meal.forEach((comp, ci) => {
  if (a.MEAL_COMPS[comp.mealId][ci].cat === 'fat') {
    comp.prodId = 'f07';
    comp.customG = 5;
  }
});
const simpleBefore = a.calcDay(0), simpleTarget = a.calcTargets();
const simpleResult = a.fitSimpleDay(0);
assert(simpleResult.changed, 'simple-food fit improves an imbalanced day');
assert(a.simpleFitScore(a.calcDay(0), simpleTarget) < a.simpleFitScore(simpleBefore, simpleTarget),
  'simple-food fit lowers the target deviation score');
const fittedFatIds = [];
for (const meal of a.state.days[0]) meal.forEach((comp, ci) => {
  if (a.MEAL_COMPS[comp.mealId][ci].cat === 'fat') fittedFatIds.push(comp.prodId);
});
assert(fittedFatIds.some(id => simpleFatIds.has(id)), 'simple-food fit uses common fats first');
assert(a.simpleFitCandidates('fat').every(p => simpleFatIds.has(p.i)), 'fat fitting candidates exclude chia and exotic fats');

reset();
const veg = a.PRODUCTS.find(p=>p.i==='v01');
const normalBounds = a.gramBounds(veg);
a.state.settings.foodVolume = 'compact';
const compactBounds = a.gramBounds(veg);
assert(compactBounds[1] < normalBounds[1], 'compact mode lowers high-volume food ceiling');

reset();
Object.assign(a.state.profile, {goal:'loss',weight:85});
const ft = a.calcTargets();
const f4 = a.forecastRange(ft,4), f12 = a.forecastRange(ft,12);
assert(f4.lo < f4.hi, 'forecast is a range rather than a point');
assert(f12.hi-f12.lo > f4.hi-f4.lo, 'forecast uncertainty widens over time');
assert(f4.hi-f4.lo >= 2, 'forecast shows an honest range of at least 2 kg');
assert(Number.isInteger(f4.lo*2) && Number.isInteger(f12.hi*2), 'forecast bounds are rounded to 0.5 kg');
assert(f4.lo <= f4.linear && f4.hi >= f4.linear, 'forecast range contains the model estimate');

const weightSeries=(rate,weeks=4)=>{
  const noise=[0,0.08,-0.06,0.04,-0.03,0.02,-0.04,0.05,-0.02,0];
  const out=[];
  for(let d=0,i=0;d<=weeks*7;d+=3,i++){
    const iso=new Date(Date.now()+(d-weeks*7)*86400000).toISOString().slice(0,10);
    out.push({d:iso,w:85+rate*d/7+noise[i%noise.length],waist:92-rate*d/14});
  }
  return out;
};
const checkinFor=(weights,patch={})=>[{d:weights[weights.length-1].d,adherence:90,hunger:3,energy:3,performance:3,...patch}];
reset();
Object.assign(a.state.profile,{sex:'m',age:39,height:174,weight:85,goal:'loss'});
a.state.settings.lossRate=0.35;
const trendTarget=a.calcTargets();
const slowWeights=weightSeries(-0.10);
const slowFeedback=a.weightFeedback(slowWeights,trendTarget,checkinFor(slowWeights));
assert(slowFeedback.mature, 'four weeks of regular weigh-ins are enough for adaptive feedback');
assert.equal(slowFeedback.code,'lower','slower-than-planned loss suggests a modest calorie reduction');
assert(slowFeedback.adjustment===-100||slowFeedback.adjustment===-150,'adaptive reduction is capped to a small step');
const onTrack=a.weightFeedback(weightSeries(-trendTarget.realRate),trendTarget);
assert.equal(onTrack.code,'onTrack','matching the expected trend does not trigger a change');
assert.equal(onTrack.adjustment,0,'on-track trend keeps calories unchanged');
assert(!a.weightFeedback(weightSeries(-0.10,1),trendTarget).ready,'one week never triggers adaptive feedback');
assert.equal(a.weightFeedback(slowWeights,trendTarget,[]).code,'checkinNeeded','off-track trend waits for a fresh weekly check-in');
const staleCheckin=checkinFor(slowWeights); staleCheckin[0].d=slowWeights[slowWeights.length-6].d;
assert.equal(a.weightFeedback(slowWeights,trendTarget,staleCheckin).code,'checkinNeeded','a check-in older than ten days is stale');
assert.equal(a.weightFeedback(slowWeights,trendTarget,checkinFor(slowWeights,{adherence:65})).code,'adherenceReview',
  'low adherence blocks a misleading calorie reduction');
assert.equal(a.weightFeedback(slowWeights,trendTarget,checkinFor(slowWeights,{hunger:5,energy:2,performance:2})).code,'recoveryReview',
  'poor recovery blocks a deeper deficit');
const cleanCheckins=a.normalizeCheckins([{d:'2026-01-01',adherence:140,hunger:0,energy:9,performance:3},
  {d:'bad',adherence:90,hunger:3,energy:3,performance:3}]);
assert.equal(cleanCheckins.length,1,'invalid check-in dates are removed');
assert.deepEqual([cleanCheckins[0].adherence,cleanCheckins[0].hunger,cleanCheckins[0].energy],[100,1,5],
  'check-in scales are normalized to safe bounds');
const rolling=a.rollingWeightPoints(weightSeries(-0.10),7);
assert(rolling.length>=9&&Number.isFinite(a.robustWeeklyRate(rolling)),'rolling trend and robust slope are available');
assert(rolling.some(x=>x.waist!=null),'waist measurements survive trend normalization');
const fastWeights=weightSeries(-1.2);
const fastFeedback=a.weightFeedback(fastWeights,trendTarget,[]);
assert.equal(fastFeedback.code,'raise','too-fast loss can suggest a protective calorie increase without waiting for check-in');
assert(fastFeedback.overFastLoss,'loss faster than 1% body weight/week is flagged');
const longBand=a.expectedWeightAt(85,84,trendTarget),shortBand=a.expectedWeightAt(85,28,trendTarget);
assert(longBand.hi-longBand.lo>shortBand.hi-shortBand.lo,'expected weight corridor widens over time');

reset();
Object.assign(a.state.profile,{sex:'f',age:30,height:168,weight:70,lifestyle:0,training:0,goal:'loss'});
a.state.settings.lossRate=1;
const lowEnergyTarget=a.calcTargets();
assert(lowEnergyTarget.belowBmr,'safety scenario is below estimated BMR');
const guarded=a.weightFeedback(weightSeries(0),lowEnergyTarget);
assert.equal(guarded.code,'safetyReview','slow loss below BMR is routed to review, not a deeper deficit');
assert.equal(guarded.adjustment,0,'no automatic downward calorie suggestion near the safety floor');

/* Execute the actual SVG renderer against a minimal DOM, not just its math. */
const renderEls=new Map(['wSummary','wAdaptive','wList','wChart','ciLatest','ciList'].map(id=>[id,{innerHTML:''}]));
context.document={getElementById:id=>renderEls.get(id)||{innerHTML:''}};
context.numR=x=>Number(x).toFixed(2).replace(/0$/,'').replace('.',',');
vm.runInContext(progressRender,context);
reset();
Object.assign(a.state.profile,{sex:'m',age:39,height:174,weight:85,goal:'loss'});
a.state.settings.lossRate=0.35;
a.state.weights=slowWeights;
a.state.checkins=checkinFor(slowWeights);
vm.runInContext('renderWeight()',context);
const chartHtml=renderEls.get('wChart').innerHTML, adaptiveHtml=renderEls.get('wAdaptive').innerHTML;
assert(chartHtml.includes('<svg')&&chartHtml.includes('expected-band'),'progress renderer draws the expected range');
assert(chartHtml.includes('trend-line')&&chartHtml.includes('waist-line'),'progress renderer draws weight and waist trends');
assert(adaptiveHtml.includes('Орієнтир для спеціаліста'),'progress renderer shows the adaptive recommendation');
assert(renderEls.get('ciLatest').innerHTML.includes('90%'),'progress renderer shows the latest weekly check-in');
assert(!/NaN|undefined/.test(chartHtml+adaptiveHtml),'progress renderer emits no invalid values');

reset();
a.genWeek();
a.state.ui.mode = 'client';
let swapCase = null, built = a.calcDay(0);
for(let mi=0; mi<built.meals.length && !swapCase; mi++) for(let ci=0; ci<built.meals[mi].items.length; ci++){
  const opts = a.swapAlternatives(built,mi,ci,3);
  if(opts.length) swapCase={mi,ci,opt:opts[0],before:built.meals[mi].items[ci].p.i};
}
assert(swapCase, 'client receives an equivalent swap option');
assert(a.applyClientSwap(swapCase.mi,swapCase.ci,swapCase.opt.p.i), 'client swap is applied');
const swapped = a.calcDay(0);
assert.notEqual(swapped.meals[swapCase.mi].items[swapCase.ci].p.i, swapCase.before, 'food actually changes');
assert(Math.abs(swapped.tot.k-swapped.targets.kcal)/swapped.targets.kcal <= 0.10, 'swap keeps daily calories within 10%');

/* Заміна продукту перераховує лише свій прийом, інші зберігають грами. */
reset();
a.genWeek();
a.state.ui.mode = 'pro';
{
  const before = a.calcDay(0);
  let target = null;
  for(let mi=0; mi<before.meals.length && !target; mi++) for(const it of before.meals[mi].items){
    const alt = a.selectList(it.tpl.cat, it.p.i).find(p=>p.i!==it.p.i && Math.abs(p.p-it.p.p)>3);
    if(alt){ target={mi,ci:it.ci,alt}; break; }
  }
  assert(target, 'a product with a different profile is available for the swap test');
  const gramsOf = day => day.meals.map(m=>m.items.map(it=>it.p.i+':'+it.g).join(','));
  const beforeG = gramsOf(before);
  a.holdOtherMeals(0, target.mi);
  const comp = a.state.days[0][target.mi][target.ci];
  comp.prodId = target.alt.i; comp.customG = null;
  const after = a.calcDay(0), afterG = gramsOf(after);
  for(let mi=0; mi<after.meals.length; mi++) if(mi!==target.mi)
    assert.equal(afterG[mi], beforeG[mi], 'swap in one meal keeps other meals unchanged (meal '+mi+')');
  assert.equal(after.meals[target.mi].items.find(it=>it.ci===target.ci).p.i, target.alt.i, 'swapped product is used');
  const saved = JSON.parse(JSON.stringify(a.state.days));
  a.state.profile.weight += 12;
  const free = a.calcDay(0);
  a.clearDayHolds(0);
  assert.deepEqual(gramsOf(a.calcDay(0)), gramsOf(free), 'held portions are ignored once targets change');
  assert(saved[0].some(meal=>meal.some(c=>Number.isFinite(c.heldG))), 'held portions are stored with the menu');
}

/* Підписи балансу: клітковина й білок вище цілі — в нормі, жири «бракує» лише нижче безпечного мінімуму. */
{
  const balStart = app.indexOf('function macroRow(');
  const balEnd = app.indexOf('function mealDone(');
  assert(balStart>0 && balEnd>balStart, 'balance hint source is discoverable');
  context.fmt = n => String(Math.round(n));
  vm.runInContext(app.slice(balStart, balEnd).replace(/^const PROT_HIGH_GKG/m,'var PROT_HIGH_GKG')+'\nglobalThis.bal={nutrientState,balanceHints,devBadge};', context);
  const b = context.bal;
  reset();
  Object.assign(a.state.profile, {sex:'m',age:35,height:180,weight:80,goal:'maintain'});
  const t = a.calcTargets();
  const kcal = t.kcal;
  const base = {k:kcal, p:t.prot, f:t.fat, c:t.carb, fb:t.fib};
  const okProt = Math.min(t.prot*1.15, 2.1*t.calcW);
  assert.equal(b.nutrientState('fiber',{...base,fb:t.fib*1.6},t).cls,'ok','fiber above target is fine');
  assert.equal(b.nutrientState('fiber',{...base,fb:t.fib*0.85},t).dir,'low','fiber below target is low');
  assert.equal(b.nutrientState('protein',{...base,p:Math.max(t.prot,okProt)},t).cls,'ok','protein above target up to 2.2 g/kg is fine');
  assert.equal(b.nutrientState('protein',{...base,p:2.5*t.calcW},t).cls,'warn','protein above 2.2 g/kg gets a soft warning');
  assert.equal(b.nutrientState('protein',{...base,p:t.prot*0.8},t).cls,'bad','protein far below target is flagged');
  const fatSafe = Math.max(t.fatMin, 0.22*kcal/9);
  assert.equal(b.nutrientState('fat',{...base,f:fatSafe},t).cls,'ok','fat inside 20–35% and above the minimum is fine');
  assert.equal(b.nutrientState('fat',{...base,f:t.fatMin*0.8},t).dir,'low','fat below the safe minimum is low');
  assert.equal(b.nutrientState('fat',{...base,f:0.40*kcal/9},t).dir,'high','fat above 35% of energy is high');
  const html = b.balanceHints({...base,fb:t.fib*1.6,p:Math.max(t.prot,okProt),f:fatSafe}, t);
  assert(html.includes('Клітковина: в нормі') && html.includes('Білки: в нормі') && html.includes('Жири: в нормі'), 'balance labels stay calm inside safe ranges');
  assert(!/надлишок|бракує/.test(html), 'no false shortage or excess labels');
  assert(b.balanceHints({...base,f:t.fatMin*0.8},t).includes('Жири: бракує'),'real fat shortage is still shown');
  assert(b.balanceHints({...base,p:2.5*t.calcW},t).includes('Білки: з запасом'),'very high protein is labelled softly');
  assert(b.devBadge({...base,fb:t.fib*1.6,p:Math.max(t.prot,okProt),f:fatSafe},t).includes('у нормі'),'summary badge ignores harmless surpluses');
}

/* Режим «для себе»: підписи без слова «клієнт» і без «оцінює спеціаліст». */
assert(documentHtml.includes('<span class="coach-label">Дані клієнта</span><span class="self-label">Ваші дані</span>'),'personal mode shows "Ваші дані"');
assert(documentHtml.includes("<span class=\"self-label\">Ваше ім'я</span>"),'personal mode shows "Ваше ім\'я"');
assert(documentHtml.includes('<span class="opt coach-label">оцінює спеціаліст</span>'),'"оцінює спеціаліст" is coach-only');
{
  const css = fs.readFileSync(repoPath('styles.css'),'utf8');
  assert(css.includes('body[data-personal="true"] .coach-label{display:none!important}') && css.includes('.self-label{display:none}'),'personal-mode label CSS is present');
}

function volumeSimulation(mode, seed){
  reset();
  Object.assign(a.state.profile, {sex:'f',age:34,height:168,weight:68,goal:'maintain',diet:'omnivore'});
  a.state.settings.foodVolume=mode;
  vm.runInContext(`__seed=${seed}`, context);
  let produceG=0, macroOk=0, count=0;
  for(let week=0;week<6;week++){
    a.genWeek();
    for(let d=0;d<7;d++){
      const day=a.calcDay(d), target=day.targets;
      for(const meal of day.meals) for(const item of meal.items)
        if(!item.p.dish && (item.p.c==='veg' || item.p.c==='fruit')) produceG+=item.g;
      if(['k','p','f'].every(key=>{
        const want=key==='k'?target.kcal:key==='p'?target.prot:target.fat;
        return close(day.tot[key],want,want*0.10);
      })) macroOk++;
      count++;
    }
  }
  return {produceG:produceG/count,macroPct:macroOk/count};
}
const normalVolume=volumeSimulation('normal',246813579);
const compactVolume=volumeSimulation('compact',246813579);
assert(compactVolume.produceG < normalVolume.produceG*0.85, 'compact mode materially lowers produce volume');
assert(compactVolume.macroPct >= 0.95, 'compact mode preserves macro quality on at least 95% of days');

const profiles = [
  {sex:'f',age:25,height:164,weight:55,goal:'maintain',diet:'omnivore'},
  {sex:'f',age:38,height:168,weight:96,goal:'loss',diet:'omnivore'},
  {sex:'m',age:39,height:174,weight:85,goal:'maintain',diet:'omnivore',muscular:true},
  {sex:'m',age:52,height:182,weight:118,goal:'loss',diet:'omnivore'},
  {sex:'f',age:31,height:170,weight:68,goal:'gain',diet:'vegetarian'},
  {sex:'f',age:29,height:166,weight:64,goal:'maintain',diet:'vegan'}
];
reset();
a.state.profile.diet='vegan';
assert(!a.pool('fat',false).some(p=>p.i==='f27'),'vegan generation excludes dairy butter');
a.state.profile.diet='omnivore';
a.setPresetState('gluten',true);
assert(!a.selectList('protein').some(p=>p.i==='m15'),'semolina recipe is excluded from manual selection');
a.setPresetState('fish',true);
a.genWeek();
const manualSnack=a.state.days[0][1][0];
assert(a.selectList('snackProtein').some(p=>p.i==='p01'));
manualSnack.prodId='p01';
manualSnack.customG=97;
assert.equal(a.calcDay(0).meals[1].items[0].p.i,'p01');
assert.equal(a.calcDay(0).meals[1].items[0].g,97);
assert(a.calcDay(0).qualityCoverage.rows>0);

const compactProgram={v:5,m:'c',p:{age:30},s:{excluded:[...a.excludedSet()]},d:a.state.days};
a.applyPortableState(compactProgram,{compact:true,fromLink:true});
assert(a.excludedSet().has('p09'),'client links restore effective exclusions');
assert(!a.applyClientSwap(1,0,'p09'),'client swaps respect explicit exclusions');
assert.equal(a.calcDay(0).meals[1].items[0].p.i,'p01');
a.applyPortableState({...compactProgram,v:4,s:{}},{compact:true,fromLink:true});
assert.equal(a.state.ui.swapsDisabled,true,'older client links have no substitution controls');
assert(!a.applyClientSwap(1,0,'p02'));
assert.throws(()=>a.applyPortableState({...compactProgram,s:{}},{compact:true}),/виключень/);

a.applyPortableState({v:1,profile:{name:'Legacy profile'},settings:{excluded:['p09'],deficit:25}});
assert(a.excludedSet().has('p09'),'old JSON preserves explicit product exclusions');
assert.throws(()=>a.applyPortableState({v:2,example:1}),/формат/);
assert.throws(()=>a.applyPortableState({v:2,profile:{age:30},settings:{},days:[[]]}),/сім днів/);
assert.equal(a.state.profile.name,'Legacy profile','failed imports leave the open program intact');
assert(a.excludedSet().has('p09'),'failed imports leave exclusions intact');

/* Regression tests for audit fixes */
reset();
for (const id of ['d01','d03','d04','d05','d14','d15','d16','d17']) {
  assert(a.selectList('protein').some(p => p.i === id), id + ' is reachable in manual protein selection');
  assert(!a.pool('snackProtein').some(p => p.i === id), id + ' stays out of automatic snack-protein generation');
}
for (const id of ['d08','d09','d10']) {
  assert(a.selectList('fat').some(p => p.i === id), id + ' is reachable in manual fat selection');
  assert(!a.pool('fat').some(p => p.i === id), id + ' stays out of automatic fat generation');
}
assert.equal(a.PRODUCTS.find(p => p.i === 'd13').c, 'sweet', 'sweet curd mass is categorized as sweet, not dairy protein');
assert(!a.selectList('protein').some(p => p.i === 'd13'), 'sweet curd mass is not suggested as a protein food');

assert(a.PRESETS.gluten.includes('s11') && a.PRESETS.gluten.includes('s42'), 'cheesecake and Kinder Bueno respect gluten exclusions');

/* Allergen filters: a product whose name points to an allergen must carry its tag.
   Regression for Kinder Bueno passing «Без горіхів та арахісу». */
const ALLERGEN_NAME_RULES = {
  nuts:/горіх|фундук|мигдал|арахіс|кеш|фісташ|Nutella|Bueno|Snickers|M&M|Milka|Twix|KitKat|Mars|шоколад|цукерк|торт(?!ил)|медовик|халв|мюслі|тістечк/i,
  egg:/яйц|яєч|майонез|зефір|пастил|печиво|круасан|чізкейк|вафл|пряник|сушк|бублик|торт(?!ил)|медовик|сметанник|еклер|трубочк|донат|тістечк|Snickers|Mars/i,
  gluten:/борош|пшенич|житн|ячн|перлов|манн|булгур|кускус|макарон|вермішел|хліб|батон|лаваш|галет|печиво|вафл|пряник|сушк|бублик|торт(?!ил)|медовик|еклер|донат|круасан|Twix|KitKat|Bueno|Oreo|Mars|Milka|пластівц|мюслі|сосиск/i,
  soy:/соя|сої|тофу|шоколад|Nutella|Bueno|Snickers|M&M|Milka|Twix|Mars|Bounty|Oreo|сосиск/i,
  lactose:/молок|кефір|йогурт|ряжанк|сметан|вершк|масло вершк|бринз|моцарел|сулугун|фета|адигей|плавлен|сирок|сирн|сир кисломолоч|сир твердий|пломбір|згущ|айран|пудинг|сироватков|Snickers|Mars|Twix|KitKat|Bounty|Bueno|Milka|Nutella|M&M/i
};
for (const [tag, rule] of Object.entries(ALLERGEN_NAME_RULES)) {
  const missed = a.PRODUCTS.filter(p => !p.custom && rule.test(p.n) && !a.PRESETS[tag].includes(p.i)).map(p => p.i + ' ' + p.n);
  assert.deepEqual(missed, [], tag + ' filter covers every product whose name names the allergen');
}
assert(a.PRESETS.nuts.includes('s42'), 'Kinder Bueno (hazelnuts) is excluded by the nut filter');
for (const id of ['s37','s38']) assert(a.PRESETS.egg.includes(id), id + ' (egg white powder) is excluded by the egg filter');
assert(a.PRESETS.gluten.includes('s38'), 'Mars (barley malt) is excluded by the gluten filter');
for (const id of ['s37','s38','s39','s41','s42','s43','s44','s45','s46']) assert(a.PRESETS.soy.includes(id), id + ' (soya lecithin) is excluded by the soy filter');
for (const dish of a.PRODUCTS.filter(p => p.recipe)) {
  for (const id of Object.keys(dish.recipe.parts)) {
    const part = a.PRODUCTS.find(p => p.i === id);
    for (const tag of ['nuts','egg','gluten','soy','lactose','fish'])
      if (part?.excludes?.includes(tag)) assert(dish.excludes.includes(tag), dish.i + ' inherits ' + tag + ' from ' + id);
  }
}
/* every preset keeps generated, existing and swapped menus free of excluded foods */
const ALLERGEN_PRESETS = ['nuts','egg','gluten','soy','lactose','fish','vegetarian'];
const assertMenuClean = (ex, label) => {
  a.state.days.forEach((day, di) => {
    const items = a.calcDay(di).meals.flatMap(m => m.items);
    for (const it of items) {
      assert(!ex.has(it.p.i), label + ': ' + it.p.n + ' stays out of day ' + (di + 1));
      for (const id of Object.keys(it.p.recipe?.parts || {})) assert(!ex.has(id), label + ': recipe part ' + id + ' of ' + it.p.n);
    }
    for (const meal of day) for (const c of meal) assert(!ex.has(c.prodId), label + ': stored menu keeps no ' + c.prodId);
  });
};
for (const tag of ALLERGEN_PRESETS) {
  for (const sweetPct of [10, 20]) {
    reset();
    a.state.settings.sweetPct = sweetPct;
    a.setPresetState(tag, true);
    a.genWeek();
    assertMenuClean(a.excludedSet(), tag + ' generated (sweets ' + sweetPct + '%)');
  }
  reset();
  a.state.settings.sweetPct = 20;
  a.genWeek();
  a.state.days[0].forEach((meal, mi) => meal.forEach(c => {
    const hit = a.PRESETS[tag].find(id => a.pool(a.MEAL_COMPS[c.mealId]?.[meal.indexOf(c)]?.cat || 'sweet').some(p => p.i === id));
    if (hit) c.prodId = hit;
  }));
  a.setPresetState(tag, true);
  a.fixExcludedInDays();
  assertMenuClean(a.excludedSet(), tag + ' enabled after the menu was built');
}
reset();
a.state.profile.diet = 'vegan';
const s01 = a.PRODUCTS.find(p => p.i === 's01');
assert(a.dietAllows(s01), 'dark chocolate 70% is allowed on a vegan diet');
for (const dishId of ['m02','m13','m16']) {
  assert(a.dietAllows(a.PRODUCTS.find(p => p.i === dishId)), dishId + ' plant-based dish is allowed on a vegan diet');
}
const customVegan = a.addCustomProduct({i:'u_veg1',c:'protein',n:'Тофу домашній',k:130,p:14,f:7,cb:2,fb:1.5,diet:'vegan',dry:0,ml:0});
assert(customVegan && customVegan.fb === 1.5 && a.selectList('protein').some(p => p.i === 'u_veg1'),
  'custom vegan product with fiber is selectable on a vegan diet');
a.state.profile.diet = 'vegetarian';
assert(a.selectList('protein').some(p => p.i === 'u_veg1'), 'custom vegan product is selectable on a vegetarian diet');
a.removeCustomProducts();

a.state.profile.diet = 'omnivore';
for (const id of ['vp07','vp08','vp09','vp10','vp11','vp12']) {
  assert(a.selectList('protein').some(p => p.i === id), id + ' legume/plant protein is manually selectable for omnivores');
  assert(!a.pool('protein').some(p => p.i === id), id + ' remains vegan-only in automatic generation');
}

a.state.days = Array.from({length:7}, () => [[{mealId:'l',prodId:'p29',customG:null},{mealId:'d',prodId:'p29',customG:null}]]);
a.enforceWeeklyProductLimits();
const spratsCount = a.state.days.flat(2).filter(c => c.prodId === 'p29').length;
assert(spratsCount <= 1, 'weekly product limits cap sprats across all meals including same-day duplicates');

reset();
a.genWeek();
const fatMealIdx = a.calcDay(0).meals.findIndex(m => m.items.some(it => it.tpl.cat === 'fat'));
const fatCompIdx = a.calcDay(0).meals[fatMealIdx].items.findIndex(it => it.tpl.cat === 'fat');
a.state.days[0][fatMealIdx][fatCompIdx].prodId = 'f02';
const oilAlts = a.swapAlternatives(a.calcDay(0), fatMealIdx, fatCompIdx, 10);
const oliveAlt = oilAlts.find(x => x.p.i === 'f01');
assert(oliveAlt, 'olive oil appears as swap alternative for sunflower oil');
assert.equal(a.calculationAge(null), 30, 'calculationAge falls back to 30 when age is null');
assert(app.includes('const pr=sanitizeProfile(), age=calculationAge(pr.age);'), 'formulaHelp uses calculationAge');
assert(app.includes('${x.g} ${portionUnit(x.p)}'), 'client swap options render portionUnit instead of hardcoded grams');
assert(app.includes('async function decompressWithLimit('), 'hash decompression enforces a streaming byte limit');
assert(css.includes('body[data-locked="true"] #personalSettings{display:none !important}'), 'locked client mode hides personalSettings');
assert(css.includes('grid-template-columns:repeat(5,1fr)'), 'desktop stat tiles use a 5-column grid');
assert(documentHtml.includes('id="btnCopyShop"') && app.includes('function shoppingListText()'), 'shopping list text copy feature exists');

/* Energy model, athletic BMR, and customTdee calibration tests */
reset();
Object.assign(a.state.profile, {sex:'m', age:39, height:174, weight:86.7, muscular:false, lifestyle:0.26, training:0.10, goal:'gain'});
const nonMusc = a.calcTargets();
a.state.profile.muscular = true;
const musc = a.calcTargets();
assert(musc.bmr >= Math.round(nonMusc.bmrBase * 1.075), 'athletic build applies +8% BMR adjustment');
assert(musc.tdee >= 3200 && musc.tdee <= 3600, 'active muscular male TDEE is realistic (got ' + musc.tdee + ')');
assert.equal(musc.tdeeCalibrated, false, 'uncalibrated profile uses formula TDEE');

a.state.settings.customTdee = 3500;
a.migrateSettings();
const calTarget = a.calcTargets();
assert.equal(calTarget.tdee, 3500, 'customTdee overrides formula TDEE');
assert.equal(calTarget.tdeeCalibrated, true, 'tdeeCalibrated flag reflects customTdee');
assert(calTarget.kcal > 3650 && calTarget.kcal < 3850, 'gain surplus builds on calibrated TDEE');

a.applyPortableState({v:2, profile:{sex:'m',age:39,height:174,weight:86.7,muscular:true,goal:'gain'}, settings:{customTdee:3600, meals:4}, days:[]});
assert.equal(a.state.settings.customTdee, 3600, 'customTdee survives JSON import');
a.applyPortableState({v:2, profile:{age:30}, settings:{customTdee:99999}, days:[]});
assert.equal(a.state.settings.customTdee, 6500, 'customTdee is clamped to upper bound on import');
a.applyPortableState({v:2, profile:{age:30}, settings:{customTdee:200}, days:[]});
assert.equal(a.state.settings.customTdee, null, 'too-small customTdee is cleared on import');

reset();
Object.assign(a.state.profile, {sex:'m', age:39, height:174, weight:86.7, muscular:true, lifestyle:0.26, training:0.10, goal:'gain'});
a.state.settings.customTdee = 3600;
a.state.settings.gainRate = 0.25;
let hiDays = 0, hiKpfPass = 0;
const hiCounts = {k:0, p:0, f:0, c:0};
for(let w=0; w<10; w++){
  a.genWeek();
  for(let d=0; d<7; d++){
    const day = a.calcDay(d), tgt = day.targets;
    if(['k','p','f'].every(key=>{
      const want = key==='k'?tgt.kcal:key==='p'?tgt.prot:tgt.fat;
      return close(day.tot[key], want, want*0.10);
    })) hiKpfPass++;
    for(const key of ['k','p','f','c']){
      const want = key==='k'?tgt.kcal:key==='p'?tgt.prot:key==='f'?tgt.fat:tgt.carb;
      if(close(day.tot[key], want, want*0.10)) hiCounts[key]++;
    }
    hiDays++;
  }
}
assert(hiKpfPass / hiDays >= 0.95, 'high-calorie (~3875 kcal) gain menu meets kcal/P/F tolerances (' + hiKpfPass + '/' + hiDays + ')');
for(const key of ['k','p','f','c'])
  assert(hiCounts[key] / hiDays >= 0.95, 'high-calorie (~3875 kcal) ' + key + ' meets 95% floor (' + hiCounts[key] + '/' + hiDays + ')');
assert(documentHtml.includes('id="sCustomTdee"') && app.includes("class=\"btn wa-apply\""), 'optional calibration field and one-click apply control exist');

/* Expanded foods/dishes, smart recommendations, and single-meal regen */
reset();
for (const id of ['p41','p42','c33','d18','d19','f28','f29','v39','v40','r34']) {
  assert(a.PRODUCTS.some(p => p.i === id), 'new everyday product exists: ' + id);
}
for (let m = 19; m <= 31; m++) {
  const id = 'm' + m;
  const item = a.PRODUCTS.find(p => p.i === id);
  assert(item && item.dish === 1 && item.rc, 'new prepared dish has recipe: ' + id);
}
assert(!a.pool('protein').some(p => p.i === 'p41'), 'whey protein stays manualOnly in automatic generation');
assert(a.selectList('protein').some(p => p.i === 'p41'), 'whey protein is selectable manually');
a.state.profile.diet = 'vegan';
assert(a.selectList('protein').some(p => p.i === 'd19'), 'unsweetened oat drink is manually selectable on a vegan diet');
assert(a.dietAllows(a.PRODUCTS.find(p => p.i === 'm29')), 'vegetable cream soup is allowed on a vegan diet');
assert(a.goalRecommendations(a.calcDay(0), a.calcTargets()).some(txt => /B12/.test(txt)), 'vegan goal recommendations mention micronutrients');

reset();
a.genWeek();
const built0 = a.calcDay(0);
const slotRecs = a.recommendedForSlot(built0, 2, 0, 4);
assert(slotRecs.length > 0 && slotRecs.length <= 4, 'recommendedForSlot returns up to 4 candidates');
assert(new Set(slotRecs.map(r => r.p.i)).size === slotRecs.length, 'recommendations are deduplicated');
const curLunchProt = built0.meals[2].items[0].p.i;
assert(!slotRecs.some(r => r.p.i === curLunchProt), 'recommendations exclude current food');
assert(slotRecs.every(r => r.g > 0 && r.reason), 'recommendations include positive portion and reason');

const beforeOtherMeal = JSON.stringify(a.state.days[0][0]);
const regened = a.genMealForDay(0, 2);
assert.equal(regened, true, 'genMealForDay regenerates a single meal');
assert.equal(JSON.stringify(a.state.days[0][0]), beforeOtherMeal, 'genMealForDay leaves other meals untouched');
assert(typeof a.mealIdeaTip(a.calcDay(0).meals[2]) === 'string', 'mealIdeaTip returns a string tip');
assert(a.goalRecommendations(a.calcDay(0), a.calcTargets()).length >= 2, 'goalRecommendations returns multiple practical tips');
assert(documentHtml.includes('id="productPickerFilters"') && app.includes('class="swap-more"') && app.includes('class="meal-regen pro-only"'),
  'picker filters, extended client swaps, and single-meal regen controls exist');

const i18nSource = readRepo('i18n.js');
assert(documentHtml.includes('>Вирівняти БЖВ дня</button>') && i18nSource.includes("'Вирівняти БЖВ дня':'Balance day macros'"),
  'macro balancer button is clearly named in Ukrainian and English');
assert(app.includes("fitBox.style.display = fitBox.innerHTML ? 'block' : 'none';"),
  'autoFitMsg feedback banner explicitly sets display:block when populated');
reset();
assert(!a.simpleFitCandidates('carb', 'c04', 'b').some(p => p.i === 'c11'),
  'breakfast macro balancing excludes boiled potatoes');
assert(a.simpleFitCandidates('carb', 'c04', 'b').every(p => p.brk || p.i === 'c04'),
  'breakfast carb balancing uses breakfast-suitable items');
assert(a.simpleFitCandidates('fat', 'f04', 's1').every(p => !p.oil) &&
  a.simpleFitCandidates('fat', 'f04', 'b').every(p => !p.oil),
  'breakfast and snack fat balancing never introduces cooking oils or butter');
reset();
a.genWeek();
for (const meal of a.state.days[0]) {
  meal.forEach((comp, ci) => {
    if (a.MEAL_COMPS[comp.mealId][ci].cat === 'protein') {
      comp.prodId = 'p04';
      comp.customG = 40;
    }
  });
}
const fitCustomBefore = a.calcDay(0);
const fitCustomRes = a.fitSimpleDay(0);
assert(fitCustomRes.changed, 'fitSimpleDay repairs manually reduced non-staple protein portions');
const lunchP04 = a.state.days[0].flat().find(c => c.mealId === 'l' && c.prodId === 'p04');
const dinnerP04 = a.state.days[0].flat().find(c => c.mealId === 'd' && c.prodId === 'p04');
assert(lunchP04 || dinnerP04, 'fitSimpleDay keeps existing veal p04 instead of replacing all slots');
assert((lunchP04 && lunchP04.customG > 40) || (dinnerP04 && dinnerP04.customG > 40),
  'fitSimpleDay increases under-portioned p04 in place');
assert(a.simpleFitScore(a.calcDay(0), a.calcTargets()) < a.simpleFitScore(fitCustomBefore, a.calcTargets()),
  'fitSimpleDay lowers deviation score after in-place portion adjustment');
for (const meal of a.calcDay(0).meals) {
  if (meal.def.id !== 'l' && meal.def.id !== 'd') {
    assert(!meal.items.some(it => it.p.oil), 'fitSimpleDay never leaves oils in ' + meal.def.id);
  }
  if (meal.def.id === 'b') {
    assert(!meal.items.some(it => it.p.i === 'c11'), 'fitSimpleDay never puts boiled potatoes in breakfast');
  }
}

/* Keep the long simulation reproducible even when focused tests above add generators. */
vm.runInContext('__seed=123456789', context);
const weeksPerProfile = Math.max(1, +(process.env.NUTRI_TEST_WEEKS || 10));
let days = 0, macroPass = 0, coreProteinPass = 0, snackProteinPass = 0, automaticEggWhites = 0;
const byProfile = [];
for (const profile of profiles) {
  reset();
  Object.assign(a.state.profile, profile);
  const row = {profile: profile.sex+'-'+profile.goal+'-'+profile.diet, days:0, macro:0, core:0, snack:0,
    k:0,p:0,f:0,c:0, dev:{k:0,p:0,f:0,c:0}};
  for (let week=0; week<weeksPerProfile; week++) {
    a.genWeek();
    automaticEggWhites += a.state.days.flat(2).filter(c=>c.prodId==='p19').length;
    for (let d=0; d<7; d++) {
      const day = a.calcDay(d), target = day.targets;
      const macroOk = ['k','p','f'].every(key => {
        const want = key==='k' ? target.kcal : key==='p' ? target.prot : target.fat;
        return close(day.tot[key], want, want*0.10);
      });
      for(const key of ['k','p','f','c']){
        const want = key==='k' ? target.kcal : key==='p' ? target.prot : key==='f' ? target.fat : target.carb;
        const dev = Math.abs(day.tot[key]-want)/Math.max(1,want);
        if(dev<=0.10) row[key]++;
        row.dev[key]+=dev;
      }
      if (macroOk) { macroPass++; row.macro++; }
      const coreMeals = day.meals.filter(m => ['b','l','d'].includes(m.def.id));
      const snacks = day.meals.filter(m => ['s1','s2'].includes(m.def.id));
      if (coreMeals.every(m => m.tot.p >= 18)) { coreProteinPass++; row.core++; }
      if (!snacks.length || snacks.every(m => m.tot.p >= 10)) { snackProteinPass++; row.snack++; }
      days++; row.days++;
    }
  }
  byProfile.push(row);
}
const report = {
  days,
  weeksPerProfile,
  macroPassPct: +(macroPass/days*100).toFixed(2),
  coreProteinPassPct: +(coreProteinPass/days*100).toFixed(2),
  snackProteinPassPct: +(snackProteinPass/days*100).toFixed(2),
  automaticEggWhites,
  foodVolume: {
    normalProduceG: +normalVolume.produceG.toFixed(1),
    compactProduceG: +compactVolume.produceG.toFixed(1),
    reductionPct: +((1-compactVolume.produceG/normalVolume.produceG)*100).toFixed(1),
    compactMacroPct: +(compactVolume.macroPct*100).toFixed(2)
  },
  byProfile: byProfile.map(x=>({
    profile:x.profile,
    macroPct:+(x.macro/x.days*100).toFixed(2),
    corePct:+(x.core/x.days*100).toFixed(2),
    snackPct:+(x.snack/x.days*100).toFixed(2),
    nutrientPct:Object.fromEntries(['k','p','f','c'].map(k=>[k,+(x[k]/x.days*100).toFixed(2)])),
    meanAbsDevPct:Object.fromEntries(['k','p','f','c'].map(k=>[k,+(x.dev[k]/x.days*100).toFixed(2)]))
  }))
};
console.log(JSON.stringify(report, null, 2));
assert(macroPass/days >= 0.98, 'at least 98% of simulated days keep calories/protein/fat within ±10%');
assert(coreProteinPass/days >= 0.95, 'at least 95% of days keep all core meals at 18+ g protein');
assert(snackProteinPass/days >= 0.90, 'at least 90% of days keep snacks at 10+ g protein');
assert.equal(automaticEggWhites, 0, 'standalone egg whites never appear in the full automatic simulation');
for (const row of byProfile) {
  const macroFloor = row.profile.endsWith('-vegan') ? 0.95 : 0.98;
  assert(row.macro/row.days >= macroFloor, row.profile + ': macro quality floor');
  assert(row.core/row.days >= 0.95, row.profile + ': core-meal protein quality must reach 95%');
  assert(row.snack/row.days >= 0.90, row.profile + ': snack protein quality must reach 90%');
  for(const key of ['k','p','f','c'])
    assert(row[key]/row.days >= 0.95, row.profile + ': '+key+' quality must reach 95%');
}
