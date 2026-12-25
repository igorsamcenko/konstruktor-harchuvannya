// Run with node tests/dish.test.cjs. Dish-first planner («Для себе»), fixed seeds.
// Checks weekly limits through recipe ingredients (liver), allergen/diet filters on every
// ingredient of every planned dish, and that ordinary targets are met.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

const app = read('app.js');
const end = app.indexOf('/* ============ РЕНДЕР ============ */');
let planner = read('dish-planner.js');
const exportLine = '  return {snapDay,sanitize,render,activeMode,initialize,wizardStock,validateStock,diary,inactiveMeals,transferInactive,setMode:mode=>{draft().mode=mode;}};';
if (end < 0 || !planner.includes(exportLine))
  throw new Error('Змінилася структура app.js або dish-planner.js. Перевірте межі функцій.');
planner = planner.replace(exportLine,
  '  return {sanitize,setMode:mode=>{draft().mode=mode;},_:{buildDays,dayStatus,planTargets,total,get,rows,idsOf,swapOptions,vegGrams,qualityOf,oilyFishServings,omegaHtml,avoidPlaces,replaceAvoided,buyRows,toBuy}};');

const source = [
  'let seed=1; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);',
  read('food-data.js'), app.slice(0, end),
  'function pickerProductName(p){return p.n;} const isClient=()=>state.ui&&state.ui.mode==="client";',
  planner,
  'globalThis.H={get state(){return state},set state(v){state=v},DEFAULT_STATE,migrateSettings,sanitizeProfile,calcTargets,planBlock,PRODUCTS,BUY_AS,buyParts,foodAllowed,RECIPE_PANTRY,setPresetState,prodById,getPlan,dishPlanner,qualityLimits,weekday,monday,mergeTastes,setFavorites,genWeek,setSeed:s=>{seed=s>>>0}};'
].join('\n');
const context = {console, window:{nutriLanguage:'uk'}, setTimeout, clearTimeout, alert(){}, confirm:()=>true,
  localStorage:{getItem:()=>null, setItem(){}, removeItem(){}},
  document:{getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[]}};
vm.createContext(context);
vm.runInContext(source, context, {filename:'dish-bundle.js'});
const H = context.H, D = H.dishPlanner._;

function week({kcal, meals=4, diet='omnivore', presets=[], sex='m', weight=85, height=180, weekMode='rot3', sweet=10, seedValue=1, powder=false, pantry=null, pantryMode='only'}){
  H.state = H.DEFAULT_STATE();
  Object.assign(H.state.profile, {sex, weight, height, age:35, goal:'maintain', diet});
  Object.assign(H.state.settings, {customTdee:kcal, meals, sweetPct:sweet, weekMode, powder});
  H.migrateSettings(); H.sanitizeProfile();
  for (const preset of presets) H.setPresetState(preset, true);
  H.setSeed(seedValue);
  H.state.dishDraft = H.dishPlanner.sanitize({mode:'dishes', period:7, ...(pantry ? {pantryMode, pantry, amounts:{}} : {})});
  const targets = H.calcTargets();
  const days = D.buildDays([0,1,2,3,4,5,6], true, targets).days;
  H.state.dishDraft.days = days;
  return {targets, days};
}
// Every ingredient of every planned row, with recipe parts expanded.
function ingredients(days){
  const out = [];
  days.forEach((day, di) => {
    for (const r of D.idsOf(day)) {
      const p = D.get(r.id);
      const parts = r.parts || p?.recipe?.parts;
      if (parts) for (const id of Object.keys(parts)) out.push({di, dish:r.id, id, p:H.prodById(id) || D.get(id)});
      else out.push({di, dish:r.id, id:r.id, p});
    }
  });
  return out;
}
const timesPerWeek = (days, id) => days.reduce((n, day) =>
  n + D.idsOf(day).filter(r => r.id === id || (r.parts || D.get(r.id)?.recipe?.parts)?.[id]).length, 0);

const report = {};

