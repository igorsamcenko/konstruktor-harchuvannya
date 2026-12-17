const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
const app=read('app.js');
const logic=app.slice(0,app.indexOf('/* ============ РЕНДЕР ============ */'));
const wizard=app.slice(app.indexOf('function profileTargets('),app.indexOf('function beginWizard('));
vm.runInNewContext([read('food-data.js'),logic,wizard,'('+audit.toString()+')()'].join('\n'),
  {reps:Number(process.env.AUDIT_WEEKS||2),console,assert,window:{nutriLanguage:'uk'},setTimeout,clearTimeout});

function audit(){
  let seed=6172;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const t={kcal:2924,prot:141,fat:88,carb:392,fib:38,calcW:78,fatMin:47};
  assert.equal(balanceStatus({k:2868,p:156,f:77,c:382,fb:46},t).cls,'ok');
  assert.equal(inSeason(prodById('r10'),12),false);
  assert.equal(inSeason(prodById('r10'),7),true);
  assert.equal(culinaryFit(prodById('c10'),'b',[prodById('p20'),prodById('r01')]),false);
  assert(PRODUCTS.every(p=>p.cuisine&&p.cuisine.minutes>0));
  for(const id of ['s20','s21','s22']){
    const p=prodById(id);
    assert(!p.vegan&&p.mayContain.includes('egg')&&PRESETS.egg.includes(id));
  }
  let swaps=0,checks=0;
  for(const [scenario,target] of [['loss',1774],['changed',2924],['gain',2924],['high',3900],['vegan',2924]]){
    const pct=[],means=[];
    for(let i=0;i<reps;i++){
      state=DEFAULT_STATE();
      if(scenario==='changed')genWeek();
      const before=profileTargets();
      const loss=scenario==='loss';
      if(!loss)Object.assign(state.profile,{goal:'gain',sex:'m',weight:78.5,height:180,diet:scenario==='vegan'?'vegan':'omnivore'});
      state.settings.customTdee=target+(loss?385:-220);
      if(scenario==='changed')assert(needsNewMenu(before));
      genWeek();
      const review=reviewWeek();
      assert(!review.reason);
      means.push(review.energy.mean);
      pct.push(Math.abs(review.energy.pct));
      for(const row of review.rows){
        assert.equal(row.warn,balanceStatus(row.tot,calcTargets()).cls!=='ok');
        assert(calcDay(row.di).meals.flatMap(m=>m.items).every(it=>inSeason(it.p)));
      }
      const values=()=>calcDay(0).meals.flatMap(m=>m.items.map(it=>it.p.i+'-'+it.g));
      const initial=values();
      markMeal(0,0,true);
      assert.deepEqual(values(),initial);
      markMeal(0,0,true,50);
      assert.deepEqual(values(),initial);
      markMeal(0,0,false);
      assert.deepEqual(values(),initial);
      checks++;
      const alt=recommendedForSlot(calcDay(0),0,0)[0];
      assert(alt);
      assert(replaceInPlan(0,0,0,alt.p));
      assert.deepEqual(values().slice(1),initial.slice(1));
      swaps++;
    }
    console.log(scenario,target,(means.reduce((a,b)=>a+b)/reps).toFixed(1),Math.max(...pct).toFixed(2)+'%',pct.filter(x=>x>2).length+' outside');
    assert(Math.max(...pct)<=2);
  }
  console.log({checks,swaps});
}
