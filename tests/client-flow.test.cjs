const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');

const root = join(__dirname, '..');
// Since v89 the treat is added automatically. Scenarios written for the treat reserve
// (main meals at 100 - share %) switch it off before the first menu is built (owner's OK, 20.12.2026).
const manualTreat = page => page.evaluate(()=>{state.dishDraft=dishPlanner.sanitize({...(state.dishDraft||{}),autoTreat:false});});
const types = { html:'text/html', js:'text/javascript', css:'text/css', png:'image/png', jpg:'image/jpeg', webp:'image/webp', webmanifest:'application/manifest+json' };
const server = createServer(async (req,res)=>{
  const name = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
  if(!/^[a-z0-9.-]+$/i.test(name)){ res.writeHead(404).end(); return; }
  try {
    const file = await readFile(join(root,name));
    res.writeHead(200,{'Content-Type':(types[name.split('.').pop()]||'application/octet-stream')});
    res.end(file);
  } catch {
    res.writeHead(404).end();
  }
});

async function main(){
  // v94: a new profile starts empty, so every scenario enters age, height and weight (owner's consent 20.12.2026).
  const fillBasics=async page=>{for(const [id,v] of [['fAge','30'],['fHeight','168'],['fWeight','70']]){await page.locator('#'+id).fill(v);await page.locator('#'+id).blur();}};
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:'+server.address().port+'/';
  const browser = await chromium.launch({executablePath:process.env.NUTRI_BROWSER_PATH,channel:process.env.NUTRI_BROWSER_CHANNEL || undefined});
  try {
    const pro = await browser.newPage();
    const errors = [];
    pro.on('pageerror',error=>errors.push(error));
    await pro.addInitScript(()=>{
      window.confirm=()=>true;
      window.alert=()=>{};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedLink=text;}}});
    });
    await pro.goto(url);
    await pro.locator('#forClient').click();
    // v94: a new profile starts with empty age, height and weight (owner's consent 20.12.2026).
    await pro.locator('#fHeight').fill('168');await pro.locator('#fHeight').blur();await pro.locator('#fWeight').fill('70');await pro.locator('#fWeight').blur();
    await pro.locator('#fAge').fill('16');
    await pro.locator('#fAge').blur();
    assert.equal(await pro.locator('#fAge').inputValue(),'16');
    assert(await pro.locator('#btnGenWeek').isDisabled());
    assert(await pro.locator('#btnShareClient').isDisabled());
    await pro.locator('#fAge').fill('30');
    await pro.locator('#fAge').blur();
    assert(await pro.locator('#btnGenWeek').isEnabled());
    await pro.locator('#wizardNext').click();
    await pro.locator('#wizardNext').click();
    await pro.locator('[data-set="fish"]').click();
    await pro.locator('#wizardNext').click();

    const snack = pro.locator('.product-select-btn[data-cat="snackProtein"]').first();
    await snack.click();
    await pro.locator('.product-option[data-i="p01"]').click();
    assert.match(await snack.innerText(),/Куряче філе/);

    await pro.locator('#btnShareClient').click();
    await pro.waitForFunction(()=>window.copiedLink);
    const link = await pro.evaluate(()=>window.copiedLink);
    assert.match(link,/#p=[cr]/);

    const client = await browser.newPage({ viewport:{width:390,height:844} });
    client.on('pageerror',error=>errors.push(error));
    await client.addInitScript(()=>{
      window.alert=()=>{};
      window.print=()=>{window.printRequested=true;};
    });
    await client.goto(link);
    await client.locator('body[data-mode="client"]').waitFor();
    assert(await client.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await client.locator('#dayTabs button').first().click();
    const snackRow = client.locator('#mealsWrap .meal').nth(1).locator('.comp').first();
    assert.match(await snackRow.innerText(),/Куряче філе/);
    const excludedFish = ['p09','p10','p11','p12','p13','p14','p15','p23','p24','p29','p38','m17'];
    for(let day=0;day<7;day++){
      await client.locator('#dayTabs button').nth(day).click();
      const options = await client.locator('.swap-option').evaluateAll(nodes=>nodes.map(node=>node.dataset.i));
      assert(options.length>0);
      assert(!options.some(id=>excludedFish.includes(id)),`fish in suggested swaps for day ${day+1}`);
    }
    await client.locator('#dayTabs button').first().click();
    const breakfast=client.locator('#mealsWrap .meal').first();
    await breakfast.locator('.ckEat').check();
    const portions=await breakfast.locator('.gstat').allTextContents();
    await snackRow.locator('summary').click();
    const swap = snackRow.locator('.swap-option').first();
    const replacement = await swap.locator('span').first().textContent();
    const portion = (await swap.locator('span').last().textContent()).match(/\d+/)[0];
    await swap.click();
    assert.deepEqual(await breakfast.locator('.gstat').allTextContents(),portions);
    if(await client.locator('#ingredients').isChecked())await client.locator('#ingredients').uncheck();
    assert((await snackRow.locator('.pname').innerText()).includes(replacement));
    assert((await snackRow.locator('.gstat').innerText()).startsWith(portion+' '));
    assert((await client.locator('#shopList').textContent()).includes(replacement));

    await client.locator('#btnPrint').click();
    assert(await client.evaluate(()=>window.printRequested));
    const printedSnack = client.locator('#printView .day').first().locator('tr').filter({hasText:replacement}).filter({hasText:portion});
    assert(await printedSnack.count()>0,'the selected product and portion reach the print view');
    const pdf = await client.pdf({format:'A4'});
    assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    assert.deepEqual(errors,[]);
    console.log('Browser workflow: age → exclusions → manual choice → shared menu → swap → shopping → PDF passed');
    const me=await browser.newPage({viewport:{width:360,height:800}});
    me.on('pageerror',e=>errors.push(e));
    await me.addInitScript(()=>{window.confirm=()=>true;});
    await me.goto(url);
    const click=id=>me.locator('#'+id).click();
    const next=()=>click('wizardNext');
    const portionsOfDay=()=>me.evaluate(()=>calcDay(state.activeDay).meals.map(m=>m.items.map(it=>[it.p.i,it.g])));
    await click('forMe');
    await fillBasics(me);
    await next();await next();await next();
    assert(await me.locator('#dishPlanner .dp-row').count()>=3,'wizard initializes the day');
    await me.locator('#dpModesBox > summary').click();
    await me.locator('[data-dp-mode=pro]').click();
    const original=await portionsOfDay();
    await click('editProfile');
    await me.locator('#fWeight').fill('85');
    await click('wizardCancel');
    assert.deepEqual(await portionsOfDay(),original);
    await click('editProfile');await next();
    await me.locator('.goal[data-v="gain"]').click();
    await next();await next();
    const plan=await portionsOfDay();
    assert.notDeepEqual(plan.flat().map(x=>x[0]),original.flat().map(x=>x[0]));
    await me.locator('.dish-toggle').first().click();
    assert(await me.locator('#mealItems0').isHidden());
    await me.locator('.dish-toggle').first().click();
    const pick=me.locator('.product-select-btn').first();
    await pick.click();
    assert.equal(await me.locator('#swapScope').inputValue(),'item');
    await me.locator('.product-option').first().click();
    assert.deepEqual((await portionsOfDay()).flat().slice(1),plan.flat().slice(1));
    await pick.click();
    await me.selectOption('#swapScope','meal');
    await me.locator('.product-option').first().click();
    assert.deepEqual((await portionsOfDay()).slice(1),plan.slice(1));
    await click('openPersonal');
    const before=await portionsOfDay();
    const first=me.locator('.portion-percent').first();
    await first.fill('50');await first.blur();
    assert.deepEqual(await portionsOfDay(),before);
    assert(await me.evaluate(()=>Math.abs(actualDay(state.activeDay).k-calcDay(state.activeDay).meals[0].tot.k/2)<0.01));
    await click('extraBox > summary');
    await me.selectOption('#extraFood','r01');
    await click('extraForm button');
    assert(await me.evaluate(()=>Math.abs(actualDay(state.activeDay).k-calcDay(state.activeDay).meals[0].tot.k/2-prodById('r01').k)<0.01));
    assert.deepEqual(await portionsOfDay(),before);
    assert.equal(await me.locator('#intakeWeek tbody tr').count(),7);
    assert.equal(await me.locator('.intake progress').count(),4);
    await click('quickSave');
    await me.reload();
    await me.locator('body[data-mode="client"]').waitFor();
    assert.deepEqual(await portionsOfDay(),before);
    assert.equal(await first.inputValue(),'50');
    await me.locator('[data-remove-extra]').click();
    assert(await me.evaluate(()=>state.extras.length===0));
    await me.locator('.ckEat').first().uncheck();
    assert.equal(await me.evaluate(()=>actualDay(state.activeDay).k),0);
    for(const width of [320,390,768,1440]){
      await me.setViewportSize({width,height:800});
      assert(await me.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width);
    }
    assert.deepEqual(errors,[]);
    console.log('Wizard, both replacement modes, diary, reload and responsive layouts passed');
    const dish=await browser.newPage({viewport:{width:390,height:844}});
    dish.on('pageerror',e=>errors.push(e));
    await dish.addInitScript(()=>{
      window.confirm=()=>true;
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedCart=text;}}});
    });
    await dish.goto(url);
    await dish.locator('#forMe').click();await fillBasics(dish);
    for(let i=0;i<3;i++)await dish.locator('#wizardNext').click();
    assert(await dish.locator('#dishPlanner').isVisible());
    assert(await dish.locator('#mealsWrap').isHidden());
    const day=()=>dish.evaluate(()=>state.dishDraft.days[state.activeDay]);
    const picker=dish.locator('#dpChoose');
    await dish.evaluate(()=>{state.dishDraft.days[state.activeDay]={};dishPlanner.render();});
    await dish.locator('[data-dp=pick][data-mid=l]').click();
    await picker.locator('[name=query]').fill('філ');
    assert(await picker.locator('[data-dp-match=p01]').isVisible());
    await picker.locator('[name=query]').fill('zzyy-notfound');
    assert.match(await picker.locator('#dpSearchCount').innerText(),/Нічого не знайдено/);
    await picker.locator('[name=query]').fill('КУРКОЮ плов');
    await picker.locator('[data-dp-match=m11]').click();
    assert.equal(await picker.locator('[name=food]').inputValue(),'m11');
    await picker.locator('[name=grams]').fill('350');
    await picker.locator('button[type=submit]').click();
    assert.deepEqual((await day()).l,[{id:'m11',g:350,lock:false}]);
    const kcal=await dish.evaluate(()=>prodById('m11').k);
    const expectPlov=await dish.evaluate(()=>Object.entries(prodById('m11').recipe.parts).reduce((x,[id,g])=>x+prodById(id).k*g,0)/1400);
    assert.equal(kcal,expectPlov);
    assert.match(await dish.locator('.dp-day-intro .dp-macros').textContent(),new RegExp(String(Math.round(kcal*35)/10).replace('.','[.,]')));
    assert.match(await dish.locator('#dpShopping').innerText(),/Куряче філе/);
    await dish.locator('[data-dp=actions][data-mid=l]').click();
    await dish.locator('[data-dp=lock][data-mid=l]').check();
    await dish.locator('#dpModesBox > summary').click();
    await dish.locator('[data-dp-mode=auto]').click();
    await dish.locator('[data-dp=fill]').click();
    const generated=await day();
    assert(generated.b.length>0&&generated.d.length>0);
    assert.deepEqual(generated.l[0],{id:'m11',g:350,lock:true});
    await dish.locator('[data-dp=undo]').click();
    assert.equal((await day()).b?.length||0,0);
    await dish.locator('[data-dp=pick][data-mid=d]:not([data-index])').click();
    await dish.locator('#dpNewRecipe').click();
    const recipe=dish.locator('#dpRecipeForm');
    await recipe.locator('[name=title]').fill('Домашня курка');
    await recipe.locator('[name=yieldG]').fill('160');
    await recipe.locator('[data-ingredient]').selectOption('p01');
    await recipe.locator('[data-ingredient-grams]').fill('200');
    await recipe.locator('button[type=submit]').click();
    const id=await dish.evaluate(()=>state.dishDraft.recipes[0]?.i);
    assert.match(id,/^dr-/);
    await dish.locator('[data-dp=pick][data-mid=d]:not([data-index])').click();
    await picker.locator('[name=query]').fill('Домашня курка');
    await picker.locator('[data-dp-match='+id+']').click();
    await picker.locator('[name=grams]').fill('80');
    await picker.locator('button[type=submit]').click();
    assert.match(await dish.locator('.dp-row').last().textContent(),/110 ккал/);
    await dish.locator('#btnSaveBrowser').click();
    await dish.reload();
    assert.equal((await day()).d[0].id,id);
    assert.match(await dish.locator('.dp-row').last().innerText(),/Домашня курка/);
    await dish.evaluate(()=>{setPresetState('gluten',true);dishPlanner.render();});
    await dish.locator('[data-dp=pick][data-mid=b]:not([data-index])').click();
    assert.equal(await picker.locator('[name=food] option[value=m08]').count(),0);
    await dish.locator('#dpChooseCancel').click();
    await dish.locator('[data-dp=fill]').click();
    await dish.evaluate(()=>{const calc=calcTargets;calcTargets=(...args)=>{const t=calc(...args);return {...t,kcal:t.kcal+300,carb:t.carb+75};};dishPlanner.render();});
    const draftBefore=await day();
    assert(await dish.locator('.dp-suggestions li').count()>0);
    await dish.locator('[data-dp=dismiss]').click();
    assert.deepEqual(await day(),draftBefore);
    assert.equal(await dish.locator('.dp-suggestions li').count(),0);
    await dish.locator('[data-dp=actions][data-mid=d]').click();
    await dish.locator('[data-dp=grams][data-mid=d]').first().fill('85');
    await dish.locator('[data-dp=grams][data-mid=d]').first().blur();
    const adjusted=await day();
    assert(await dish.locator('.dp-suggestions li').count()>0);
    await dish.locator('[data-dp=apply]').first().click();
    assert.notDeepEqual(await day(),adjusted);
    assert.deepEqual((await day()).l,adjusted.l);
    await dish.locator('[data-dp=undo]').click();
    assert.deepEqual(await day(),adjusted);
    await dish.locator('[data-dp=week]').click();
    assert(await dish.evaluate(()=>state.dishDraft.days.every(d=>Object.values(d).some(m=>m.length))));
    assert.deepEqual((await day()).l,adjusted.l);
    await dish.locator('[data-dp=undo]').click();
    assert.deepEqual(await day(),adjusted);

    await dish.locator('#dishPlanner .dp-menu-options summary').click();
    assert(await dish.locator('[data-dp=simple]').isChecked());
    assert(await dish.locator('.dp-cart-impact[data-cart-added="0"]').count()>0);
    const beforeStock=await day();
    await dish.locator('#dpShopping [data-dp-stock=p01]').check();
    await dish.locator('#dpShopping [data-dp-copy]').click();
    assert(!((await dish.evaluate(()=>window.copiedCart)).includes('Куряче філе')));
    assert.deepEqual(await day(),beforeStock);
    await dish.locator('#dpShopping .dp-pantry summary').click();
    const stock=dish.locator('#dpStockForm');
    await stock.locator('[name=query]').fill('Банан');
    await stock.locator('[name=food]').selectOption('r02');
    await stock.locator('button[type=submit]').click();
    assert(await dish.locator('[data-dp-stock-remove=r02]').isVisible());
    await dish.locator('[data-dp=simple]').evaluate(e=>e.click());
    await dish.locator('#btnSaveBrowser').click();
    await dish.reload();
    assert(!await dish.locator('[data-dp=simple]').isChecked());
    assert(await dish.locator('#dpShopping [data-dp-stock=p01]').isChecked());
    assert(await dish.evaluate(()=>state.dishDraft.pantry.includes('r02')));
    assert.deepEqual(await day(),beforeStock);
    await dish.locator('[data-dp=simple]').evaluate(e=>e.click());
    assert(await dish.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await dish.setViewportSize({width:320,height:800});
    assert(await dish.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await dish.locator('#dpModesBox').evaluate(e=>e.open=true);
    await dish.locator('[data-dp-mode=pro]').click();
    assert(await dish.locator('#mealsWrap').isVisible());
    assert.deepEqual(errors,[]);
    const top=await browser.newPage({viewport:{width:390,height:844}});
    top.on('pageerror',e=>errors.push(e));
    await top.goto(url);
    await top.locator('#forMe').click();await fillBasics(top);
    for(let i=0;i<3;i++)await top.locator('#wizardNext').click();
    const readTop=()=>top.evaluate(()=>state.dishDraft.days[state.activeDay]);
    await top.evaluate(()=>{
      const calc=calcTargets;
      calcTargets=(...args)=>({...calc(...args),kcal:3580,prot:146,fat:107,carb:508,fib:38});
      const r=(id,g)=>({id,g,lock:true});
      state.dishDraft.days[state.activeDay]={
        b:[r('m03',300),r('c13',75)],s1:[r('r02',160),r('p01',170)],
        l:[r('p20',120),r('c04',150),r('c01',150)],d:[r('s13',100)],sw:[]};
      dishPlanner.render();
    });
    const unchanged=await readTop();
    assert.match(await top.locator('.dp-macros').first().textContent(),/2620/);
    await top.locator('[data-dp=topup]').click();
    const options=top.locator('#dpTopUpOptions');
    assert(await options.isVisible());
    assert.deepEqual(await readTop(),unchanged);
    const fromPlan=options.locator('[data-dp-topup="0"]');
    const oneNew=options.locator('[data-dp-topup="1"]');
    assert(await fromPlan.isVisible());
    assert(await oneNew.isVisible());
    assert.equal(await fromPlan.locator('.dp-cart-impact').getAttribute('data-cart-added'),'0');
    assert.equal(await oneNew.locator('.dp-cart-impact').getAttribute('data-cart-added'),'1');
    const newTotals=(await oneNew.locator('.dp-macros dd b').allTextContents()).map(x=>Number(x.replace(',','.')));
    assert(newTotals[0]>3050&&newTotals[0]<=3615,'meaningful energy gain without overshooting');
    assert(newTotals[1]<=151&&newTotals[2]<=112&&newTotals[3]<=520,'macro tolerances');
    assert(await oneNew.locator('li > small').count()>=2);
    const totalBefore=(await top.locator('.dp-macros dd b').first().textContent());
    const resultBefore=await top.locator('[data-dp-stock]').count();
    await oneNew.locator('[data-dp=topup-apply]').click();
    const after=await readTop();
    for(const id in unchanged)assert.deepEqual(after[id].slice(0,unchanged[id].length),unchanged[id]);
    assert.equal(await top.locator('[data-dp-stock]').count(),resultBefore+1);
    assert.equal(Number(await top.locator('.dp-macros dd b').first().textContent()),newTotals[0]);
    await top.locator('[data-dp=undo]').click();
    assert.deepEqual(await readTop(),unchanged);
    assert.equal(await top.locator('.dp-macros dd b').first().textContent(),totalBefore);
    await top.evaluate(()=>{
      state.dishDraft.days[state.activeDay]={b:[{id:'f02',g:330,lock:true}],l:[],d:[]};
      dishPlanner.render();
    });
    const highFat=await readTop();
    await top.locator('[data-dp=topup]').click();
    for(const card of await top.locator('[data-dp-topup]').all()){
      const fats=Number(await card.locator('.dp-macros dd b').nth(2).innerText());
      assert(fats<=331.3,'do not materially increase a macro already above target');
    }
    assert.deepEqual(await readTop(),highFat);
    assert(await top.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Top-up: frozen screenshot scenario, two previews, limits, cart delta, atomic apply and undo passed');
    console.log('Dish modes, recipe math, fixed dish, generated menu, custom recipe, persistence and exclusions passed');
    const src=await browser.newPage({viewport:{width:390,height:844}});
    src.on('pageerror',e=>errors.push(e));
    await src.addInitScript(()=>{
      window.confirm=()=>true;
      window.print=()=>{window.printRequested=true;};
      window.alert=x=>{window.lastError=x;};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{window.clip=x;}}});
    });
    await src.goto(url);await src.locator('#forMe').click();await fillBasics(src);
    for(let i=0;i<3;i++)await src.locator('#wizardNext').click();
    await src.evaluate(()=>{
      state.settings.meals=5;state.settings.sweetPct=0;
      state.dishDraft.days=Array.from({length:7},()=>({b:[{id:'f13',g:30,lock:true}]}));
      state.dishDraft.days[state.activeDay].s2=[{id:'c13',g:35,lock:true}];
      dishPlanner.render();
    });
    await src.locator('[data-dp=pick][data-mid=b]:not([data-index])').click();
    for(const [q,expected] of [['сир','f13'],['яйце','p18'],['курка','p01'],['рис варений','rice'],['кава з молоком','dp-coffee-milk'],['ковбаса','dpsausage']]){
      await src.locator('#dpChoose [name=query]').fill(q);
      assert.equal(await src.locator('#dpSearchList [data-dp-match]').first().getAttribute('data-dp-match'),expected,q);
    }
    await src.locator('#dpChoose [name=query]').fill('сир');
    await src.locator('[data-dp-match=f13]').click();
    assert.equal(await src.locator('#dpChoose [name=grams]').inputValue(),'30');
    await src.locator('#dpChooseCancel').click();
    assert.equal(await src.locator('[data-dp=topup], .dp-suggestions li').count(),0,'do not fill a largely empty day with snacks');
    const sumBefore=await src.locator('.dp-macros b').first().textContent();
    await src.locator('#sMeals [data-v="3"]').evaluate(e=>e.click());
    assert.equal(await src.locator('.dp-macros b').first().textContent(),sumBefore,'moving snacks preserves energy');
    assert.equal(await src.evaluate(()=>state.dishDraft.days[state.activeDay].s2.length),0);
    await src.locator('[data-dp=done][data-mid=b]').click();
    const sourceBefore=await src.evaluate(()=>dishPlanner.diary()[state.activeDay]);
    assert(sourceBefore.actual.k>0&&sourceBefore.actual.k<=sourceBefore.plan.k);
    await src.locator('[data-dp-print]').click();
    assert(await src.evaluate(()=>window.printRequested));
    assert.match(await src.locator('#printView').textContent(),/Сир твердий/);
    await src.locator('.dp-export summary').click();
    assert.equal(await src.locator('.dp-export .dp-status').getAttribute('data-level'),'red');
    assert(await src.locator('[data-dp-share]').isDisabled(),'an incomplete menu cannot be sent to a client');
    await src.locator('[data-dp=week]').click();
    assert.equal(await src.evaluate(()=>dishPlanner.diary()[state.activeDay].actual.k),sourceBefore.actual.k,'filling the week keeps the diary');
    assert.notEqual(await src.locator('.dp-export .dp-status').getAttribute('data-level'),'red');
    const sharedSum=await src.locator('.dp-macros b').first().textContent();
    await src.locator('.dp-export').evaluate(e=>e.open=true);
    await src.locator('[data-dp-share]').click();
    await src.waitForFunction(()=>window.clip);
    const issued=await src.evaluate(()=>window.clip);
    assert.match(issued,/#p=[cr]/);
    const recipient=await browser.newPage({viewport:{width:390,height:844}});
    recipient.on('pageerror',e=>errors.push(e));
    await recipient.goto(issued);
    assert(await recipient.locator('#dishPlanner').isVisible());
    assert(await recipient.locator('#mealsWrap').isHidden());
    assert.match(await recipient.locator('.dp-row').first().innerText(),/Сир твердий/);
    assert.equal(await recipient.locator('.dp-macros b').first().textContent(),sharedSum);
    assert.equal(await recipient.locator('[data-dp=pick]').count(),0,'issued portions must not be edited');
    assert.equal(await recipient.evaluate(()=>dishPlanner.diary()[state.activeDay].actual.k),0,'private diary is not shared');
    await recipient.locator('[data-dp=done][data-mid=b]').click();
    assert.equal(await recipient.evaluate(()=>dishPlanner.diary()[state.activeDay].actual.k),sourceBefore.actual.k);
    for(const mid of ['l','d'])await recipient.locator('[data-dp=done][data-mid='+mid+']').click();
    await recipient.locator('[data-dp=extra]').click();
    await recipient.locator('#dpChoose [name=query]').fill('банан');
    await recipient.locator('[data-dp-match=r02]').click();
    await recipient.locator('#dpChoose [type=submit]').click();
    assert(await recipient.evaluate(()=>dishPlanner.diary()[state.activeDay].actual.k>dishPlanner.diary()[state.activeDay].plan.k));
    assert(await recipient.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);

    const b68=await browser.newPage({viewport:{width:320,height:800}});
    b68.on('pageerror',e=>errors.push(e));
    await b68.goto(url);await b68.locator('#forMe').click();await fillBasics(b68);await manualTreat(b68);
    for(let i=0;i<3;i++)await b68.locator('#wizardNext').click();
    await b68.evaluate(()=>{
      state.dishDraft.days=Array.from({length:7},()=>({}));
      state.dishDraft.days[state.activeDay]={b:[{id:'f13',g:30,lock:true}]};dishPlanner.render();
    });
    const day68=()=>b68.evaluate(()=>state.dishDraft.days[state.activeDay]);
    const old68=await day68();
    const bCard=b68.locator('[data-dp-card=b]');
    assert(await bCard.locator('[data-dp=lock]').isHidden());
    await bCard.locator('[data-dp=actions]').click();assert(await bCard.locator('[data-dp=lock]').isVisible());
    await bCard.locator('[data-dp=actions]').click();assert(await bCard.locator('[data-dp=lock]').isHidden());
    await bCard.locator('[data-dp=complete]').click();
    assert.deepEqual(await day68(),old68);
    assert.match(await bCard.locator('.dp-completion').innerText(),/Яйця курячі/);
    await bCard.locator('[data-dp=complete-apply]').click();
    const partial68=await day68();
    assert.deepEqual(partial68.b[0],old68.b[0]);
    assert.equal(partial68.b.filter(r=>r.id==='f13').length,1);
    assert(partial68.b.length>=3&&!partial68.l,'only the selected meal is changed');
    await b68.locator('[data-dp=undo]').click();
    await b68.locator('[data-dp=fill]').click();
    const filled68=await day68();
    assert.deepEqual(filled68.b[0],old68.b[0]);
    assert(filled68.b.length>=3&&filled68.l.length&&filled68.d.length);
    assert.equal(await b68.locator('[data-dp-card=sw] .dp-row').count(),0);
    assert.equal(await b68.locator('.dp-day-intro [data-dp=fill]').count(),0,'optional dessert must not trigger fill');
    assert.match(await b68.locator('#dishPlanner [role=status]').innerText(),/Меню доповнено/);
    const nextDi=await b68.evaluate(()=> (state.activeDay+1)%7);
    await b68.locator('#dayTabs [data-d]').nth(nextDi).click();
    assert.equal(await b68.locator('#dishPlanner [role=status]').innerText(),'');
    await b68.locator('[data-dp-card=b] [data-dp=pick]').click();
    await b68.locator('#dpChoose [name=query]').fill('яєчня');
    await b68.locator('[data-dp-match=dp-eggs-whole]').click();
    assert.equal(await b68.locator('#dpChoose [name=measure]').inputValue(),'unit');
    assert.equal(await b68.locator('#dpChoose [name=grams]').inputValue(),'2');
    await b68.locator('#dpChoose [name=measure]').selectOption('mass');
    assert.equal(await b68.locator('#dpChoose [name=grams]').inputValue(),'110');
    await b68.locator('#dpChoose [name=measure]').selectOption('unit');
    await b68.locator('#dpChoose [type=submit]').click();
    assert.deepEqual((await day68()).b,[{id:'dp-eggs-whole',g:110,lock:false}]);
    await bCard.locator('.dp-food-info summary').click();
    assert.match(await bCard.locator('.dp-recipe').innerText(),/2 шт\./);
    assert.match(await bCard.locator('.dp-recipe').innerText(),/Олія соняшникова · 5 г/);
    assert.match(await b68.locator('[data-dp-stock=p18]').locator('..').locator('..').innerText(),/шт\./);
    for(const [query,id,unitG] of [['хліб цільнозерновий','c13',35],['кава з молоком','dp-coffee-milk',220]]){
      await bCard.locator('[data-dp=pick]:not([data-index])').click();
      await b68.locator('#dpChoose [name=query]').fill(query);
      await b68.locator('[data-dp-match='+id+']').click();
      await b68.locator('#dpChoose [name=grams]').fill('1');
      await b68.locator('#dpChoose [type=submit]').click();
      assert.equal((await day68()).b.at(-1).g,unitG);
    }
    assert(await b68.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'cards fit narrow phone layout');
    assert.deepEqual(errors,[]);
    console.log('v68: completes a cheese-only meal, preserves grams, hides editing, optional dessert, day-specific messages, eggs/bread/cup conversions and 320px layout passed');
    // Each meal keeps its own visual identity even on a narrow screen and in dark mode.
    for(const theme of ['dark','light']){
      const colours=await b68.evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        return ['b','l','d','s1'].map(id=>{
          const heading=document.querySelector('[data-dp-card='+id+'] .dp-meal-title');
          return getComputedStyle(heading).backgroundColor;
        });
      },theme);
      assert.equal(new Set(colours).size,4,theme+': four distinguishable meal headings');
      const tiles=await bCard.locator('.dp-meal-items .dp-row').evaluateAll(rows=>rows.slice(0,2).map(row=>({
        bg:getComputedStyle(row).backgroundColor,
        border:getComputedStyle(row).borderTopWidth,
        height:row.querySelector('summary').getBoundingClientRect().height,
        portion:row.querySelector('summary small').getBoundingClientRect().height
      })));
      assert.equal(tiles.length,2);
      assert.notEqual(tiles[0].bg,tiles[1].bg,theme+': adjacent foods have distinct surfaces');
      assert(tiles.every(x=>x.border==='1px'&&x.height>=44&&x.portion>=18),theme+': distinct touch targets and portions');
      assert.equal(await bCard.locator('h4').textContent(),'Сніданок');
      assert.match(await bCard.locator('.dp-meal-kcal').textContent(),/ккал/);
      assert(await b68.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+': 320px fit');
    }
    await b68.evaluate(()=>{
      state.dishDraft.days[state.activeDay]={
        b:[{id:'dp-eggs-whole',g:165},{id:'d02',g:230}],
        l:[{id:'m28',g:340},{id:'p01',g:180},{id:'c02',g:75}]
      };
      dishPlanner.render();
    });
    const lunch=b68.locator('[data-dp-card=l]');
    assert.deepEqual(await lunch.locator('.dp-portion b').allTextContents(),['340 г','180 г','75 г']);
    assert.deepEqual(await lunch.locator('.dp-portion-basis').allTextContents(),['готова страва','сира вага','суха вага']);
    assert.deepEqual(await bCard.locator('.dp-portion b').allTextContents(),['3 шт.','230 г']);
    assert.equal(await bCard.locator('.dp-portion-basis').count(),0);
    for(const [width,root] of [[320,''],[390,''],[320,'20px']]){
      await b68.setViewportSize({width,height:800});
      const layout=await b68.evaluate(root=>{
        document.documentElement.style.fontSize=root;
        const portion=[...document.querySelectorAll('[data-dp-card=l] .dp-portion')];
        const bounds=portion.map(e=>{
          const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.right)];
        });
        return {scroll:document.documentElement.scrollWidth,bounds};
      },root);
      assert.equal(layout.scroll,width,'narrow or enlarged text fits without sideways scrolling');
      assert(layout.bounds.every(b=>b[0]===layout.bounds[0][0]&&b[1]===layout.bounds[0][1]),'portion column aligns with long labels');
    }
    await b68.evaluate(()=>{document.documentElement.style.fontSize='';document.documentElement.dataset.theme='dark';});
    await b68.setViewportSize({width:390,height:800});
    if(process.env.NUTRI_VISUAL_PATH)await b68.locator('.dp-meals').screenshot({path:process.env.NUTRI_VISUAL_PATH});
    await lunch.locator('.dp-food-info summary').first().focus();
    await b68.keyboard.press('Enter');
    assert(await lunch.locator('.dp-food-info').first().evaluate(e=>e.open),'food details still open with keyboard');
    assert.deepEqual(errors,[]);
    console.log('v72: aligned portions, purchased units and three bases, larger text, keyboard and mobile layout passed');
    const weekly=await browser.newPage({viewport:{width:320,height:820}});
    weekly.on('pageerror',e=>errors.push(e));
    await weekly.addInitScript(()=>{
      window.print=()=>{};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.buyText=text;}}});
    });
    await weekly.goto(url);
    await weekly.locator('#forMe').click();await fillBasics(weekly);await manualTreat(weekly);
    for(let i=0;i<3;i++)await weekly.locator('#wizardNext').click();
    const weeks={};
    for(const mode of ['rot2','rot3','vary','batch']){
      await weekly.evaluate(mode=>{
        state.dishDraft.days=Array.from({length:7},()=>({}));
        state.settings.weekMode=mode==='batch'?'batch':'rot3';
        state.dishDraft.simpleShopping=true;
        dishPlanner.render();
      },mode);
      await weekly.locator('.dp-menu-options').evaluate(e=>e.open=true);
      await weekly.locator('select[data-dp=week-mode]').selectOption(mode);
      await weekly.locator('[data-dp=week]').click();
      weeks[mode]=await weekly.evaluate(()=>{
        const days=state.dishDraft.days;
        const key=(d,m)=>d[m]?.map(r=>r.id).sort().join('+');
        return {menus:days.map(d=>[key(d,'b'),key(d,'s1'),key(d,'s2'),...[key(d,'l'),key(d,'d')].sort()].join('|')),
          breakfast:days.map(d=>key(d,'b')), days, targets:calcTargets().kcal*(1-(state.settings.sweetPct||0)/100), totals:dishPlanner.diary().map(d=>d.plan.k)};
      });
      const w=weeks[mode], unique=new Set(w.menus).size;
      console.log('v69',mode,unique,w.totals.map(Math.round));
      assert(w.days.every(d=>d.b?.length&&d.l?.length&&d.d?.length),mode+': all main meals present');
      assert(w.totals.every(k=>Math.abs(k/w.targets-1)<0.085),mode+': daily calories near target');
      if(mode!=='batch')assert.equal(unique,{rot2:2,rot3:3,vary:7}[mode],mode+': distinct menus, no relabelled lunch/dinner swaps');
      assert(!w.breakfast.some((x,i)=>i>1&&x===w.breakfast[i-1]&&x===w.breakfast[i-2]),mode+': avoid three consecutive equal breakfasts');
    }
    assert(weeks.batch.days.slice(1).filter((d,i)=>JSON.stringify(d.l)===JSON.stringify(weeks.batch.days[i].d)).length>=4,'batch reuses previous dinners for lunches');
    await weekly.evaluate(()=>{
      state.settings.weekMode='vary';
      state.dishDraft.simpleShopping=false;
      state.dishDraft.days=Array.from({length:7},(_,i)=>i===0?{b:[{id:'f13',g:30,lock:true}]}:{});
      dishPlanner.render();
    });
    const beforeWeek=await weekly.evaluate(()=>state.dishDraft.days);
    await weekly.locator('[data-dp=week]').click();
    const preserved=await weekly.evaluate(()=>state.dishDraft.days[0].b[0]);
    assert.deepEqual(preserved,beforeWeek[0].b[0],'weekly rotation preserves a manually entered ingredient');
    await weekly.locator('[data-dp=undo]').click();
    assert.deepEqual(await weekly.evaluate(()=>state.dishDraft.days),beforeWeek,'undo restores the whole week');
    await weekly.evaluate(()=>{
      state.dishDraft.days=Array.from({length:7},(_,i)=>i===0?{b:[{id:'p18',g:1359,lock:true}]}:{});
      state.settings.weekMode='vary';
      dishPlanner.render();
    });
    const buyEggs=weekly.locator('[data-dp-stock=p18]').locator('../..');
    assert.match(await buyEggs.innerText(),/25 шт\./);
    assert.doesNotMatch(await buyEggs.innerText(),/1359|24[,.]/);
    await weekly.locator('[data-dp-copy]').click();
    assert.match(await weekly.evaluate(()=>window.buyText),/Яйця курячі — 25 шт\./);
    await weekly.locator('[data-dp-print]').click();
    assert.match(await weekly.locator('#printView li').filter({hasText:'Яйця курячі'}).innerText(),/25 шт\./);
    assert.equal(await weekly.evaluate(()=>state.dishDraft.days[0].b[0].g),1359,'purchases must not round the actual plan');
    assert(await weekly.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'week settings fit a 320px viewport');
    assert.deepEqual(errors,[]);
    console.log('v69: real week modes, batch reuse and whole-unit shopping in app, copy and print passed');
    console.log('Unified dish plan, snack move, aliases/default portions, print, client link and isolated food diary passed');
    const v73=await browser.newPage({viewport:{width:390,height:844}});
    v73.on('pageerror',e=>errors.push(e));
    await v73.addInitScript(()=>{window.confirm=()=>true;});
    await v73.goto(url);await v73.locator('#forMe').click();await fillBasics(v73);await manualTreat(v73);
    for(let i=0;i<3;i++)await v73.locator('#wizardNext').click();
    await v73.locator('[data-dp=week]').click();
    assert.equal(await v73.locator('.dp-retarget').count(),0,'no recalculation offer while targets are unchanged');
    assert.equal(await v73.locator('.dp-day-intro .dp-status').getAttribute('data-level'),'green');
    await v73.locator('[data-dp=done][data-mid=b]').click();
    const loss73=await v73.evaluate(()=>({t:calcTargets().kcal,di:state.activeDay,days:JSON.parse(JSON.stringify(state.dishDraft.days)),eaten:JSON.parse(JSON.stringify(state.dishDraft.eaten))}));
    await v73.locator('#fGoal .goal[data-v=gain]').evaluate(e=>e.click());
    assert(await v73.locator('.dp-retarget').isVisible(),'goal change offers to recalculate the menu');
    assert.deepEqual(await v73.evaluate(()=>state.dishDraft.days),loss73.days,'nothing changes before the choice');
    await v73.locator('[data-dp=retarget]').click();
    const gain73=await v73.evaluate(()=>({t:calcTargets().kcal*(1-(state.settings.sweetPct||0)/100),plan:dishPlanner.diary().map(d=>d.plan.k),days:state.dishDraft.days,eaten:state.dishDraft.eaten}));
    assert(gain73.t>loss73.t*1.2);
    assert(gain73.plan.every(k=>k>=0.88*gain73.t&&k<=1.06*gain73.t),'recalculated days follow the new target: '+gain73.plan.map(Math.round));
    assert.deepEqual(gain73.days[loss73.di].b,loss73.days[loss73.di].b,'an eaten meal keeps its servings');
    assert.deepEqual(gain73.eaten,loss73.eaten,'the diary is kept');
    assert.equal(await v73.locator('.dp-retarget').count(),0);
    await v73.locator('[data-dp=undo]').click();
    assert.deepEqual(await v73.evaluate(()=>state.dishDraft.days),loss73.days,'undo restores the previous servings');
    assert(await v73.locator('.dp-retarget').isVisible(),'undo brings the offer back');
    await v73.locator('[data-dp=retarget-keep]').click();
    assert.equal(await v73.locator('.dp-retarget').count(),0);
    assert.deepEqual(await v73.evaluate(()=>state.dishDraft.days),loss73.days,'keeping the menu changes nothing');
    await v73.evaluate(()=>{state.dishDraft.days[(state.activeDay+1)%7].b=[];dishPlanner.render();});
    await v73.locator('.dp-export summary').click();
    assert.equal(await v73.locator('.dp-export .dp-status').getAttribute('data-level'),'red','an empty meal marks the week incomplete');
    assert(await v73.locator('[data-dp-share]').isDisabled(),'client link is blocked for an incomplete week');
    const dessert73=await v73.evaluate(()=>{
      const totals=[0,10,20].map(p=>{state.settings.sweetPct=p;state.dishDraft.days=Array.from({length:7},()=>({}));dishPlanner.render();
        document.querySelector('[data-dp=week]').click();
        return {p,full:calcTargets().kcal,plan:dishPlanner.diary().map(d=>d.plan.k),sw:state.dishDraft.days.every(d=>!(d.sw||[]).length),hint:document.querySelector('#dishPlanner').textContent.includes('залишено на смаколик')};});
      return totals;
    });
    for(const d of dessert73){
      assert(d.sw,'the treat slot stays empty after filling');
      assert.equal(d.hint,d.p>0,'the kept treat energy is shown');
      assert(d.plan.every(k=>Math.abs(k/(d.full*(1-d.p/100))-1)<0.085),d.p+'% treat: main meals leave the treat share free: '+d.plan.map(Math.round));
    }
    assert(Math.max(...dessert73[2].plan)<Math.min(...dessert73[0].plan),'a larger treat share lowers the main meals');
    const auto73=await v73.evaluate(()=>{
      Object.assign(state.dishDraft,{autoTreat:true});state.settings.sweetPct=10;
      state.dishDraft.days=Array.from({length:7},()=>({}));dishPlanner.render();
      document.querySelector('[data-dp=week]').click();
      return {full:calcTargets().kcal,plan:dishPlanner.diary().map(d=>d.plan.k),sw:state.dishDraft.days.map(d=>(d.sw||[]).length),
        level:document.querySelector('.dp-day-intro .dp-status').dataset.level};
    });
    assert(auto73.sw.filter(Boolean).length>=5,'automatic treats fill most days: '+auto73.sw);
    assert(auto73.plan.every(k=>k<=auto73.full+1e-5&&k>=0.9*auto73.full),'with automatic treats days cover the full target: '+auto73.plan.map(Math.round));
    assert.notEqual(auto73.level,'red');
    assert(await v73.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('v73: target change recalculation offer, kept diary, undo, menu status, client-link block and treat reserve passed');

    const v75=await browser.newPage({viewport:{width:320,height:820}});
    v75.on('pageerror',e=>errors.push(e));
    await v75.goto(url);await v75.locator('#forMe').click();await fillBasics(v75);
    for(let i=0;i<3;i++)await v75.locator('#wizardNext').click();
    const readDish75=()=>v75.evaluate(()=>JSON.stringify(state.dishDraft.days));
    const original75=await readDish75();
    const lunch75=v75.locator('[data-dp-card=l]');
    const dinner75=v75.locator('[data-dp-card=d]');
    await v75.locator('.dp-home summary').click();
    await v75.locator('[data-dp=home-stock][data-food=p01]').click();
    assert.equal(await v75.locator('[data-dp=home-stock][data-food=p01]').getAttribute('aria-pressed'),'true');
    assert.equal(await readDish75(),original75,'pantry toggles must not change existing meals');
    await dinner75.locator('[data-dp=swap]').click();
    assert.equal(await dinner75.locator('[data-dp=swap-apply]').count(),0);
    await dinner75.locator('[data-dp=swap-home]').check();
    assert.match(await dinner75.locator('[data-swap-panel]').innerText(),/немає збалансованої заміни/);
    await dinner75.locator('[data-dp=swap-home]').uncheck();
    assert(await dinner75.locator('[data-dp=swap-preview]').count()>0,'default dinner has a compatible swap');
    await dinner75.locator('[data-dp=swap-preview]').first().click();
    assert.match(await dinner75.locator('.dp-swap-preview').innerText(),/За день після заміни:/);
    assert.equal(await readDish75(),original75,'preview never changes the draft');
    const currentDay75=await v75.evaluate(()=>state.activeDay);
    await dinner75.locator('[data-dp=swap-apply]').click();
    const updated75=JSON.parse(await readDish75()), previous75=JSON.parse(original75);
    assert.notDeepEqual(updated75[currentDay75].d,previous75[currentDay75].d);
    assert.deepEqual(updated75.map((d,i)=>i===currentDay75?{...d,d:previous75[i].d}:d),previous75,'only the chosen dinner changes');
    await v75.locator('[data-dp=undo]').click();
    assert.equal(await readDish75(),original75);
    await lunch75.locator('[data-dp=done]').click();
    assert.equal(await lunch75.locator('[data-dp=swap]').count(),0);
    await v75.evaluate(()=>{
      const d=state.dishDraft.days[state.activeDay];d.d=d.d.map(r=>({...r,lock:true}));dishPlanner.render();
    });
    assert.equal(await dinner75.locator('[data-dp=swap]').count(),0);
    assert(await v75.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('v75: mobile pantry, strict empty state, preview, scoped swap, undo, eaten and locked meals passed');

    const v76=await browser.newPage({viewport:{width:390,height:844}});
    v76.on('pageerror',e=>errors.push(e));
    await v76.goto(url);await v76.locator('#forMe').click();await fillBasics(v76);await manualTreat(v76);
    for(let i=0;i<3;i++)await v76.locator('#wizardNext').click();
    const layout76=await v76.evaluate(()=>{
      const y=sel=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();return e.offsetParent===null&&getComputedStyle(e).position!=='fixed'?'hidden':[Math.round(r.top+scrollY),Math.round(r.height)];};
      const kids=[...document.querySelectorAll('main > *')].filter(e=>e.offsetParent!==null).map(e=>(e.id||e.className||e.tagName)+':'+Math.round(e.getBoundingClientRect().top+scrollY)+'/'+Math.round(e.getBoundingClientRect().height));
      return Object.fromEntries([['main',kids.join(' ')],...['header.app','#appLead','#clientNav','#step3','#step3 .step-tag','#step3 h2','#dailyBrief','#step3 .nv-tools','#dayTabs','#daySummary','#dishPlanner','.dp-day-intro','.dp-day-intro h3','.dp-energy','.dp-day-intro .dp-status','.dp-head-macros','.dp-full-totals','[data-dp-card=b]','[data-dp-card=b] .dp-meal-items','#dishPlanner [data-dp=done]'].map(k=>[k,y(k)])]);
    });
    console.log('v76 layout 390x844',JSON.stringify(layout76));
    const doneBox=await v76.locator('#dishPlanner [data-dp=done]').first().boundingBox();
    assert(doneBox&&doneBox.y+doneBox.height<=844,'the first “Eaten” button is on the first phone screen: '+JSON.stringify(doneBox));
    const full76=await v76.evaluate(()=>Math.round(calcTargets().kcal).toLocaleString('uk'));
    assert.match(await v76.locator('.dp-energy strong').innerText(),new RegExp('/ '+full76.replace(/\s/g,'\\s')+' ккал'),'the headline compares with the full daily target');
    assert.match(await v76.locator('.dp-energy').innerText(),/залишено на смаколик/);
    for(const mode of ['rot2','rot3','vary']){
      await v76.locator('.dp-menu-options').evaluate(e=>e.open=true);
      await v76.locator('select[data-dp=week-mode]').selectOption(mode);
      await v76.locator('[data-dp=week]').click();
      const week76=await v76.evaluate(()=>{
        const days=state.dishDraft.days, ids=d=>['b','s1','s2','l','d'].map(m=>(d[m]||[]).map(r=>r.id).sort().join('+')).join('|');
        return {unique:new Set(days.map(ids)).size,
          meals:days.flatMap(d=>['l','d'].map(m=>(d[m]||[]).map(r=>({id:r.id,g:r.g}))))};
      });
      assert.equal(week76.unique,{rot2:2,rot3:3,vary:7}[mode],mode+': the prefilled day counts in the rotation');
      for(const meal of week76.meals){
        const ids=meal.map(r=>r.id);
        assert(!(ids.some(id=>['m03','m04','m05','m06','m14','m22','m32'].includes(id))&&ids.some(id=>['c11','c13','c34','c31'].includes(id))),'no potato or bread next to dumplings or pancakes: '+ids);
        assert(meal.reduce((a,r)=>a+r.g,0)<=650,'a main meal stays within 650 g: '+JSON.stringify(meal));
      }
      await v76.evaluate(()=>{state.dishDraft.days=state.dishDraft.days.map((d,i)=>i===state.activeDay?d:{});dishPlanner.render();});
    }
    await v76.locator('[data-dp=week]').click();
    const buy76=await v76.locator('#dpShopping li b').allInnerTexts();
    assert(buy76.length>5&&buy76.every(x=>!/\d[.,]\d+\s*(г|мл|скиб)/.test(x)),'shopping quantities are rounded: '+buy76.join(' | '));
    for(const mid of ['l','d']){
      await v76.locator('[data-dp=swap][data-mid='+mid+']').click();
      const levels=await v76.locator('[data-swap-panel='+mid+'] .dp-swap-option').evaluateAll(xs=>xs.map(x=>x.dataset.level));
      assert(levels.length>0);
      assert(levels.every((l,i)=>l==='green'||levels.slice(i).every(x=>x!=='green')),'balanced swaps come first: '+levels);
      await v76.locator('[data-dp=swap-close][data-mid='+mid+']').click();
    }
    const plan76=await v76.evaluate(()=>dishPlanner.diary().map(d=>d.plan.k));
    await v76.evaluate(()=>{state.settings.sweetPct=20;renderAll();});
    assert(await v76.locator('.dp-retarget').isVisible(),'a new treat share offers to recalculate');
    assert.deepEqual(await v76.evaluate(()=>dishPlanner.diary().map(d=>d.plan.k)),plan76,'nothing changes before the choice');
    await v76.locator('[data-dp=retarget]').click();
    const after76=await v76.evaluate(()=>({main:calcTargets().kcal*0.8,plan:dishPlanner.diary().map(d=>d.plan.k)}));
    assert(after76.plan.every(k=>Math.abs(k/after76.main-1)<0.085),'main meals follow the 20% treat share: '+after76.plan.map(Math.round));
    assert.equal(await v76.locator('.dp-retarget').count(),0);
    assert(await v76.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('v76: full-target headline, treat share recalculation, rotation with today, compatible meals, rounded shopping and balanced swaps first passed');

    const v78=await browser.newPage({viewport:{width:390,height:844}});
    v78.on('pageerror',e=>errors.push(e));
    await v78.goto(url);await v78.locator('#forMe').click();await fillBasics(v78);
    for(let i=0;i<3;i++)await v78.locator('#wizardNext').click();
    await v78.locator('[data-dp=swap][data-mid=d]').click();
    const sheet78=v78.locator('[data-swap-panel=d]');
    assert.equal(await sheet78.getAttribute('role'),'dialog');
    const box78=await sheet78.boundingBox();
    assert(box78&&box78.y>=0&&box78.y+box78.height<=844+1,'the swap window fits the phone screen: '+JSON.stringify(box78));
    await v78.keyboard.press('Escape');
    assert.equal(await v78.locator('[data-swap-panel]').count(),0,'Escape closes the swap window');
    await v78.locator('[data-dp=swap][data-mid=d]').click();
    await v78.locator('.dp-sheet-close').click();
    assert.equal(await v78.locator('[data-swap-panel]').count(),0,'the close button closes the swap window');
    const scenarios78={
      'lactose, gluten and egg':"state.settings.activePresets=['lactose','gluten','egg'];",
      'vegan gain':"state.profile.diet='vegan';state.profile.goal='gain';",
      'very high target':"state.profile.sex='m';state.profile.weight=105;state.profile.height=192;state.profile.age=28;state.profile.goal='gain';state.profile.training=0.3;state.profile.lifestyle=0.2;"
    };
    for(const [label,setup] of Object.entries(scenarios78)){
      const page=await browser.newPage({viewport:{width:390,height:844}});
      page.on('pageerror',e=>errors.push(e));
      await page.goto(url);await page.locator('#forMe').click();await fillBasics(page);await manualTreat(page);
      await page.evaluate(code=>{(0,eval)(code);syncExcludedSettings();clearExclusionCache();},setup);
      for(let i=0;i<3;i++)await page.locator('#wizardNext').click();
      await page.locator('[data-dp=week]').click();
      const r=await page.evaluate(()=>{
        const t=calcTargets(), share=getPlan().find(m=>m.id==='sw')?.share||0;
        return {main:t.kcal*(1-share),prot:t.prot,plan:dishPlanner.diary().map(d=>d.plan),
          empty:state.dishDraft.days.some(d=>getPlan().some(m=>m.id!=='sw'&&!(d[m.id]||[]).length))};
      });
      assert(!r.empty,label+': every main meal is filled');
      assert(r.plan.every(d=>Math.abs(d.k/r.main-1)<0.085),label+': energy near target: '+r.plan.map(d=>Math.round(d.k)));
      assert(r.plan.every(d=>d.p>=0.8*r.prot),label+': protein close to target: '+r.plan.map(d=>Math.round(d.p)));
      await page.close();
    }
    assert.deepEqual(errors,[]);
    console.log('v78: swap window (fits the screen, Escape and close), filled meals with lactose/gluten/egg limits, vegan gain protein and a very high target passed');

    const v79=await browser.newPage({viewport:{width:390,height:844}});
    v79.on('pageerror',e=>errors.push(e));
    await v79.goto(url);await v79.locator('#forMe').click();await fillBasics(v79);
    for(let i=0;i<3;i++)await v79.locator('#wizardNext').click();
    const shown79=async mid=>{
      await v79.locator('[data-dp=pick][data-mid='+mid+']:not([data-index])').click();
      const ids=await v79.locator('#dpSearchList [data-dp-match]').evaluateAll(xs=>xs.map(x=>x.dataset.dpMatch));
      const cats=await v79.evaluate(ids=>ids.map(id=>{const p=PRODUCTS.find(q=>q.i===id);return !p||p.recipe?'dish':p.c;}),ids);
      await v79.locator('#dpChooseCancel').click();
      return {ids,cats};
    };
    const treat79=await shown79('sw');
    assert(treat79.ids.length>=5&&!treat79.ids.some(id=>['p18','c13','p01','c11'].includes(id)),'treat choices are not eggs, bread, chicken or potatoes: '+treat79.ids);
    assert(treat79.cats.every(c=>['sweet','fruit','dairy','dish'].includes(c)),'treat choices are sweets, fruit or desserts: '+treat79.cats);
    const lunch79=await shown79('l');
    assert(!lunch79.cats.includes('sweet'),'lunch choices start with dishes and staples: '+lunch79.ids);
    const breakfast79=await shown79('b');
    assert(breakfast79.ids.length>=5&&!breakfast79.ids.some(id=>['p01','c11','s01'].includes(id)),'breakfast choices fit breakfast: '+breakfast79.ids);
    assert.deepEqual(errors,[]);
    console.log('v79: meal-aware choices for treats, breakfast and lunch passed');

    // Preferences, locked servings, diary and drinks must survive a week refresh.
    const v80=v79;
    await v80.evaluate(()=>{
      window.confirm=()=>true;
      const d=state.dishDraft.days[state.activeDay];
      d.l.push({id:'dpcoffee',g:200,lock:false});
      d.sw=[{id:'s01',g:15,lock:false}];
      dishPlanner.render();
    });
    const control80=(dp,mid)=>v80.locator('[data-dp='+dp+'][data-mid='+mid+']').first();
    await control80('actions','b').click();
    await control80('favorites','b').click();
    await control80('done','b').click();
    await control80('actions','l').click();
    await control80('avoid','l').click();
    await control80('actions','d').click();
    await control80('lock','d').check();
    const draft80=()=>v80.evaluate(()=>state.dishDraft);
    const i80=await v80.evaluate(()=>state.activeDay), before80=await draft80(), today80=before80.days[i80];
    assert(before80.favorites.includes(today80.b[0].id));
    assert(before80.avoid.includes(today80.l[0].id));
    assert(today80.d[0].lock&&before80.eaten[i80+':b']);
    await v80.locator('#toggleTargets').click();
    if(!await v80.locator('#quick').isVisible())await v80.locator('#personalSettings summary').click();
    await v80.locator('#quick').check();
    await v80.locator('#budget').check();
    assert.deepEqual((await draft80()).days,before80.days,'preferences wait for explicit refresh');
    await v80.locator('#refreshDishes').click();
    const updated80=await draft80(), kept80=updated80.days[i80];
    assert.deepEqual(updated80.eaten,before80.eaten);
    assert.deepEqual(kept80.b,today80.b);
    assert.deepEqual(kept80.sw,today80.sw);
    assert.deepEqual(kept80.d[0],today80.d[0]);
    assert(kept80.l.some(r=>r.id==='dpcoffee'&&r.g===200)&&kept80.l.length>1,'coffee stays alongside lunch');
    for(const d of updated80.days){
      assert(d.b?.length&&d.l?.length&&d.d?.length,'week is filled');
      assert(!d.l.some(r=>r.id===today80.l[0].id)&&!d.d.some(r=>r.id===today80.l[0].id),'hidden dish stays out of generated meals');
      assert(!(d.s1||[]).some(r=>r.id==='c11'),'no potatoes in snacks');
      assert(![...d.l,...d.d].some(r=>r.id==='dp-cottage-berry'),'sweet cottage cheese is not a main course');
    }
    await v80.locator('[data-dp=undo]').click();
    assert.deepEqual((await draft80()).days,before80.days);
    await v80.locator('.dp-menu-options').evaluate(e=>e.open=true);
    await v80.locator('[data-dp=restore]').first().click();
    assert.deepEqual((await draft80()).avoid,[]);
    assert.deepEqual(errors,[]);
    console.log('v80: preferences, explicit refresh, exclusions, drinks, diary, fixed portions and undo passed');

    const v81=await browser.newPage({viewport:{width:320,height:844}});
    await v81.addInitScript(()=>{window.confirm=()=>true;});
    v81.on('pageerror',e=>errors.push(e));
    await v81.goto(url);await v81.locator('#forMe').click();await fillBasics(v81);
    for(let i=0;i<2;i++)await v81.locator('#wizardNext').click();
    const stock81=v81.locator('#wizardStock');
    await stock81.locator('summary').click();
    await stock81.locator('select').selectOption('only');
    await v81.locator('#wizardNext').click();
    assert.match(await v81.locator('#formAlert').textContent(),/Виберіть продукти/);
    await stock81.locator('input').fill('курка');
    await stock81.locator('[data-stock-results] [data-stock-id=p01]').click();
    await v81.locator('#fDiet').selectOption('vegan');
    assert.equal(await stock81.locator('[data-stock-id=p01]').count(),0,'diet takes precedence over pantry');
    await v81.locator('#fDiet').selectOption('omnivore');
    for(const id of ['p18','c01','v01','v02','d02','r01','c04','f02','f04','c13','r02','v08','p09','c02']){
      await stock81.locator('[data-stock-id='+id+']').click();
    }
    assert(await v81.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pantry fits 320 px');
    await v81.locator('#wizardBack').click();
    await v81.locator('#wizardNext').click();
    assert.equal(await stock81.locator('select').inputValue(),'only');
    assert.equal(await stock81.locator('[data-stock-id=p01]').getAttribute('aria-pressed'),'true');
    await v81.locator('#wizardNext').click();
    await v81.locator('[data-dp=week]').click();
    assert(await v81.evaluate(()=>state.dishDraft.days.every(d=>d.b?.length&&d.l?.length&&d.d?.length)));
    assert(await v81.locator('[data-dp-stock]').count()>0);
    assert.equal(await v81.locator('[data-dp-stock]:not(:checked)').count(),0,'every ingredient of every meal is stocked');
    await v81.locator('[data-dp=swap][data-mid=l]').click();
    assert(await v81.locator('[data-dp=swap-home]').isChecked());
    assert(!/Докупити/.test(await v81.locator('[data-swap-panel]').innerText()));
    await v81.keyboard.press('Escape');
    await v81.locator('#btnSaveBrowser').click();await v81.reload();
    await v81.locator('.dp-home summary').click();
    assert.equal(await v81.locator('.dp-home select').inputValue(),'only');
    assert.equal(await v81.locator('[data-dp-stock]:not(:checked)').count(),0,'stock survives local save');
    const plans81=await v81.evaluate(()=>{
      const pantry=state.dishDraft.pantry;
      function plan(mode,items){
        Object.assign(state.dishDraft,{pantryMode:mode,pantry:items,days:Array.from({length:7},()=>({}))});
        dishPlanner.initialize();dishPlanner.render();
        return {day:state.dishDraft.days[state.activeDay],buy:document.querySelectorAll('[data-dp-stock]:not(:checked)').length};
      }
      return [plan('any',[]),plan('any',pantry),plan('prefer',pantry),plan('only',['v01'])];
    });
    assert.deepEqual(plans81[0].day,plans81[1].day,'unrestricted generation ignores inventory');
    assert(plans81[2].buy<plans81[1].buy,'preference reduces additional purchases');
    assert(!Object.values(plans81[3].day).flat().length,'a cucumber alone cannot become a full plan');
    assert(await v81.locator('.dp-stock-warning').isVisible());
    await v81.locator('[data-dp=edit-stock]').click();
    await v81.locator('.dp-home select').selectOption('prefer');
    await v81.locator('[data-dp=fill]').click();
    assert(await v81.evaluate(()=>state.dishDraft.days[state.activeDay].l?.length>0));
    assert.deepEqual(errors,[]);
    console.log('v81: pantry search, diet, three planning modes, full week, swaps, saving and insufficient supplies passed');

    const v82=await browser.newPage({viewport:{width:360,height:800}});
    await v82.addInitScript(()=>{
      window.confirm=()=>true;
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.cart82=text;}}});
    });
    v82.on('pageerror',e=>errors.push(e));
    await v82.goto(url);await v82.locator('#forMe').click();await fillBasics(v82);
    for(let i=0;i<2;i++)await v82.locator('#wizardNext').click();
    const wizard82=v82.locator('#wizardStock'), fridge=v82.locator('.fr-panel');
    await wizard82.locator('summary').click();
    await wizard82.locator('select').selectOption('only');
    await wizard82.locator('[data-span="3"]').click();
    for(const id of ['p01','p18','c01','v01','v02'])await wizard82.locator('[data-stock-id='+id+']').click();
    const setEggs=async (panel,n)=>{
      await panel.locator('[data-chip-qty=p18]').click();
      await v82.locator('#stockQty input').fill(String(n));
      await v82.locator('#stockQty [type=submit]').click();
    };
    await setEggs(wizard82,6);
    await v82.locator('#wizardNext').click();
    const snapshot82=()=>v82.evaluate(()=>JSON.stringify(state.dishDraft.days));
    const eggs82=()=>v82.locator('[data-dp-stock=p18]').locator('../..').locator('b').innerText();
    assert(await fridge.isVisible());
    assert(await v82.evaluate(()=>document.querySelector('.fr-panel').getBoundingClientRect().top<
      document.querySelector('[data-dp-card=b]').getBoundingClientRect().top));
    assert(await v82.evaluate(()=>state.dishDraft.days.every((day,i)=>
      !!Object.values(day).flat().length===((i+7-state.activeDay)%7<3))));
    assert.equal(await v82.locator('[data-dp-stock]:not(:checked)').count(),0);
    assert(parseInt(await eggs82())<=6);
    await fridge.locator('[data-span="7"]').click();
    await fridge.locator('[data-dp=build]').click();
    assert.equal(await v82.locator('[data-dp-stock]:not(:checked)').count(),0);
    const used82=parseInt(await eggs82());
    assert(used82>1&&used82<=6,'all seven days share the same six eggs');
    const strict82=await snapshot82();
    await fridge.locator('summary').click();
    await setEggs(fridge,1);
    assert.equal(await snapshot82(),strict82,'editing quantities does not replace meals');
    assert.match(await eggs82(),new RegExp('Докупити '+(used82-1)+' шт'));
    await v82.locator('[data-dp-copy]').click();
    assert.match(await v82.evaluate(()=>window.cart82),new RegExp('— '+(used82-1)+' шт'));
    await v82.locator('#btnSaveBrowser').click();await v82.reload();
    assert.deepEqual(await v82.evaluate(()=>[state.dishDraft.period,state.dishDraft.amounts.p18]),[7,55]);
    assert(await fridge.locator('[role=status]').isVisible());
    await fridge.locator('[data-span="3"]').click();
    const before82=JSON.parse(await snapshot82());
    assert.deepEqual(before82,await v82.evaluate(days=>dishPlanner.sanitize({days}).days,JSON.parse(strict82)));
    await v82.locator('[data-dp=offer]').click();
    await v82.locator('.fr-offer [data-dp=accept-offer]').waitFor();
    assert.deepEqual(JSON.parse(await snapshot82()),before82,'preview leaves the original plan intact');
    const expected82=await v82.locator('.fr-offer li').count();
    await v82.locator('[data-dp=accept-offer]').click();
    assert.equal(await v82.locator('[data-dp-stock]:not(:checked)').count(),expected82);
    assert.equal(await v82.evaluate(()=>state.dishDraft.pantryMode),'prefer');
    const active82=await v82.evaluate(()=>state.activeDay);
    const after82=JSON.parse(await snapshot82());
    for(let i=3;i<7;i++)assert.deepEqual(after82[(active82+i)%7],before82[(active82+i)%7]);
    await v82.locator('[data-dp=undo]').click();
    assert.equal(await v82.evaluate(()=>state.dishDraft.pantryMode),'only');
    assert.deepEqual(JSON.parse(await snapshot82()),before82);
    assert(await v82.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await v82.evaluate(()=>{
      const d=state.dishDraft;
      d.pantry=['p18','f02','d05','f13','c13','v02'];
      d.amounts={p18:330};d.period=1;
      d.days=Array.from({length:7},()=>({}));
      d.days[0].b=[{id:'dp-omelet-cheese',g:270}];
      d.days[1].b=[{id:'dp-toast',g:255}];
      d.days[2].b=[{id:'p18',g:110}];
      dishPlanner.render();
    });
    assert.match(await eggs82(),/7 шт[.][\s\S]*Докупити 1 шт/,'recipe yield and plain eggs share one inventory');
    for(const id of ['c02','c10','f01','f04']){
      const used=await v82.evaluate(id=>{
        Object.assign(state.dishDraft,{pantry:[id],pantryMode:'prefer',amounts:{},days:Array.from({length:7},()=>({}))});
        dishPlanner.initialize();dishPlanner.render();
        return document.querySelector('[data-dp-stock='+id+']')?.checked;
      },id);
      assert(used,'include compatible single pantry ingredient '+id);
    }
    const limitedOil=await v82.evaluate(()=>{
      Object.assign(state.dishDraft,{
        pantry:'p01 p02 p09 p18 p20 d02 d05 r01 r02 c01 c02 c04 c11 c13 v01 v02 v08 f02 f04 vp07 vp08 vp09 vp13'.split(' '),
        amounts:{p18:330,c01:250,p01:450,v01:200,f02:20},pantryMode:'only',period:7,
        days:Array.from({length:7},()=>({}))
      });
      dishPlanner.initialize();dishPlanner.render();
      return state.dishDraft.days.every(d=>d.b?.length&&d.l?.length&&d.d?.length);
    });
    assert(limitedOil,'running out of oil must not block meals that can be cooked without it');
    assert.equal(await v82.locator('[data-dp-stock]:not(:checked)').count(),0);
    assert.deepEqual(errors,[]);
    console.log('v82: visible fridge, 3/7 days, shared stock, partial shopping, reload, preview, apply and undo passed');


    const v84=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,isMobile:true,colorScheme:'dark'});
    v84.on('pageerror',e=>errors.push(e));
    await v84.goto(url);await v84.locator('#forMe').tap();await fillBasics(v84);
    for(let i=0;i<2;i++)await v84.locator('#wizardNext').tap();
    const setup=v84.locator('#wizardStock'), menu84=v84.locator('.dp-home');
    const tapStock=async (panel,id)=>panel.locator('[data-stock-id='+id+']').tap();
    const nav84=async (panel,action)=>panel.locator('.fr-top [data-fr-'+action+']').tap();
    await setup.locator('summary').tap();
    await setup.locator('[data-cat-stock="2"]').tap();
    const egg=setup.locator('[data-stock-id=p18]');
    const y84=(await egg.boundingBox()).y;
    assert(y84>=0&&y84<400,'the ingredient list opens in view on a phone');
    await egg.locator('.fr-check').tap();
    await tapStock(setup,'d02');
    assert.equal(await egg.getAttribute('aria-pressed'),'true');
    assert(Math.abs((await egg.boundingBox()).y-y84)<2,'quick taps on adjacent choices do not move the first row');
    assert.equal(await setup.locator('[data-fr-review] strong').innerText(),'2');
    await tapStock(setup,'d18');
    await nav84(setup,'back');
    assert.equal(await setup.locator('[data-cat-stock="2"] small').innerText(),'3');
    await setup.locator('[data-cat-stock="5"]').tap();
    await tapStock(setup,'v01');
    await nav84(setup,'review');
    assert.equal(await setup.locator('[data-stock-id]').count(),4);
    await tapStock(setup,'d18');
    assert.equal(await setup.locator('[data-stock-id]').count(),3);
    await setup.locator('[data-chip-qty=p18]').tap();
    await v84.locator('#stockQty input').fill('6');
    await v84.locator('#stockQty [type=submit]').tap();
    await nav84(setup,'close');
    await v84.locator('#wizardNext').tap();
    await menu84.locator('summary').tap();
    await menu84.locator('[data-cat-stock="2"]').tap();
    assert.match(await menu84.locator('[data-chip-qty=p18]').innerText(),/^6 шт/);
    await menu84.locator('input').fill('кефір');
    await tapStock(menu84,'d01');await tapStock(menu84,'d14');
    await nav84(menu84,'back');
    await v84.setViewportSize({width:320,height:720});
    assert(await v84.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await nav84(menu84,'review');
    assert.deepEqual(await v84.evaluate(()=>state.dishDraft.pantry),['p18','d02','v01','d01','d14']);
    assert(await v84.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('v84: touchscreen categories, stable multi-select, quantities, search, selected items and 320px passed');

    const v85=await browser.newPage({viewport:{width:320,height:720},isMobile:true,hasTouch:true,colorScheme:'dark'});
    v85.on('pageerror',e=>errors.push(e));
    await v85.goto(url);await v85.locator('#forMe').tap();await fillBasics(v85);
    for(let i=0;i<2;i++)await v85.locator('#wizardNext').tap();
    async function returnToCategories(panel,bar){
      const done=panel.locator('.fr-'+bar+' .fr-done');
      assert.match(await done.innerText(),/^Готово/);
      await done.tap();
      assert(await panel.evaluate(el=>el.open),'Done keeps the fridge open');
      const first=panel.locator('[data-cat-stock]').first();
      await first.waitFor({state:'visible'});
      const box=await first.boundingBox();
      assert(box.y>=0&&box.y+box.height<360,'categories return to the top half of the phone screen');
      assert.equal(await panel.locator('input').inputValue(),'');
      assert.equal(await panel.locator('.fr-top .fr-done').innerText(),'Закрити');
      assert(await v85.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    for(const panel of [v85.locator('#wizardStock'),v85.locator('.dp-home')]){
      const setup85=await panel.getAttribute('id')==='wizardStock';
      await panel.locator('summary').tap();
      await panel.locator('[data-cat-stock="3"]').tap();
      if(setup85){
        await tapStock(panel,'c01');await tapStock(panel,'c02');
        await panel.locator('[data-chip-qty=c01]').tap();
        await v85.locator('#stockQty input').fill('250');
        await v85.locator('#stockQty [type=submit]').tap();
      }else assert.match(await panel.locator('[data-chip-qty=c01]').innerText(),/250/);
      await panel.locator('[data-stock-id]').last().scrollIntoViewIfNeeded();
      await returnToCategories(panel,'bottom');
      assert.equal(await panel.locator('[data-cat-stock="3"] small').innerText(),'2');
      await panel.locator('[data-cat-stock="5"]').tap();
      await tapStock(panel,setup85?'v01':'v02');
      await returnToCategories(panel,'top');
      await panel.locator('input').fill('кефір');
      await returnToCategories(panel,'top');
      await nav84(panel,'review');
      assert.equal(await panel.locator('[data-stock-id]').count(),setup85?3:4);
      await returnToCategories(panel,'bottom');
      await panel.locator('.fr-bottom [data-fr-back]').tap();
      assert((await panel.locator('[data-cat-stock]').first().boundingBox()).y<360,'common items also have a shortcut to categories');
      await panel.locator('.fr-top .fr-done').tap();
      assert(!await panel.evaluate(el=>el.open),'Close ends selection on the categories screen');
      if(setup85)await v85.locator('#wizardNext').tap();
    }
    assert.deepEqual(await v85.evaluate(()=>[state.dishDraft.pantry,state.dishDraft.amounts.c01]),[['c01','c02','v01','v02'],250]);
    assert.deepEqual(errors,[]);
    console.log('v85: Done returns from long lists, search and review, categories stay visible, selections and amounts persist');


    const v86=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark'});
    v86.on('pageerror',e=>errors.push(e));
    await v86.goto(url);
    await v86.locator('#forMe').click();await fillBasics(v86);
    for(let i=0;i<3;i++)await v86.locator('#wizardNext').click();
    const plan86=(foods,mode)=>v86.evaluate(({foods,mode})=>{
      Object.assign(state.dishDraft,{days:Array.from({length:7},()=>({})),period:1,pantryMode:mode,pantry:foods.split(' '),amounts:{}});
      dishPlanner.initialize();
      dishPlanner.render();
      const quantity=id=>parseInt(document.querySelector('[data-dp-stock="'+id+'"]')?.closest('li').querySelector('b').textContent||'0',10);
      const day=state.dishDraft.days[state.activeDay];
      return {day,eggs:quantity('p18'),tuna:quantity('p15'),level:document.querySelector('.dp-day-intro .dp-status').dataset.level};
    },{foods,mode});
    for(const mode of ['prefer','only']){
      const result=await plan86('p18 c13 p15 p01 c01 c02 v01 v02 f02',mode);
      assert.equal(result.level,'green','a balanced plan is possible with these nine ingredients');
      assert(result.eggs>0&&result.eggs<=3&&result.tuna>0&&result.tuna<=150,JSON.stringify(result));
      assert.equal(Object.values(result.day).filter(list=>list.some(r=>['p18','dp-eggs-whole','dp-boiled-eggs'].includes(r.id))).length,1);
    }
    const eggs86=await plan86('p18','only');
    assert(eggs86.eggs>0&&eggs86.eggs<=3&&eggs86.level==='red','never fill empty slots by piling on eggs');
    const fish86=await plan86('p15 c02 v08 v01 p18 c13','only');
    assert(fish86.tuna>0&&fish86.tuna<=150&&fish86.eggs<=3);
    const limited86=await plan86('p01 p18 c01 v01 v02','only');
    assert(limited86.day.l?.length&&limited86.eggs<=3,'leave room for lunch with a single grain');
    await plan86('p18 c13 p15 p01 c01 c02 v01 v02 f02','prefer');
    const warnings86=await v86.evaluate(()=>{
      const day=state.dishDraft.days[state.activeDay];
      const check=(b,s1)=>{
        Object.assign(day,{b,s1});
        dishPlanner.render();
        const el=document.querySelector('.dp-day-intro .dp-status');
        return [el.dataset.level,el.textContent,day.b[0].g,day.s1[0].g];
      };
      return [
        check([{id:'p18',g:165,lock:true},{id:'c13',g:70}],[{id:'p18',g:110}]),
        check([{id:'dp-omelet-cheese',g:180}],[{id:'p18',g:55}]),
        check([{id:'dp-omelet-cheese',g:270}],[{id:'p18',g:55}]),
        check([{id:'p20',g:180}],[{id:'p21',g:150}]),
        check([{id:'f04',g:35}],[{id:'f05',g:30}])
      ];
    });
    assert.equal(warnings86[0][0],'yellow');
    assert.match(warnings86[0][1],/Яйця · 5 шт.*2 прийомах/);
    assert.deepEqual(warnings86[0].slice(2),[165,110],'a warning preserves manually entered servings');
    assert.match(warnings86[1][1],/Яйця · 3 шт.*2 прийомах/);
    assert.match(warnings86[2][1],/Яйця · 4 шт/);
    assert.match(warnings86[3][1],/Кисломолочний сир · 330 г/);
    assert.match(warnings86[4][1],/Горіхи та насіння · 65 г/);
    await v86.locator('.fr-panel summary').click();
    for(const colorScheme of ['dark','light']){
      await v86.emulateMedia({colorScheme});
      const hues=selector=>v86.locator(selector).evaluateAll(nodes=>new Set(nodes.map(el=>getComputedStyle(el).backgroundColor)).size);
      assert.equal(await hues('.fr-panel [data-cat-stock]'),12);
      assert.equal(await hues('.dp-meals .dp-meal-title'),5);
    }
    assert.deepEqual(errors,[]);
    console.log('v86: daily portions, recipe yields, scarce stock, manual plans, fridge and meal colors passed');

    const v87=await browser.newPage({viewport:{width:320,height:720},hasTouch:true,isMobile:true});
    v87.on('pageerror',e=>errors.push(e));
    await v87.goto(url);
    await v87.locator('#forMe').tap();await fillBasics(v87);
    for(let i=0;i<3;i++)await v87.locator('#wizardNext').tap();
    const card87=v87.locator('[data-dp-card=sw]'), option87=card87.locator('[data-dp=treat-add]');
    const state87=()=>v87.evaluate(()=>{
      const di=state.activeDay, day=state.dishDraft.days[di], {sw,...main}=day;
      return {main,sw:sw||[],k:dishPlanner.diary()[di].plan.k,full:calcTargets().kcal,auto:state.dishDraft.autoTreat};
    });
    const default87=await state87();
    assert.equal(default87.auto,true,'treats are added automatically by default');
    assert.equal(default87.sw.length,1,'the first menu already has a treat');
    assert(default87.k<=default87.full+1e-5&&default87.k>=0.9*default87.full,'the first day covers the full target: '+default87.k);
    await v87.evaluate(()=>{state.dishDraft.autoTreat=false;state.dishDraft.days[state.activeDay]={};dishPlanner.initialize();dishPlanner.render();});
    const base87=await state87();
    assert.deepEqual(base87.sw,[]);
    assert.equal(base87.auto,false);
    assert(await option87.isVisible());
    assert(await v87.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const initial87=await option87.getAttribute('data-id');
    await option87.tap();
    const added87=await state87();
    assert.equal(added87.sw[0].id,initial87);
    assert.deepEqual(added87.main,base87.main);
    assert(added87.k>base87.k&&added87.k<=base87.full&&added87.k-base87.k<=base87.full*.1);
    await card87.locator('[data-dp=swap]').tap();
    const sheet87=card87.locator('[data-swap-panel=sw]');
    assert(await sheet87.isVisible());
    await sheet87.locator('[data-dp=swap-preview]').first().tap();
    await sheet87.locator('[data-dp=swap-apply]').tap();
    const swapped87=await state87();
    assert.notEqual(swapped87.sw[0].id,initial87);
    assert.deepEqual(swapped87.main,base87.main);
    assert(swapped87.k<=swapped87.full&&swapped87.k-base87.k<=base87.full*.1);
    await card87.locator('[data-dp=undo]').tap();
    assert.deepEqual((await state87()).sw,added87.sw);
    await card87.locator('[data-dp=done]').tap();
    assert.equal(await card87.locator('[data-dp=swap]').count(),0);
    await card87.locator('[data-dp=done]').tap();
    await v87.evaluate(()=>{
      state.dishDraft.days[state.activeDay].sw=[];
      Object.assign(state.dishDraft,{pantryMode:'only',pantry:['s08'],amounts:{s08:19}});
      dishPlanner.render();
    });
    assert.equal(await option87.getAttribute('data-id'),'s08');
    assert.equal(await option87.getAttribute('data-g'),'18','whole cookie within stock');
    await v87.evaluate(()=>{state.dishDraft.amounts.s08=17;dishPlanner.render();});
    assert.equal(await option87.count(),0);
    await v87.evaluate(()=>{
      state.dishDraft.amounts.s08=54;
      state.settings.activePresets=['gluten'];syncExcludedSettings();clearExclusionCache();dishPlanner.render();
    });
    assert.equal(await option87.count(),0,'allergens override stocked desserts');
    await v87.evaluate(()=>{
      state.settings.activePresets=[];syncExcludedSettings();clearExclusionCache();
      Object.assign(state.dishDraft,{pantryMode:'prefer',pantry:[],amounts:{}});
      dishPlanner.render();
    });
    await card87.locator('[data-dp=auto-treat]').tap();
    const auto87=await state87();
    assert(auto87.auto&&auto87.sw.length===1);
    v87.once('dialog',dialog=>dialog.accept());
    await v87.locator('#btnSaveBrowser').tap();
    await v87.reload();
    assert((await state87()).auto);
    assert.deepEqual((await state87()).sw,auto87.sw);
    await v87.locator('[data-dp=week]').tap();
    const week87=await v87.evaluate(()=>{
      const full=calcTargets().kcal, days=state.dishDraft.days;
      return days.map((day,i)=>{
        const kcal=(day.sw||[]).reduce((a,r)=>a+r.g*prodById(r.id).k/100,0);
        return {id:day.sw?.[0]?.id,kcal,total:dishPlanner.diary()[i].plan.k,full};
      });
    });
    assert(week87.filter(d=>d.id).length>=5&&new Set(week87.map(d=>d.id).filter(Boolean)).size>=3,JSON.stringify(week87));
    assert(week87.every(d=>!d.id||d.kcal<=d.full*.1&&d.total<=d.full+.00001));
    await v87.evaluate(()=>{
      const d=state.dishDraft.days[state.activeDay];d.sw[0].lock=true;dishPlanner.render();
    });
    assert.equal(await card87.locator('[data-dp=swap]').count(),0);
    await v87.evaluate(()=>{
      const d=state.dishDraft.days[state.activeDay];d.sw=[];
      d.b=[{id:'c13',g:1200}];dishPlanner.render();
    });
    assert.equal(await option87.count(),0,'no dessert over the full daily target');
    await v87.evaluate(()=>{state.settings.sweetPct=0;dishPlanner.render();});
    assert.equal(await card87.count(),0);
    assert.deepEqual(errors,[]);
    console.log('v87: treat preview, swap, undo, stock, allergies, auto-fill, weekly variety, calorie caps, locks and zero share passed');

    // v96: a client link is saved on the device at once; a reset wipes everything and returns to the start.
    const keep96=await browser.newPage({viewport:{width:390,height:844}});
    keep96.on('pageerror',e=>errors.push(e));
    await keep96.addInitScript(()=>{window.confirm=()=>true;window.alert=()=>{};});
    await keep96.goto(link);
    await keep96.locator('body[data-mode="client"]').waitFor();
    const stored96=()=>keep96.evaluate(()=>JSON.parse(localStorage.getItem('nutri_konstruktor_v1')||'null'));
    assert.equal((await stored96())?.planId,await keep96.evaluate(()=>state.planId),'a client link is saved on the device without a button');
    assert.match(await keep96.locator('#saveStatus').innerText(),/Збережено на цьому пристрої/);
    await keep96.locator('#dayTabs button').first().click();
    await keep96.locator('#mealsWrap .meal').first().locator('.ckEat').check();
    await keep96.evaluate(()=>new Promise(r=>setTimeout(r,400)));
    await keep96.reload();
    await keep96.locator('body[data-mode="client"]').waitFor();
    await keep96.locator('#dayTabs button').first().click();
    assert(await keep96.locator('#mealsWrap .meal').first().locator('.ckEat').isChecked(),'the eaten mark survives a reload');
    await keep96.locator('#btnResetAll').click();
    await keep96.waitForLoadState('load');
    await keep96.locator('#welcome').waitFor();
    assert.equal(await stored96(),null,'reset removes the saved copy');
    assert.equal(await keep96.evaluate(()=>document.body.dataset.screen),'welcome');
    // Another plan already saved on the device is not overwritten by a client link.
    const other96=await browser.newPage({viewport:{width:390,height:844}});
    other96.on('pageerror',e=>errors.push(e));
    await other96.addInitScript(()=>{window.confirm=()=>false;window.alert=()=>{};
      localStorage.setItem('nutri_konstruktor_v1',JSON.stringify({v:2,planId:'other-plan'}));});
    await other96.goto(link);
    await other96.locator('body[data-mode="client"]').waitFor();
    assert.equal(await other96.evaluate(()=>JSON.parse(localStorage.getItem('nutri_konstruktor_v1')).planId),'other-plan','another saved plan stays untouched');
    assert.deepEqual(errors,[]);
    console.log('v96: client link autosave, reload, reset to start and no overwrite of another saved plan passed');

    // v98: profile limits, client preview, phone layout, picker buttons and English.
    const v98=await browser.newPage({viewport:{width:1280,height:712}});
    v98.on('pageerror',e=>errors.push(e));
    await v98.addInitScript(()=>{window.confirm=()=>true;window.alert=()=>{};});
    await v98.goto(url);await v98.locator('#forClient').click();
    assert.match(await v98.locator('#bmiRow').innerText(),/—/,'an empty profile shows no BMI');
    assert(!/24,8/.test(await v98.locator('#bmiRow').innerText()));
    await v98.locator('#fHeight').fill('99999');await v98.locator('#fHeight').blur();
    assert.equal(await v98.locator('#fHeight').inputValue(),'99999','the typed number is not replaced silently');
    assert.match(await v98.locator('#fHeightError').innerText(),/від 120 до 220 см/);
    await v98.locator('#fAge').fill('35');await v98.locator('#fAge').blur();
    await v98.locator('#fWeight').fill('65');await v98.locator('#fWeight').blur();
    assert.equal(await v98.locator('#fHeight').inputValue(),'99999','other fields do not wipe the number to correct');
    await v98.locator('#wizardNext').click();
    assert.match(await v98.locator('#wizardTitle').innerText(),/^1 \/ 3/,'the profile waits for a valid height');
    await v98.locator('#fHeight').fill('168');await v98.locator('#fHeight').blur();
    assert.equal(await v98.locator('#fHeightError').innerText(),'');
    const tops98=await v98.evaluate(()=>['fWeight','fWaist'].map(id=>document.getElementById(id).getBoundingClientRect()).map(r=>Math.round(r.bottom-r.top)));
    assert(Math.abs(tops98[0]-tops98[1])<=2);
    for(let i=0;i<3;i++)await v98.locator('#wizardNext').click();
    if(!await v98.locator('#shopList li').count())await v98.locator('#btnGenWeek').click();
    const shop98=await v98.locator('#shopList').textContent();
    assert(!/Картопля варена|Рис варений|Гречка варена|Макарони варені|Картопляне пюре|Гарбузова каша|Батат печений|Горохове пюре|Скумбрія запечена|Овочевий салат|Картопля фрі|Бекон смажений/.test(shop98),'nothing boiled on the shopping list');
    await v98.locator('#previewPlan').click();
    assert(!await v98.locator('#dpSettingsLink').isVisible(),'the client does not see the settings tab');
    await v98.waitForTimeout(700);
    assert(await v98.evaluate(()=>{const b=document.getElementById('leavePreview').getBoundingClientRect();
      return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.id==='leavePreview';}),'the way back to the editor is not covered');
    await v98.setViewportSize({width:375,height:812});
    assert(await v98.evaluate(()=>[...document.querySelectorAll('#dayTabs button')].every(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.right<=innerWidth;})),'all seven days fit a 375 px phone');
    await v98.locator('#leavePreview').click();
    assert(await v98.evaluate(()=>{const bar=document.getElementById('planBar');
      return bar.scrollWidth<=bar.clientWidth+1&&[...bar.querySelectorAll('.btn')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().right<=innerWidth);}),'no cut buttons above the menu');
    assert(await v98.evaluate(()=>{const h=[...document.querySelectorAll('.wform input')].map(x=>x.getBoundingClientRect().height);return Math.max(...h)-Math.min(...h)<=1;}),'weight form fields share one height');
    assert(await v98.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const p98=await browser.newPage({viewport:{width:1280,height:712}});
    p98.on('pageerror',e=>errors.push(e));
    await p98.goto(url);await p98.locator('#forMe').click();await fillBasics(p98);
    for(let i=0;i<3;i++)await p98.locator('#wizardNext').click();
    assert(await p98.locator('#clientNav').isVisible()&&await p98.locator('#dpSettingsLink').isVisible(),'the personal mode keeps its settings tab');
    await p98.evaluate(()=>{state.dishDraft.days=Array.from({length:7},()=>({}));dishPlanner.render();});
    await p98.locator('[data-dp=pick][data-mid=l]').first().click();
    for(const height of [712,600]){
      await p98.setViewportSize({width:1280,height});
      assert(await p98.evaluate(()=>[...document.querySelectorAll('#dpChoose [type=submit],#dpChoose [name=grams]')].every(el=>{
        const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})),
        'portion and save stay on screen at '+height+' px');
    }
    await p98.locator('#dpChooseCancel').click();
    await p98.locator('#btnLang').click();
    await p98.waitForTimeout(300);
    // Closed dialogs keep their last text and are redrawn on opening, so check what a reader can see.
    const left98=()=>p98.evaluate(async()=>{
      document.querySelectorAll('details').forEach(d=>{d.open=true;});
      await new Promise(r=>setTimeout(r,200));
      const out=[],walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()){const n=walker.currentNode;
        if(/[А-Яа-яІіЇїЄєҐґ]/.test(n.nodeValue)&&n.parentElement.checkVisibility())out.push(n.nodeValue.trim());}
      return out;
    });
    assert.deepEqual(await left98(),[],'the menu has no Ukrainian text in English');
    await p98.locator('[data-dp=pick][data-mid=l]').first().click();
    assert.deepEqual(await left98(),[],'the dish picker has no Ukrainian text in English');
    await p98.locator('#dpChooseCancel').click();
    await p98.locator('#editProfile').click();
    for(let page=1;page<=3;page++){
      assert.deepEqual(await left98(),[],'profile page '+page+' has no Ukrainian text in English');
      if(page<3)await p98.locator('#wizardNext').click();
    }
    assert.deepEqual(errors,[]);
    console.log('v98: profile limits, client preview, 375 px layout, picker buttons and English texts passed');

  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
