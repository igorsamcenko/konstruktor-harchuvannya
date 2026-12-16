const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const root=require('node:path').join(__dirname,'..');
const read=name=>fs.readFileSync(require('node:path').join(root,name),'utf8');
const html=read('index.html');
const nop=()=>{}, elements={};
function el(id){
 const listeners={};
 return {id,value:'',checked:false,hidden:html.match(new RegExp('id="'+id+'"[^>]*>'))?.[0].includes('hidden')||false,
 style:{setProperty:nop,removeProperty:nop},innerHTML:'',textContent:'',dataset:{},
 addEventListener(k,fn){(listeners[k]??=[]).push(fn)},click(){this.fire('click')},fire(k,target=this){const e={target,preventDefault:nop};for(const fn of listeners[k]||[])fn(e);this['on'+k]?.(e)},
 options:['0','0.08','0.10','0.33','0.22'].map(value=>({value})),
 classList:{toggle:nop,remove:nop,contains:()=>false,add:nop},closest(){return this},querySelector(){return this},
 querySelectorAll(){return []},matches(){return false},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},hasAttribute(){return false},removeAttribute:nop,focus:nop,scrollIntoView:nop};
}
for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))elements[id]=el(id);
const doc={getElementById:id=>elements[id],documentElement:el('root'),body:el('body'),addEventListener:nop,querySelector:()=>el('meta'),querySelectorAll:()=>[]};
const storage=new Map();
const ctx={window:null,assert,console,document:doc,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},history:{replaceState:nop},navigator:{},location:{hash:'',pathname:'/test',origin:'https://example.test',protocol:'https:'},matchMedia:()=>({matches:false,addEventListener:nop}),addEventListener:nop,confirm:()=>true,alert:nop,requestAnimationFrame:f=>f(),clearTimeout,setTimeout,URL,Blob,Response,TextEncoder,TextDecoder,btoa,atob,CompressionStream,DecompressionStream};
ctx.window=ctx;
vm.createContext(ctx);
vm.runInContext(read('food-data.js')+'\n'+read('app.js'),ctx);
vm.runInContext('let seed=741; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)',ctx);
setImmediate(async()=>{
 const run=code=>vm.runInContext(code,ctx);
 assert.ok(elements.mealsWrap.innerHTML.includes('product-select-btn'));
 run("byId('reviewPlan').click();assert.ok(byId('weekReview').innerHTML.includes('data-review'));byId('previewPlan').click();assert.ok(isClient());byId('leavePreview').click();assert.ok(!isClient());buildPrintView()");
 run(`{
   const original=JSON.stringify(localSnapshot());
   const restore=()=>applyPortableState(JSON.parse(original));
   const date=offset=>new Date((isoDay(localDate())+offset)*DAY_MS).toISOString().slice(0,10);
   state.settings.customTdee=2400;
   state.weights=[-21,-14,-7,0].map(days=>({d:date(days),w:70}));
   state.checkins=[{d:date(0),adherence:95,hunger:2,energy:4,performance:4}];
   assert.equal(weightFeedback().adjustment,-150);
   assert(!weightFeedback(state.weights.map((x,i)=>({...x,d:date(-60+i*7)}))).adjustment);
   assert(!weightFeedback(state.weights.map((x,i)=>({...x,d:date(1+i*7)}))).adjustment);
   state.profile.health.kidney=true;
   assert(!weightFeedback(state.weights.map((x,i)=>({...x,w:70-i}))).adjustment);
   assert(!applyCorrection(-150));assert(!menuReadyToShare());
   state.profile.health.kidney=false;
   assert(applyCorrection(-150));assert(!applyCorrection(-150));
   applyPortableState(JSON.parse(JSON.stringify(localSnapshot())));
   assert(!applyCorrection(-150));assert.equal(calcTargets().tdee,2400);
   assert.equal(weightFeedback().code,'waiting');
   state.profile.sex='m';state.settings.customTdee=1400;
   assert(planBlock());assert.throws(clientPayload);
   restore();
   assert.equal(PRODUCTS.filter(p=>p.recipe).length,38);
   for(const p of PRODUCTS.filter(p=>p.recipe)){
     assert(p.recipe.yieldG>0);
     for(const [id,g] of Object.entries(p.recipe.parts))assert(grocery(id)&&g>0,id);
   }
   assert(!prodById('s45').u);
   setManualExclusion(['p18'],true);
   assert(!selectList('protein').some(p=>p.recipe?.parts.p18));
   assert(!selectList('carb').some(p=>p.recipe?.parts.p18));
   setPresetState('lactose',true);setPresetState('fish',true);
   assert(!selectList('protein').some(p=>['m08','m17','p09','p20'].includes(p.i)));
   restore();
   state.profile.diet='vegan';
   assert(pool('protein').some(p=>p.i==='vp13'));
   assert(pool('protein').some(p=>p.i==='vp14'));
   assert(!pool('protein').some(p=>p.i==='vp12'));
   state.settings.powder=true;assert(pool('protein').some(p=>p.i==='vp12'));
   setPresetState('soy',true);
   assert(!pool('protein').some(p=>['vp13','vp14'].includes(p.i)));
   restore();
   state.days[0][0][0].customG=0;
   assert(!menuReadyToShare());assert.throws(clientPayload);
   restore();
   const meal=state.days[0].find(m=>m[0].mealId==='l');
   const slot=meal.find((c,i)=>MEAL_COMPS.l[i].cat==='protein');
   Object.assign(slot,{prodId:'p01',customG:150,locked:true});
   fitSimpleDay(0);assert.equal(slot.prodId,'p01');assert.equal(slot.customG,150);
   Object.assign(slot,{prodId:'m08',customG:125});
   assert.equal(shoppingTotals(false).get('m08'),125);
   assert(!shoppingTotals(true).has('m08'));
   const recipe=prodById('m08').recipe;
   assert.equal(shoppingTotals(true).get('flour'),125*recipe.parts.flour/recipe.yieldG);
   restore();
   state.settings.weekMode='batch';genWeek();
   for(let di=0;di<6;di++)assert(batchPair(di)?.every(x=>x.total===x.lunch+x.dinner));
   restore();
   const days=JSON.stringify(state.days);
   state.profile.name='PrivateName';
   const payload=clientPayload();
   assert.equal(payload.v,6);assert.deepEqual(Object.keys(payload.p).sort(),['diet','goal']);
   assert(!JSON.stringify(payload).includes('PrivateName'));
   buildPrintView();assert(!byId('printView').innerHTML.includes('PrivateName'));
   assert(payload.d.flat(2).every(x=>x.customG>0));
   const invalid=JSON.parse(JSON.stringify(payload));
   invalid.s.excluded.push(invalid.d[0][0][0].prodId);
   assert.throws(()=>applyPortableState(invalid,{compact:true}));
   assert.equal(JSON.stringify(state.days),days);
   byId('previewPlan').click();
   const di=state.activeDay;
   markMeal(di,0,true);
   const first=()=>JSON.stringify(calcDay(di).meals[0].items.map(it=>[it.p.i,it.g]));
   const breakfast=first();
   const swaps=swapAlternatives(calcDay(di),1,0);
   assert(swaps.length>0 && swaps.every(x=>Math.abs(x.delta)<=30&&Math.abs(x.protein)<=5));
   assert(applyClientSwap(1,0,swaps[0].p.i));assert.equal(first(),breakfast);
   assert(!applyClientSwap(0,0,'p01'));
   state.week-=7;rollWeek();assert(!eatenAt(di,0));
   byId('leavePreview').click();assert.equal(JSON.stringify(state.days),days);
   assert.equal(state.profile.name,'PrivateName');
   restore();
 }`);
 run(`{
   /* Вікно вибору продуктів: основні продукти першими, рідкісні в кінці. */
   const restore=(o=>()=>applyPortableState(JSON.parse(o)))(JSON.stringify(localSnapshot()));
   for(const id of ['c01','c02','c04','c10','p01','p18'])assert(prodById(id).core,id);
   for(const id of ['c26','c27','f22','m05'])assert(prodById(id).rare,id);
   assert(!PRODUCTS.some(p=>p.core&&p.rare));
   const plan=getPlan(),li=plan.findIndex(m=>m.id==='l');
   const ci=MEAL_COMPS.l.findIndex(t=>t.cat==='carb');
   for(let d=0;d<7;d++){
     const day=calcDay(d),it=day.meals[li].items.find(x=>x.ci===ci);
     const recs=recommendedForSlot(day,li,ci,4);
     assert(recs.every(r=>!r.p.rare),'no occasional foods in lunch recommendations');
     assert(recs.every(r=>!(r.p.dish&&r.p.brk)),'no breakfast dishes recommended for lunch');
     assert(recs.some(r=>r.p.core),'lunch carb recommendations include a staple');
   }
   state.days[0][li][ci].prodId='c27';
   openProductPicker({dataset:{m:String(li),c:String(ci),cat:'carb'},setAttribute(){},getBoundingClientRect:()=>({top:0,bottom:0,left:0,width:300}),isConnected:true});
   const html=byId('productPickerList').innerHTML;
   const pos=t=>html.indexOf('>'+t+'</div>');
   assert(pos('Основні')>=0 && pos('Основні')<pos('Інші продукти') && pos('Інші продукти')<pos('Іноді'));
   assert(html.indexOf('data-i="c01"')<html.indexOf('data-i="c27"'),'buckwheat is listed before crackers');
   assert(html.indexOf('data-i="c27"')>pos('Іноді'),'crackers sit in the occasional group');
   closeProductPicker(false);
   restore();
 }`);
 run(`{
   /* Автоменю частіше бере основні продукти; «Вирівняти БЖВ дня» спершу доводить замалі порції до норми. */
   const restore=(o=>()=>applyPortableState(JSON.parse(o)))(JSON.stringify(localSnapshot()));
   const goal=state.profile.goal;
   let n=0,core=0,rare=0;
   for(const g of ['loss','maintain','gain'])for(let rep=0;rep<2;rep++){
     state.profile.goal=g;genWeek();
     for(let d=0;d<7;d++)calcDay(d).meals.forEach(m=>m.items.forEach(it=>{n++;if(it.p.core)core++;if(it.p.rare)rare++;}));
   }
   assert(core/n>0.45,'automenu uses staples often: '+(core/n).toFixed(2));
   assert(rare/n<0.03,'automenu uses occasional foods rarely: '+(rare/n).toFixed(3));
   state.profile.goal=goal;
   const li=getPlan().findIndex(m=>m.id==='l');
   const pi=MEAL_COMPS.l.findIndex(t=>t.cat==='protein');
   for(let rep=0;rep<5;rep++){
     genWeek();
     const comp=state.days[0][li][pi];
     const [lo]=gramBounds(prodById(comp.prodId));
     const pid=comp.prodId;
     comp.customG=Math.max(5,lo-20);comp.locked=false;
     const res=fitSimpleDay(0);
     assert(res.changed,'fitter reports the repair');
     assert.equal(state.days[0][li][pi].prodId,pid,'under-portioned lunch protein is kept');
     assert(state.days[0][li][pi].customG>=lo,'under-portioned lunch protein grows to its lower bound');
     calcDay(0).meals.forEach((m,mi)=>m.items.forEach(it=>{
       if(!state.days[0][mi][it.ci].locked)
         assert(it.g>=gramBounds(it.p)[0]-0.5,'no portion below its lower bound after fitting: '+it.p.i+' '+it.g);
     }));
   }
   restore();
 }`);
 run(`{
   /* «Вирівняти БЖВ дня» береже основні продукти й не підставляє продукти з групи «Іноді». */
   const restore=(o=>()=>applyPortableState(JSON.parse(o)))(JSON.stringify(localSnapshot()));
   const goal=state.profile.goal;
   let coreOut=0,rareIn=0,fits=0;
   for(const g of ['loss','maintain','gain'])for(let rep=0;rep<3;rep++){
     state.profile.goal=g;genWeek();
     for(let d=0;d<7;d++){
       const day=calcDay(d);
       day.meals.forEach((m,mi)=>m.items.forEach(it=>{
         const c=state.days[d][mi][it.ci];
         if(Math.random()<0.5)c.customG=Math.round(it.g*(0.6+Math.random()*0.8));
       }));
       const res=fitSimpleDay(d);fits++;
       for(const op of res.ops){
         if(op.p.i===op.oldP.i)continue;
         if(op.oldP.core&&!op.p.core)coreOut++;
         if(op.p.rare)rareIn++;
       }
       assert(fitSimpleMaxDev(calcDay(d),calcTargets())<=0.10,'fitter still lands within 10% on day '+d);
     }
   }
   assert(fits===63);
   assert.equal(coreOut,0,'fitter does not swap a staple for a non-staple');
   assert.equal(rareIn,0,'fitter never brings in occasional foods');
   for(const cat of ['carb','protein','snackProtein','fat','sweet'])
     assert(!simpleFitCandidates(cat,null,'l').some(p=>p.rare),'no occasional candidates for '+cat);
   state.profile.goal=goal;
   restore();
 }`);
 const link=await run("packStateToUrl(true)");
 ctx.location.hash=link.slice(link.indexOf('#'));
 assert.equal(await run('unpackStateFromHash()'),true);
 run("renderAll();assert.ok(state.ui.locked);assert.ok(byId('mealsWrap').innerHTML.includes('swap-option'));byId('btnSaveBrowser').click();assert.ok(loadLocal());assert.ok(state.ui.locked);renderAll();buildPrintView();assert.ok(byId('printView').innerHTML.includes('class=\"day\"'))");
 console.log('Smoke OK',link.length);
});