// 1. Liver: these profiles planned «Печінка куряча з цибулею і гречкою» 4–7 times a week before v88.
report.liver = [];
for (const profile of [
  {kcal:3000, meals:3, presets:['gluten','egg']},
  {kcal:3500, meals:4, presets:['gluten','egg']},
  {kcal:3000, meals:3, presets:['lactose']}
]) {
  const {days} = week(profile);
  const chicken = timesPerWeek(days, 'p08'), beef = timesPerWeek(days, 'p30');
  report.liver.push({...profile, chicken, beef});
  assert(chicken <= 1, 'chicken liver at most once a week: ' + JSON.stringify(profile) + ' → ' + chicken);
  assert(beef <= 1, 'beef liver at most once a week: ' + JSON.stringify(profile) + ' → ' + beef);
}

// 2. Exclusions and diets reach every recipe ingredient.
const veganBlocked = q => (q.excludes || []).some(t => ['vegetarian','lactose','egg','nonVegan'].includes(t)) ||
  (['dairy','protein','sweet'].includes(q.c) && !q.vegan);
report.exclusions = [];
for (const profile of [
  {kcal:2200, presets:['lactose']},
  {kcal:2200, presets:['gluten','egg']},
  {kcal:2200, presets:['nuts','soy','fish']},
  {kcal:2200, diet:'vegetarian'},
  {kcal:2200, diet:'vegan'}
]) {
  const {days} = week(profile);
  const leaks = ingredients(days).filter(({p}) => p && (
    (profile.presets || []).some(tag => (p.excludes || []).includes(tag)) ||
    (profile.diet === 'vegetarian' && (p.excludes || []).includes('vegetarian')) ||
    (profile.diet === 'vegan' && veganBlocked(p))));
  report.exclusions.push({...profile, leaks:leaks.length});
  assert.deepEqual(leaks.map(x => x.dish + '/' + x.id), [], 'excluded ingredients in ' + JSON.stringify(profile));
}

// 3. Ordinary targets: complete days close to the planned energy, no empty meals.
report.energy = [];
for (const profile of [
  {kcal:1800, meals:4, sex:'f', weight:70, height:168},
  {kcal:2200, meals:4},
  {kcal:2600, meals:5}
]) {
  const {targets, days} = week(profile);
  const devs = days.map((day, di) => {
    const goal = D.planTargets(day, di, targets);
    const status = D.dayStatus(day, di, targets);
    assert.notEqual(status.level, 'red', 'no incomplete day: ' + JSON.stringify(profile) + ' ' + status.issues.join('; '));
    for (const m of H.getPlan().filter(m => m.id !== 'sw'))
      assert(D.rows(day, m.id).length, 'meal ' + m.id + ' is filled: ' + JSON.stringify(profile));
    return D.total(day).k / goal.kcal - 1;
  });
  const worst = Math.max(...devs.map(Math.abs));
  report.energy.push({...profile, worst:+(100 * worst).toFixed(1)});
  assert(worst <= 0.08, 'every day within ±8% of the plan: ' + JSON.stringify(profile) + ' ' + devs.map(d => (100 * d).toFixed(1)));
}

// 4. Automatic treats (default since v89): the day covers the full target and never exceeds it.
report.autoTreat = [];
for (const profile of [{kcal:1800, sex:'f', weight:70, height:168}, {kcal:2600}]) {
  const {targets, days} = week(profile);
  assert.equal(H.state.dishDraft.autoTreat, true, 'treats are automatic by default');
  const withTreat = days.filter(day => D.rows(day, 'sw').length).length;
  const ratios = days.map(day => D.total(day).k / targets.kcal);
  report.autoTreat.push({...profile, withTreat, min:+ratios.reduce((a, b) => Math.min(a, b)).toFixed(3), max:+ratios.reduce((a, b) => Math.max(a, b)).toFixed(3)});
  assert(withTreat >= 5, 'most days get a treat: ' + withTreat);
  assert(ratios.every(r => r <= 1 + 1e-7 && r >= 0.92), 'days cover the full target without exceeding it: ' + ratios.map(r => r.toFixed(3)));
  days.forEach((day, di) => assert.notEqual(D.dayStatus(day, di, targets).level, 'red'));
}
H.state.dishDraft = H.dishPlanner.sanitize({autoTreat:false});
assert.equal(H.state.dishDraft.autoTreat, false, 'an explicit choice to switch treats off is kept');

