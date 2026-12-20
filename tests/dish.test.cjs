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
const exportLine = '  return {sanitize,render,activeMode,initialize,wizardStock,validateStock,diary,inactiveMeals,transferInactive,setMode:mode=>{draft().mode=mode;}};';
if (end < 0 || !planner.includes(exportLine))
  throw new Error('Змінилася структура app.js або dish-planner.js. Перевірте межі функцій.');
planner = planner.replace(exportLine,
  '  return {sanitize,setMode:mode=>{draft().mode=mode;},_:{buildDays,dayStatus,planTargets,total,get,rows,idsOf,swapOptions}};');

const source = [
  'let seed=1; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);',
  read('food-data.js'), app.slice(0, end),
  'function pickerProductName(p){return p.n;} const isClient=()=>state.ui&&state.ui.mode==="client";',
  planner,
  'globalThis.H={get state(){return state},set state(v){state=v},DEFAULT_STATE,migrateSettings,sanitizeProfile,calcTargets,setPresetState,prodById,getPlan,dishPlanner,setSeed:s=>{seed=s>>>0}};'
].join('\n');
const context = {console, window:{nutriLanguage:'uk'}, setTimeout, clearTimeout, alert(){}, confirm:()=>true,
  localStorage:{getItem:()=>null, setItem(){}, removeItem(){}},
  document:{getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[]}};
vm.createContext(context);
vm.runInContext(source, context, {filename:'dish-bundle.js'});
const H = context.H, D = H.dishPlanner._;

function week({kcal, meals=4, diet='omnivore', presets=[], sex='m', weight=85, height=180, weekMode='rot3', sweet=10, seedValue=1}){
  H.state = H.DEFAULT_STATE();
  Object.assign(H.state.profile, {sex, weight, height, age:35, goal:'maintain', diet});
  Object.assign(H.state.settings, {customTdee:kcal, meals, sweetPct:sweet, weekMode});
  H.migrateSettings(); H.sanitizeProfile();
  for (const preset of presets) H.setPresetState(preset, true);
  H.setSeed(seedValue);
  H.state.dishDraft = H.dishPlanner.sanitize({mode:'dishes', period:7});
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

console.log(JSON.stringify(report, null, 1));
