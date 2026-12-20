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
  const fillBasics=async page=>{for(const [id,v] of [['fAge','30'],['fHeight','168'],['fWeight','70']])await page.locator('#'+id).fill(v);};
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:'+server.address().port+'/';
  const browser = await chromium.launch({executablePath:process.env.NUTRI_BROWSER_PATH,channel:process.env.NUTRI_BROWSER_CHANNEL || undefined});
  try {
    const scenarios78={
      'lactose, gluten and egg':"state.settings.activePresets=['lactose','gluten','egg'];",
      'vegan gain':"state.profile.diet='vegan';state.profile.goal='gain';",
      'very high target':"state.profile.sex='m';state.profile.weight=105;state.profile.height=192;state.profile.age=28;state.profile.goal='gain';state.profile.training=0.3;state.profile.lifestyle=0.2;"
    };
    for(const [label,setup] of Object.entries(scenarios78)){
      const page=await browser.newPage({viewport:{width:390,height:844}});
      page.on('pageerror',e=>console.log('PAGEERROR',label,String(e)));
      page.on('dialog',d=>{console.log('DIALOG',label,d.message());d.dismiss();});
      await page.goto(url);await page.locator('#forMe').click();await fillBasics(page);await manualTreat(page);
      await page.evaluate(code=>{(0,eval)(code);syncExcludedSettings();clearExclusionCache();},setup);
      for(let i=0;i<3;i++){await page.locator('#wizardNext').click();
        console.log(label,i,await page.evaluate(()=>JSON.stringify({w:wizard&&wizard.page,screen:document.body.dataset.screen,alert:byId('formAlert').textContent,blank:state.profile.blank,block:generationBlockReason()})));}
      console.log(label,'week btn',await page.locator('[data-dp=week]').count(),await page.evaluate(()=>JSON.stringify({mode:state.dishDraft&&state.dishDraft.mode,days:state.dishDraft&&state.dishDraft.days.map(d=>Object.keys(d).filter(k=>d[k].length).join(''))})));
    }
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