// 5. A swap never brings a second liver dish into the same week.
{
  const {targets, days} = week({kcal:3000, meals:3, presets:['gluten','egg']});
  const plan = H.getPlan();
  let offered = 0;
  days.forEach((day, di) => {
    for (const m of plan.filter(m => m.id !== 'sw')) {
      for (const option of D.swapOptions(day, m, di, targets)) {
        const next = {...day, [m.id]:option.entries};
        const trial = days.map((d, i) => i === di ? next : d);
        if (timesPerWeek(trial, 'p08') > 1) offered++;
      }
    }
  });
  report.liverSwaps = offered;
  assert.equal(offered, 0, 'swaps keep liver within its weekly limit');
}

// 6. Very high targets: before v90 three meals at 4000 kcal fell 8–16% short (meal and dish size caps).
report.high = [];
for (const profile of [{kcal:4000, meals:3}, {kcal:4500, meals:4}]) {
  const {targets, days} = week(profile);
  const devs = days.map(day => D.total(day).k / targets.kcal - 1);
  const worst = Math.min(...devs);
  report.high.push({...profile, worst:+(100 * worst).toFixed(1)});
  assert(worst >= -0.08, 'very high targets within 8%: ' + JSON.stringify(profile) + ' ' + devs.map(d => (100 * d).toFixed(1)));
  days.forEach((day, di) => assert.notEqual(D.dayStatus(day, di, targets).level, 'red'));
}

// 7. «Лише з наявного»: with one chicken pack before v90 dinner stayed empty and days were 30–40% short.
report.pantryOnly = [];
const fridge = ['p01','c01','c02','c13','v01','v02','v08','f02','p18','d02','p21','r01','r02'];
for (const profile of [{kcal:2200, meals:3, pantry:fridge}, {kcal:2600, meals:4, pantry:fridge}]) {
  const {targets, days} = week(profile);
  const ratios = days.map(day => D.total(day).k / targets.kcal);
  report.pantryOnly.push({kcal:profile.kcal, meals:profile.meals, min:+Math.min(...ratios).toFixed(3)});
  days.forEach((day, di) => {
    for (const m of H.getPlan().filter(m => m.id !== 'sw'))
      assert(D.rows(day, m.id).length, 'meal ' + m.id + ' is filled from the fridge: ' + profile.kcal);
    for (const {id} of ingredients([day])) assert(fridge.includes(id), 'only stocked food: ' + id);
    assert.notEqual(D.dayStatus(day, di, targets).level, 'red');
  });
  assert(Math.min(...ratios) >= 0.85, 'stocked days reach most of the target: ' + ratios.map(r => r.toFixed(2)));
}

// 8. Vegan without soy, gluten and nuts: once pea protein is allowed it reaches the snacks.
{
  const {targets, days} = week({kcal:1800, meals:4, diet:'vegan', presets:['soy','gluten','nuts'], sex:'f', weight:70, height:168, powder:true});
  const shakes = timesPerWeek(days, 'vp12');
  const protein = days.reduce((n, day) => n + D.total(day).p, 0) / 7 / targets.prot;
  report.veganPowder = {shakes, protein:+protein.toFixed(2)};
  assert(shakes >= 3, 'pea protein is used after it is allowed: ' + shakes);
  assert(protein >= 0.62, 'more plant protein with the shake: ' + protein.toFixed(2));
}

