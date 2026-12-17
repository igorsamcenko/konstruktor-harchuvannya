const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');

const root = join(__dirname, '..');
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
    await next();await next();await next();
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
    await dish.locator('#forMe').click();
    for(let i=0;i<3;i++)await dish.locator('#wizardNext').click();
    assert(await dish.locator('#dishPlanner').isVisible());
    assert(await dish.locator('#mealsWrap').isHidden());
    const day=()=>dish.evaluate(()=>state.dishDraft.days[state.activeDay]);
    const picker=dish.locator('#dpChoose');
    await dish.locator('[data-dp=pick][data-mid=l]').click();
    await picker.locator('[name=query]').fill('філ');
    assert(await picker.getByRole('button',{name:'Куряче філе',exact:true}).isVisible());
    await picker.locator('[name=query]').fill('zzyy-notfound');
    assert.match(await picker.locator('#dpSearchCount').innerText(),/Нічого не знайдено/);
    await picker.locator('[name=query]').fill('КУРКОЮ плов');
    await picker.getByRole('button',{name:'Плов з куркою',exact:true}).click();
    assert.equal(await picker.locator('[name=food]').inputValue(),'m11');
    await picker.locator('[name=grams]').fill('350');
    await picker.locator('button[type=submit]').click();
    assert.deepEqual((await day()).l,[{id:'m11',g:350,lock:false}]);
    const kcal=await dish.evaluate(()=>prodById('m11').k);
    const expectPlov=await dish.evaluate(()=>Object.entries(prodById('m11').recipe.parts).reduce((x,[id,g])=>x+prodById(id).k*g,0)/1400);
    assert.equal(kcal,expectPlov);
    assert.match(await dish.locator('.dp-balance').innerText(),new RegExp(String(Math.round(kcal*35)/10).replace('.','[.,]')));
    assert.match(await dish.locator('#dpShopping').innerText(),/Куряче філе/);
    await dish.locator('[data-dp=lock][data-mid=l]').check();
    await dish.locator('[data-dp-mode=auto]').click();
    await dish.locator('[data-dp=fill]').click();
    const generated=await day();
    assert(generated.b.length>0&&generated.d.length>0);
    assert.deepEqual(generated.l,[{id:'m11',g:350,lock:true}]);
    await dish.locator('[data-dp=undo]').click();
    assert.equal((await day()).b?.length||0,0);
    await dish.locator('[data-dp=recipe]').click();
    const recipe=dish.locator('#dpRecipeForm');
    await recipe.locator('[name=title]').fill('Домашня курка');
    await recipe.locator('[name=yieldG]').fill('160');
    await recipe.locator('[data-ingredient]').selectOption('p01');
    await recipe.locator('[data-ingredient-grams]').fill('200');
    await recipe.locator('button[type=submit]').click();
    const id=await dish.evaluate(()=>state.dishDraft.recipes[0]?.i);
    assert.match(id,/^dr-/);
    await dish.locator('[data-dp=pick][data-mid=d]:not([data-index])').click();
    await picker.locator('[name=food]').selectOption(id);
    await picker.locator('[name=grams]').fill('80');
    await picker.locator('button[type=submit]').click();
    assert.match(await dish.locator('.dp-row').last().innerText(),/110 ккал/);
    await dish.locator('#btnSaveBrowser').click();
    await dish.reload();
    assert.equal((await day()).d[0].id,id);
    assert.match(await dish.locator('.dp-row').last().innerText(),/Домашня курка/);
    await dish.evaluate(()=>{setPresetState('gluten',true);dishPlanner.render();});
    await dish.locator('[data-dp=pick][data-mid=b]:not([data-index])').click();
    assert.equal(await picker.locator('[name=food] option[value=m08]').count(),0);
    await dish.locator('#dpChooseCancel').click();
    const draftBefore=await day();
    assert(await dish.locator('.dp-suggestions li').count()>0);
    await dish.locator('[data-dp=dismiss]').click();
    assert.deepEqual(await day(),draftBefore);
    assert.equal(await dish.locator('.dp-suggestions li').count(),0);
    await dish.locator('[data-dp=grams][data-mid=d]').fill('85');
    await dish.locator('[data-dp=grams][data-mid=d]').blur();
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

    assert(await dish.locator('[data-dp=simple]').isChecked());
    assert(await dish.locator('.dp-cart-impact[data-cart-added="0"]').count()>0);
    const beforeStock=await day();
    await dish.locator('#dpShopping [data-dp-stock=p01]').check();
    await dish.locator('#dpShopping [data-dp-copy]').click();
    assert(!((await dish.evaluate(()=>window.copiedCart)).includes('Куряче філе')));
    assert.deepEqual(await day(),beforeStock);
    await dish.locator('#dpShopping details summary').click();
    const stock=dish.locator('#dpStockForm');
    await stock.locator('[name=query]').fill('Банан');
    await stock.locator('[name=food]').selectOption('r02');
    await stock.locator('button[type=submit]').click();
    assert(await dish.locator('[data-dp-stock-remove=r02]').isVisible());
    await dish.locator('[data-dp=simple]').uncheck();
    await dish.locator('#btnSaveBrowser').click();
    await dish.reload();
    assert(!await dish.locator('[data-dp=simple]').isChecked());
    assert(await dish.locator('#dpShopping [data-dp-stock=p01]').isChecked());
    assert(await dish.evaluate(()=>state.dishDraft.pantry.includes('r02')));
    assert.deepEqual(await day(),beforeStock);
    await dish.locator('[data-dp=simple]').check();
    assert(await dish.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await dish.setViewportSize({width:320,height:800});
    assert(await dish.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await dish.locator('[data-dp-mode=pro]').click();
    assert(await dish.locator('#mealsWrap').isVisible());
    assert.deepEqual(errors,[]);
    const top=await browser.newPage({viewport:{width:390,height:844}});
    top.on('pageerror',e=>errors.push(e));
    await top.goto(url);
    await top.locator('#forMe').click();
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
    assert.match(await top.locator('.dp-macros').first().innerText(),/2620/);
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
    const totalBefore=(await top.locator('.dp-macros dd b').first().innerText());
    const resultBefore=await top.locator('[data-dp-stock]').count();
    await oneNew.locator('[data-dp=topup-apply]').click();
    const after=await readTop();
    for(const id in unchanged)assert.deepEqual(after[id].slice(0,unchanged[id].length),unchanged[id]);
    assert.equal(await top.locator('[data-dp-stock]').count(),resultBefore+1);
    assert.equal(Number(await top.locator('.dp-macros dd b').first().innerText()),newTotals[0]);
    await top.locator('[data-dp=undo]').click();
    assert.deepEqual(await readTop(),unchanged);
    assert.equal(await top.locator('.dp-macros dd b').first().innerText(),totalBefore);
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


  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
