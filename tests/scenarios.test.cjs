// Run with node tests/scenarios.test.cjs. Synthetic profiles, fixed seed.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const app = read('app.js');
const end = app.indexOf('/* ============ РЕНДЕР ============ */');
const startCheck = app.indexOf('function menuReadyToShare');
const endCheck = app.indexOf("byId('btnPrint').addEventListener",startCheck);
if (end < 0 || startCheck < end || endCheck < startCheck)
  throw new Error('Змінилася структура app.js. Перевірте межі функцій.');
const source = [
  'let seed=15122026; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);',
  read('food-data.js'), app.slice(0,end), app.slice(startCheck,endCheck),
  '('+scenarios.toString()+')()'
].join('\n');
vm.runInNewContext(source,{console,assert:require("node:assert/strict"),window:{nutriLanguage:'uk'},setTimeout,clearTimeout});

function scenarios(){
  const report = {};
  const round = value => +value.toFixed(2);
  function reset(profile={},settings={}){
    state=DEFAULT_STATE();
    Object.assign(state.profile,profile);
    Object.assign(state.settings,settings);
    migrateSettings();
    sanitizeProfile();
  }
  report.catalog = {products:PRODUCTS.length, dishes:PRODUCTS.filter(p=>p.dish).length,
    estimatedQuality:PRODUCTS.filter(p=>qualityNutrients(p).estimated).length};
  reset({sex:'m',height:174,weight:88,age:35,goal:'gain',lifestyle:0.33,training:0.10});
  report.estimatedTdee = [calcTargets().tdee];
  state.profile.muscular=true;
  report.estimatedTdee.push(calcTargets().tdee);
  reset({sex:'m'},{customTdee:1400});
  const t=calcTargets();
  report.loss = {tdee:t.tdee,kcal:t.kcal,start:state.profile.weight,
    projected:round(forecastRange(t,4).linear),block:generationBlockReason()};
  reset({}, {customTdee:2400});
  const date=n=>new Date((isoDay(localDate())+n)*DAY_MS).toISOString().slice(0,10);
  const weights=[-21,-14,-7,0].map(n=>({d:date(n),w:70}));
  const ci=[{d:date(0),adherence:95,hunger:2,energy:4,performance:4}];
  state.weights=weights;state.checkins=ci;
  assert(applyCorrection(-150));
  assert(!applyCorrection(-150));
  assert.equal(calcTargets().tdee,2400);
  reset();
  safeGenWeek();
  state.profile.age=16;
  report.minor={blocked:medicalSafety().blocked,dayTarget:calcDay(0).targets.kcal};
  state.profile.age=30;
  state.profile.health.kidney=true;
  report.blockedAdjustment=weightFeedback(weights.map((x,i)=>({...x,w:70-i})),calcTargets(),ci).adjustment;
  state.profile.health.kidney=false;
  setManualExclusion(['p18'],true);
  report.recipesWithEgg=selectList('protein').filter(p=>/яйц/.test(p.rc||'')).map(p=>p.i);
  state.ui={mode:'client',locked:true};
  for(let i=0;i<3;i++){state.activeDay=i;applyClientSwap(2,0,'p30');}
  applyPortableState(JSON.parse(JSON.stringify(localSnapshot())));
  report.lockedAfterRestore=state.ui.locked;
  reset();
  genWeek();
  for(const meal of state.days[0]) for(const comp of meal) comp.customG=0;
  report.zeroDay={kcal:calcDay(0).tot.k,ready:menuReadyToShare(),reason:generationBlockReason()};
  reset({goal:'gain'},{weekMode:'batch'});
  genWeek();
  report.batch={sameProducts:0,samePortions:0};
  for(let i=1;i<7;i++){
    const previous=calcDay(i-1).meals[3], next=calcDay(i).meals[2];
    if(previous.items.every((x,j)=>x.p.i===next.items[j].p.i)){
      report.batch.sameProducts++;
      if(previous.items.every((x,j)=>x.g===next.items[j].g)) report.batch.samePortions++;
    }
  }
  const profiles=[
    ['omnivore',4,2400,'rot3','maintain','f'],['omnivore',4,3800,'rot3','gain','m'],
    ['vegan',3,2350,'vary','maintain','f'],['vegan',4,3800,'rot3','gain','m'],
    ['vegetarian',5,2100,'batch','maintain','f'],['omnivore',3,1700,'rot2','loss','f']
  ];
  report.profiles=[];
  for(const [diet,meals,customTdee,weekMode,goal,sex] of profiles){
    reset({diet,goal,sex,...(sex==='m'?{weight:88,height:174,age:35}:{})},{meals,customTdee,weekMode});
    const row={diet,meals,weekMode,kcal:calcTargets().kcal,days:0,kpf:0,carbs:0,fiber:0,
      offers:0,over30:0,maxGap:0,example:null,peaPowder:0,daysWithPowder:0};
    const distinct=new Set();
    for(let week=0;week<3;week++){
      genWeek();
      for(let di=0;di<7;di++){
        const day=calcDay(di),target=day.targets;
        row.days++;
        distinct.add(JSON.stringify(state.days[di]));
        if(['k','p','f'].every((key,i)=>Math.abs(day.tot[key]/[target.kcal,target.prot,target.fat][i]-1)<=.10))row.kpf++;
        if(Math.abs(day.tot.c/target.carb-1)<=.10)row.carbs++;
        if(day.tot.fb>=target.fib)row.fiber++;
        const count=day.meals.flatMap(m=>m.items).filter(it=>it.p.i==='vp12').length;
        row.peaPowder+=count;
        if(count)row.daysWithPowder++;
        for(const [mi,meal] of day.meals.entries())for(const it of meal.items){
          for(const alt of swapAlternatives(day,mi,it.ci,3)){
            const gap=Math.abs(alt.g*alt.p.k-it.g*it.p.k)/100;
            row.offers++;
            if(['protein','snackProtein'].includes(it.tpl.cat))assert(Math.abs(alt.g*alt.p.p-it.g*it.p.p)<=500.00001);
            if(gap>30)row.over30++;
            if(gap>row.maxGap){
              row.maxGap=gap;
              row.example=[it.p.n,it.g,alt.p.n,alt.g];
            }
          }
        }
      }
    }
    row.maxGap=round(row.maxGap);
    row.distinctTemplates=distinct.size;
    report.profiles.push(row);
  }
  reset();
  genWeek();
  state.ui={mode:'client',locked:true};
  for(let i=0;i<3;i++){state.activeDay=i;applyClientSwap(2,0,'p30');}
  report.liver={count:state.days.flat(2).filter(c=>c.prodId==='p30').length,
    limit:prodById('p30').maxPerWeek,ready:menuReadyToShare()};
  reset();
  genWeek();
  state.ui={mode:'client',locked:true};
  state.done={'0:0':1};
  const day=calcDay(0), amounts=meal=>meal.items.map(x=>x.g).join('/');
  report.eaten={changed:0,tried:0};
  for(let mi=1;mi<day.meals.length;mi++)for(const item of day.meals[mi].items){
    for(const alt of swapAlternatives(day,mi,item.ci,3)){
      const backup=cloneDay(state.days[0]);
      report.eaten.tried++;
      applyClientSwap(mi,item.ci,alt.p.i);
      if(amounts(day.meals[0])!==amounts(calcDay(0).meals[0]))report.eaten.changed++;
      state.days[0]=backup;
    }
  }
  assert.equal(report.loss.projected,report.loss.start);
  assert(report.minor.blocked && report.lockedAfterRestore && !report.zeroDay.ready);
  assert.equal(report.recipesWithEgg.length,0);
  assert.equal(report.batch.sameProducts,6);
  assert(report.liver.count<=report.liver.limit);
  assert(report.eaten.tried>0&&!report.eaten.changed);
  for(const row of report.profiles){
    assert(!row.over30&&!row.daysWithPowder);
    assert(row.kpf/row.days>=0.95 && row.carbs/row.days>=0.95);
  }
  console.log(JSON.stringify(report,null,2));
}