// 9. Low targets: before v90 the 1200 kcal snack came out up to 2.5 times its share.
report.lowSnack = [];
for (const profile of [{kcal:1200, meals:4, sex:'f', weight:55, height:160}, {kcal:1200, meals:5, sex:'f', weight:55, height:160}]) {
  const {targets, days} = week(profile);
  let worst = 0;
  for (const day of days) for (const m of H.getPlan().filter(m => m.id.startsWith('s')))
    worst = Math.max(worst, D.total({[m.id]:D.rows(day, m.id)}).k / (targets.kcal * m.share));
  report.lowSnack.push({meals:profile.meals, worst:+worst.toFixed(2)});
  assert(worst <= 1.8, 'snacks stay near their share at 1200 kcal: ' + worst.toFixed(2));
}

// 10. Quality (v91): vegetables every day, saturated fat within 10% of energy, lunches vary.
// Before v91 a fridge with chicken and buckwheat gave days with no vegetables and the same lunch all week.
report.quality = [];
for (const profile of [
  {kcal:1800, meals:4, sex:'f', weight:70, height:168},
  {kcal:2600, meals:4},
  {kcal:2200, meals:3, pantry:['p01','c01'], pantryMode:'prefer'},
  // Vegetarian with 3 meals has few lunches with enough protein: up to 5 repeats (v90 had 7).
  {kcal:2200, meals:3, diet:'vegetarian', sex:'f', weight:65, height:168, lunchRepeats:5}
]) {
  const {targets, days} = week(profile);
  const limits = H.qualityLimits(targets);
  const veg = days.map(day => D.vegGrams(D.idsOf(day)));
  const fatty = days.filter(day => D.qualityOf(D.idsOf(day)).sf > 1.05 * limits.sf).length;
  const lunches = {};
  for (const day of days) { const id = D.rows(day, 'l')[0]?.id; lunches[id] = (lunches[id] || 0) + 1; }
  const sameLunch = Math.max(...Object.values(lunches));
  report.quality.push({kcal:profile.kcal, diet:profile.diet || 'omnivore', fridge:!!profile.pantry, minVeg:Math.round(Math.min(...veg)), fatty, sameLunch});
  assert(veg.every(g => g >= 150), 'at least 150 g of vegetables every day: ' + veg.map(Math.round));
  assert(fatty <= 1, 'saturated fat within 10% of energy on most days: ' + fatty);
  assert(sameLunch <= (profile.lunchRepeats || 3), 'the same lunch at most 3 times a week: ' + JSON.stringify(lunches));
}

// 11. Omega-3 tip: shown when oily fish is planned less than twice a week, with EPA + DHA and a doctor note.
{
  const {days} = week({kcal:2200, meals:4});
  assert(D.oilyFishServings() < 2);
  const tip = D.omegaHtml();
  assert(/EPA \+ DHA/.test(tip) && /250 мг/.test(tip) && /лікарем/.test(tip), 'omega-3 tip explains EPA + DHA and the doctor note');
  const fish = days.map(day => ({...day, d:[{id:'p14', g:150, lock:false}]}));
  H.state.dishDraft.days = fish;
  assert.equal(D.omegaHtml(), '', 'no tip when oily fish is planned twice or more');
  week({kcal:2200, meals:4, diet:'vegan'});
  assert(/мікроводоростей/.test(D.omegaHtml()), 'vegans are pointed to algal oil');
  report.omega = 'ok';
}

