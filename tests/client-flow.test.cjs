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
  const browser = await chromium.launch({channel:process.env.NUTRI_BROWSER_CHANNEL || undefined});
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
    await pro.locator('#fAge').fill('16');
    await pro.locator('#fAge').blur();
    assert.equal(await pro.locator('#fAge').inputValue(),'16');
    assert(await pro.locator('#btnGenWeek').isDisabled());
    assert(await pro.locator('#btnShareClient').isDisabled());
    await pro.locator('#fAge').fill('30');
    await pro.locator('#fAge').blur();
    assert(await pro.locator('#btnGenWeek').isEnabled());
    await pro.locator('#exclBlock > summary').click();
    await pro.locator('[data-set="fish"]').click();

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
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