// 12. Convenience (v92).
{
  const {targets, days} = week({kcal:2400, meals:4});
  // The week runs from today: a weekday that has passed without a diary entry is next week's day.
  const slot = context.window.dishSlotDay;
  const today = H.monday() + H.weekday();
  for (let di = 0; di < 7; di++) {
    const d = slot(di);
    assert(d >= today && d < today + 7, 'day '+di+' falls within the next seven days');
  }
  // Swap offers up to five options, and real alternatives come before the same dish with a side.
  const plan = H.getPlan().filter(m => m.id !== 'sw');
  let most = 0;
  days.forEach((day, di) => plan.forEach(m => {
    const options = D.swapOptions(day, m, di, targets);
    assert(options.length <= 5, 'no more than five swap options');
    most = Math.max(most, options.length);
  }));
  assert(most >= 4, 'swap sheet offers more than three options: '+most);
  // «Не пропонувати» then «Замінити в усіх днях» removes the dish from every open meal.
  const count = id => H.state.dishDraft.days.flatMap(day => Object.values(day).flat()).filter(r => r.id === id).length;
  const ids = H.state.dishDraft.days.flatMap(day => ['l','d'].flatMap(mid => (day[mid] || []).map(r => r.id)));
  const id = ids.sort((a, b) => ids.filter(x => x === b).length - ids.filter(x => x === a).length)[0];
  const before = count(id);
  H.state.dishDraft.avoid.push(id);
  assert.equal(D.avoidPlaces(id).length > 0, true);
  D.replaceAvoided(id);
  report.avoidReplace = {id, before, after:count(id), most};
  assert(count(id) < before, 'the avoided dish is replaced');
  assert.equal(count(id), 0, 'the avoided dish is replaced in every open meal');
}

// 12a. Shopping, food data and block reasons (v98).
{
  for (const p of H.PRODUCTS) assert((p.fb || 0) <= p.cb + 1e-9, p.n+': fibre is part of carbohydrate, so it cannot exceed it');
  week({kcal:2000, meals:4});
  const draft = H.state.dishDraft;
  draft.pantry = [];draft.amounts = {};
  draft.days = Array.from({length:7}, () => ({}));
  draft.days[0].l = [{id:'c11', g:200}];
  draft.days[1].l = [{id:'c11', g:100}];
  let rows = D.buyRows();
  assert(!rows.some(x => H.BUY_AS[x.p.i]), 'the shopping list has no boiled food that is sold raw or dry');
  assert.equal(Math.round(rows.find(x => x.p.i === 'potato').g), 318, 'boiled potatoes are counted as raw');
  draft.pantry = ['potato'];
  assert(!D.toBuy().some(([p]) => p.i === 'potato'), 'raw potatoes at home cover boiled ones in the menu');
  draft.pantry = ['c11'];
  assert(!D.toBuy().some(([p]) => p.i === 'potato'), 'boiled potatoes marked in an older save still count');
  draft.pantry = ['potato'];draft.amounts = {potato:118};
  assert.equal(Math.round(D.toBuy().find(([p]) => p.i === 'potato')[1]), 200, 'a partial raw supply reduces what to buy');
  /* v100: dishes made of several foods. */
  const buys = id => D.toBuy().find(([p]) => p.i === id)?.[1] || 0, near = (a, b, text) => assert(Math.abs(a-b) < 0.6, text+': '+a+' / '+b);
  draft.pantry = [];draft.amounts = {};
  draft.days[2].l = [{id:'c34', g:200}];
  draft.days[3].b = [{id:'c28', g:300}, {id:'c07', g:40}];
  draft.days[4].l = [{id:'c38', g:200}];
  const menuBefore = JSON.stringify(draft.days);
  rows = D.buyRows();
  assert(!rows.some(x => ['c34', 'c28', 'c38'].includes(x.p.i)), 'mash, pumpkin porridge and baked sweet potato are bought as raw foods');
  assert.equal(new Set(rows.map(x => x.p.i)).size, rows.length, 'one line per food');
  near(buys('potato'), 318+171, 'boiled potatoes and mash share one line');
  near(buys('d05'), 30, 'milk for the mash');near(buys('f03'), 9.2, 'butter for the mash');
  near(buys('v19'), 141, 'pumpkin');near(buys('c07'), 85, 'millet of the porridge and plain millet share one line');near(buys('batat'), 210, 'raw sweet potato');
  assert.equal(JSON.stringify(draft.days), menuBefore, 'the shopping list never changes the menu');
  assert.equal(rows.find(x => x.p.i === 'f03').ids.join(), 'f03', 'ticking butter does not mark the mash as ready at home');
  draft.pantry = ['f03'];
  assert.equal(buys('f03'), 0, 'butter at home is not bought');near(buys('potato'), 489, 'butter at home does not cover the potatoes');
  draft.pantry = ['c34'];
  near(buys('potato'), 318, 'ready mash at home needs no potatoes');assert.equal(buys('d05')+buys('f03'), 0, 'ready mash at home needs no milk or butter');
  for (const id of ['c34', 'c28', 'c38', 'vp10', 'v18', 'dpfries']) {
    const p = D.get(id), sum = {k:0, p:0, f:0, cb:0};
    for (const [target, ratio] of H.buyParts(id)) {
      const q = D.get(target) || D.ingredient?.(target) || {k:86, p:1.57, f:0.05, cb:20.1};
      const r = target === 'potato' ? {k:77, p:2.05, f:0.09, cb:17.49} : q;
      for (const key of Object.keys(sum)) sum[key] += r[key]*ratio;
    }
    assert(Math.abs(sum.k-p.k) <= p.k*0.06, p.n+': bought foods give the energy of the dish, '+sum.k.toFixed(1)+' / '+p.k);
    for (const key of ['p', 'f', 'cb']) assert(Math.abs(sum[key]-p[key]) <= (id === 'dpfries' ? 2 : id === 'vp10' ? 1.5 : 1.3), p.n+': '+key+' '+sum[key].toFixed(1)+' / '+p[key]);
  }
  assert(!H.foodAllowed(D.get('c34'), new Set(['f03'])) && H.foodAllowed(D.get('c34'), new Set(['c07'])), 'an avoided part rules the dish out');
  /* v101: five more ready dishes. */
  draft.days = Array.from({length:7}, () => ({}));draft.pantry = [];
  draft.days[0].l = [{id:'vp10', g:200}, {id:'v18', g:200}];
  draft.days[1].l = [{id:'p14', g:150}, {id:'dpfries', g:100}];
  draft.days[2].b = [{id:'dpbacon', g:30}, {id:'c11', g:100}];
  rows = D.buyRows();
  assert(!rows.some(x => ['vp10', 'v18', 'p14', 'dpfries', 'dpbacon'].includes(x.p.i)), 'the five dishes are bought as raw foods');
  near(buys('c24'), 80, 'dry peas');near(buys('mackerel'), 192, 'raw mackerel');near(buys('bacon'), 98.1, 'raw bacon');
  near(buys('potato'), 226+106, 'fries and boiled potatoes share one line');
  near(buys('f02'), 14.7+9, 'oil of the fries and of the salad share one line');
  near(buys('v10'), 64, 'lettuce');near(buys('v01'), 72, 'cucumber');near(buys('v02'), 60, 'tomato');
  /* v102: baked mackerel has the values of baked fish, and a saved menu keeps its grams. */
  const fish = D.get('p14'), rawFish = H.RECIPE_PANTRY.mackerel;
  assert(Math.abs(fish.p*4+fish.f*9-fish.k) < fish.k*0.03, 'mackerel energy follows its protein and fat');
  for (const key of ['k', 'p', 'f']) assert(Math.abs(rawFish[key]*1.28-fish[key]) <= fish[key]*0.01, 'raw mackerel gives the baked '+key);
  const reopened = H.dishPlanner.sanitize(JSON.parse(JSON.stringify(draft)));
  const grams = days => JSON.stringify(Array.from(days).map(day => Object.entries(day).filter(([, list]) => list.length).map(([m, list]) => [m, Array.from(list).map(r => [r.id, r.g])]).sort()));
  assert.equal(grams(reopened.days), grams(draft.days), 'a saved menu with mackerel opens with the same dishes and grams');
  const allowed = (id, ...ex) => H.foodAllowed(D.get(id), new Set(ex));
  assert(!allowed('v18', 'v01') && !allowed('v18', 'f02') && allowed('v18', 'v03'), 'an avoided vegetable or oil rules the salad out');
  assert(!allowed('dpfries', 'c11') && !allowed('dpfries', 'f02'), 'avoiding potatoes or oil rules fries out');
  assert(!allowed('vp10', 'c24') && !allowed('p14', 'mackerel') && !allowed('dpbacon', 'bacon'), 'the raw food rules its dish out');
  assert(!allowed('dp-carp-potato', 'v01'), 'the salad inside a dish counts too');
  for (const [dish, raw] of [['p14', 'mackerel'], ['dpbacon', 'bacon']]) {
    const tags = H.RECIPE_PANTRY[raw];
    assert(!tags.vegan && D.get(dish).excludes.every(tag => tags.excludes.includes(tag)), raw+' keeps the allergen tags of the dish');
  }
  draft.days = Array.from({length:7}, () => ({}));draft.pantry = [];
  let lists = 0;
  for (const [kcal, sex] of [[1500, 'f'], [1700, 'f'], [2000, 'f']]) {
    const {targets, days} = week({kcal, sex, weight:62, height:168, meals:4});
    days.forEach((day, di) => H.getPlan().filter(m => m.id !== 'sw').forEach(m => {
      const seen = new Map();
      for (const x of D.swapOptions(day, m, di, targets)) {
        lists++;
        const key = [...new Set(x.entries.flatMap(r => Object.keys(D.get(r.id).recipe?.parts || {[r.id]:1})))].sort().join('+');
        const plain = x.entries.every(r => !D.get(r.id).recipe);
        assert(!seen.has(key) || !plain && !seen.get(key), 'the same food is offered once: '+x.title);
        seen.set(key, plain);
      }
    }));
  }
  assert(lists > 100);
  const reason = (profile, customTdee) => {
    H.state = H.DEFAULT_STATE();
    Object.assign(H.state.profile, profile);H.state.settings.customTdee = customTdee;
    H.migrateSettings();H.sanitizeProfile();
    return H.planBlock(H.calcTargets());
  };
  const small = {sex:'f', age:75, height:150, weight:42, lifestyle:0, training:0};
  assert.match(reason({...small, goal:'maintain'}, null), /1\u00a0200 ккал/, 'the block names the minimum');
  assert.match(reason({...small, goal:'maintain'}, null), /лікарем або дієтологом/, 'the block says what to do next');
  assert.match(reason({sex:'f', age:35, height:168, weight:60, goal:'maintain'}, 1000), /Фактична підтримка/);
  assert.match(reason({sex:'f', age:35, height:168, weight:60, goal:'loss'}, 1200), /Оберіть підтримку/);
  assert.equal(reason({sex:'f', age:35, height:168, weight:60, goal:'maintain'}, 1200), '');
  report.shopping = {lists};
}

// 13. One «Подобається / Не пропонувати» list for both modes (v94).
{
  week({kcal:2400, meals:4});
  H.state.settings.favorites = ['p01'];
  H.state.dishDraft.favorites = ['dp-toast'];
  H.state.dishDraft.avoid = ['p13'];
  H.mergeTastes();
  assert.deepEqual([...H.state.settings.favorites].sort(), ['dp-toast','p01'], 'saved likes from both modes are kept');
  assert.deepEqual([...H.state.dishDraft.favorites].sort(), ['dp-toast','p01']);
  // The client-mode generator skips what «Для себе» marked as «Не пропонувати».
  const used = id => H.state.days.flat(2).filter(c => c.prodId === id).length;
  H.state.dishDraft.avoid = [];
  H.setSeed(3); H.genWeek();
  const top = Object.entries(H.state.days.flat(2).reduce((a, c) => (a[c.prodId] = (a[c.prodId] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1])[0][0];
  const before = used(top);
  H.state.dishDraft.avoid = [top];
  H.setSeed(3); H.genWeek();
  report.sharedAvoid = {id:top, before, after:used(top)};
  assert(before > 0 && used(top) === 0, 'client menu leaves out a product marked «Не пропонувати»');
}

console.log(JSON.stringify(report, null, 1));
