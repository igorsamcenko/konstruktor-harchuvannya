/* Dish-first planner. This draft is independent of the issued/client plan. */
const dishPlanner = (() => {
  const tr=(uk,en)=>say(uk,en);
  const copy=value=>JSON.parse(JSON.stringify(value));
  const cleanId=x=>typeof x==='string'&&/^[\w-]{1,48}$/.test(x);
  const isGram=(n,max=1500)=>Number.isInteger(n)&&n>=1&&n<=max;
  const blank=()=>({mode:'dishes', days:Array.from({length:7},()=>({})), recipes:[]});
  const keys=['k','p','f','cb','fb'];
  const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
  const sum=(a,b,s=1)=>Object.fromEntries(keys.map(k=>[k,a[k]+b[k]*s]));
  const fmtN=n=>Math.round(n*10)/10;
  const names={k:['Калорії','Calories'],p:['Білки','Protein'],f:['Жири','Fat'],cb:['Вуглеводи','Carbs'],fb:['Клітковина','Fiber']};
  const name=p=>p.en?tr(p.n,p.en):pickerProductName(p);
  const unit=p=>p?.ml?tr('мл','ml'):tr('г','g');
  const basis=p=>p?.raw?tr(' сирої ваги',' raw'):p?.dry?tr(' сухої ваги',' dry'):p?.dish?tr(' готової страви',' cooked'):'';
  const draft=()=>state.dishDraft??(state.dishDraft=blank());
  const mealIds=()=>getPlan().map(m=>m.id);
  const escape=esc=>escHtml(esc);
  const quick=[
    ['dp-oats-water','Вівсянка на воді з яблуком','Oats with apple',330,{c04:75,r01:125},'b'],
    ['dp-lentil-toast','Тости з сочевицею та томатами','Lentil and tomato toast',235,{c13:70,vp07:100,v02:65},'b'],
    ['dp-fruit-toast','Тост і банан','Toast and banana',175,{c13:60,r02:115},'s'],
    ['dp-oats','Вівсянка з бананом і йогуртом','Oats with banana and yoghurt',345,{c04:65,r02:100,d02:120},'b'],
    ['dp-toast','Тости з яйцем і томатами','Egg and tomato toast',255,{c13:70,p18:110,v02:75},'b'],
    ['dp-banana','Грецький йогурт із бананом','Greek yoghurt and banana',270,{d02:170,r02:100},'s'],
    ['dp-apple','Кисломолочний сир з яблуком','Cottage cheese with apple',280,{p21:160,r01:120},'s'],
    ['dp-buck','Гречка з куркою та овочами','Chicken, buckwheat and vegetables',510,{c01:90,p01:210,v02:150,v08:100,f02:8},'l'],
    ['dp-hake','Хек із картоплею та овочами','Hake with potatoes and vegetables',470,{p09:180,c11:200,v08:100,v02:60,f02:8},'d'],
    ['dp-lentil','Сочевиця з гречкою та овочами','Lentils, buckwheat and vegetables',500,{vp07:200,c01:70,v02:120,v08:70,f02:8},'l'],
    ['dp-yogurtberry','Йогурт із яблуком і вівсянкою','Yoghurt with apple and oats',325,{d03:165,r01:120,c04:40},'b'],
    ['dp-beans','Квасоля з рисом і помідорами','Beans with rice and tomatoes',475,{vp09:180,c02:75,v02:130,v20:45,f02:8},'d'],
    ['dp-potato','Картопля з салатом і сочевицею','Potatoes with salad and lentils',490,{c11:200,vp07:180,v02:110,f02:8},'d']
  ].map(([i,n,en,yieldG,parts,meal])=>({i,n,en,dish:1,recipe:{yieldG,parts},meal}));
  const presets=['p21','p01','p02','p09','p18','d02','d03','d01','c11','c13','c01','c02','c04','r01','r02','r03','v01','v02','v08','f01','f02','f13','vp07','vp09','vp10'];
  const makeParts=parts=>Object.fromEntries(Object.entries(parts).filter(([id,g])=>cleanId(id)&&isGram(g,10000)).slice(0,20));
  function sanitize(raw){
    const out=blank();
    if(!raw||typeof raw!=='object')return out;
    if(['auto','dishes','pro'].includes(raw.mode))out.mode=raw.mode;
    const seen=new Set();
    for(const r of (Array.isArray(raw.recipes)?raw.recipes:[]).slice(0,50)){
      if(!/^dr-[\w-]{1,40}$/.test(r?.i||'')||seen.has(r.i)||!isGram(r.recipe?.yieldG,15000)||!isRecord(r.recipe?.parts))continue;
      const parts=makeParts(r.recipe.parts), n=plainText(r.n,80);
      if(!n||!Object.keys(parts).length||Object.keys(parts).length!==Object.keys(r.recipe.parts).length)continue;
      out.recipes.push({i:r.i,n,dish:1,recipe:{yieldG:r.recipe.yieldG,parts}});
      seen.add(r.i);
    }
    out.days=out.days.map((_,di)=>Object.fromEntries(['b','s1','s2','l','d','sw'].map(mid=>[
      mid,(Array.isArray(raw.days?.[di]?.[mid])?raw.days[di][mid]:[]).slice(0,14).flatMap(r=>{
        if(!cleanId(r?.id)||!isGram(r.g))return [];
        const row={id:r.id,g:r.g,lock:r.lock===true};
        if(isRecord(r.parts)&&isGram(r.yieldG,15000)){const parts=makeParts(r.parts);if(Object.keys(parts).length&&Object.keys(parts).length===Object.keys(r.parts).length){row.parts=parts;row.yieldG=r.yieldG;}}
        return [row];
      })
    ])));
    return out;
  }
  function get(id){return prodById(id)||quick.find(p=>p.i===id)||draft().recipes.find(p=>p.i===id);}
  function ingredient(id){return prodById(id)||RECIPE_PANTRY[id];}
  function recipeFor(row,p){return row.parts?{parts:row.parts,yieldG:row.yieldG}:p.recipe;}
  function available(p,recipe=p?.recipe){
    if(!p||p.i==null)return false;
    const ex=activeExcludedSet(), addOn=!p.dish;
    const check=q=>q&&dietAllows(q)&&foodAllowed(q,ex)&&!(state.settings.strict&&q.i?.startsWith('dr-'))&&!(q.i==='vp12'&&!state.settings.powder);
    if((!p.i.startsWith('dp-')&&!p.i.startsWith('dr-')&&!check(p)) || (p.season&&addOn))return false;
    if((p.i.startsWith('dp-')||p.i.startsWith('dr-'))&&(ex.has(p.i)||(state.settings.strict&&p.i.startsWith('dr-'))))return false;
    const active=(state.settings.activePresets||[]).filter(t=>t!=='vegetarian');
    return !recipe||Object.keys(recipe.parts).every(id=>{
      const q=ingredient(id);
      return q&&!q.recipe&&check(q)&&!q.excludes?.some(tag=>active.includes(tag));
    });
  }
  const activeMode=()=>!isClient()&&!state.ui.locked&&draft().mode!=='pro';
  const rows=(day,id)=>day[id]||[];
  const idsOf=day=>mealIds().flatMap(id=>rows(day,id));
  function item(row){
    const p=get(row.id);
    if(!p)return null;
    const recipe=recipeFor(row,p);
    if(row.parts&&!p.recipe)return null;
    if(!available(p,recipe))return null;
    const values=recipe?recipeValues(recipe,ingredient):p;
    return values?{p,recipe,tot:sum(zero(),Object.fromEntries(keys.map(k=>[k,values[k]||0])),row.g/100)}:null;
  }
  const total=day=>idsOf(day).reduce((acc,r)=>{const x=item(r);return x?sum(acc,x.tot):acc;},zero());
  const limitAllows=(p,di,day,old)=>{
    if(!p?.maxPerWeek||old===p.i)return true;
    return draft().days.reduce((n,d,i)=>n+idsOf(di===i?day:d).filter(r=>r.id===p.i).length,0)<p.maxPerWeek;
  };
  const catalog=()=>[...PRODUCTS.filter(p=>p.recipe),...quick,...draft().recipes].filter(p=>available(p));
  function autoFoods(mid){
    return catalog().filter(p=>{
      if(mid==='sw')return false;
      if(mid==='b')return p.meal==='b'||p.brk||p.i.startsWith('dr-');
      if(mid.startsWith('s'))return p.meal==='s'||p.brk||p.i.startsWith('dr-');
      if(mid==='l'&&state.settings.cold)return p.meal==='s'||['m16','m30','m31'].includes(p.i);
      if(state.settings.quick)return p.i.startsWith('dp-')||['m19','m20','m30','m31'].includes(p.i);
      if(state.settings.budget&&['m12','m30','m31'].includes(p.i))return false;
      return !p.brk&&p.meal!=='b'&&p.meal!=='s';
    }).concat(mid==='sw'?PRODUCTS.filter(p=>p.c==='sweet'&&!p.manualOnly&&p.core&&available(p)):[]);
  }
  const cap=(p,g)=>Math.max(1,Math.min(p.dish?650:rawBounds(p)[1],g));
  function recommendedGrams(p,kcal){
    const v=item({id:p.i,g:100})?.tot.k||0;
    if(!v)return 0;
    const lo=p.dish?100:rawBounds(p)[0];
    let g=cap(p,Math.max(lo,Math.round((100*kcal/v)/5)*5));
    if(!p.dish&&p.u)g=snapUnitGrams(p,g,lo,rawBounds(p)[1]);
    return g;
  }
  const target=t=>({k:t.kcal,p:t.prot,f:t.fat,cb:t.carb,fb:t.fib});
  function score(a,t,fill=1){
    const goal=target(t);
    const dd=(key,min,max)=>{const q=a[key]-goal[key]*fill; return (q<min?q-min:q>max?q-max:0)/Math.max(1,goal[key]);};
    const fatFloor=Math.max(t.fatMin||0,0.2*a.k/9)*0.95;
    return 11*dd('k',-0.04*t.kcal,0.04*t.kcal)**2
      +5*dd('p',-0.05*t.prot,Math.max(0,(2.2*(t.calcW||0)-t.prot)*fill))**2
      +3*(Math.max(0,fatFloor-a.f,a.f-0.35*a.k/9)/Math.max(1,t.fat))**2
      +1.4*dd('cb',-0.1*t.carb,0.1*t.carb)**2+0.65*dd('fb',-0.12*t.fib,Infinity)**2;
  }
  function autoFill(day,di,t){
    const plan=getPlan(), missing=plan.filter(m=>!rows(day,m.id).length);
    if(!missing.length)return {day,stopped:false};
    const initial=total(day);
    let beam=[{day:copy(day),tot:initial,s:0}], fraction=0;
    let stopped=false;
    const remaining=Math.max(0,t.kcal-initial.k), remainderShare=missing.reduce((n,m)=>n+m.share,0);
    for(const m of missing){
      if(remaining<=0.04*t.kcal){stopped=true;break;}
      const next=[], budget=remaining*m.share/remainderShare;
      const shortlist=autoFoods(m.id);
      fraction+=m.share/remainderShare;
      const singles=shortlist.flatMap(p=>[1,0.82,1.12].flatMap(mult=>{
        const g=recommendedGrams(p,budget*mult);
        return g?[[{id:p.i,g,lock:false}]]:[];
      }));
      const pairs=budget<280||m.id==='sw'?[]:shortlist.flatMap(p=>{
        const complements=m.id.startsWith('s')?['r01','r02','d02','p21']:
          m.id==='b'?['r02','d02','p21','c13']:m.id==='l'&&state.settings.cold?['c13','d02','r02']:
          ['dp-hake','dp-lentil','m01','m02','m35','c11','c13','p21'];
        return complements.map(get).filter(q=>q&&q.i!==p.i&&available(q))
          .flatMap(q=>{
            const g=recommendedGrams(p,budget*0.66), h=recommendedGrams(q,budget*0.34);
            return g&&h?[[{id:p.i,g,lock:false},{id:q.i,g:h,lock:false}]]:[];
          });
      });
      const candidates=[...singles,...pairs].flatMap(list=>{
        const items=list.map(item);
        return items.every(Boolean)?[{list,tot:items.reduce((a,x)=>sum(a,x.tot),zero())}]:[];
      });
      for(const node of beam)for(const {list,tot} of candidates){
        if(list.some(r=>!limitAllows(get(r.id),di,node.day)))continue;
        const after=sum(node.tot,tot);
        if(after.k>t.kcal*1.06)continue;
        const existing=idsOf(node.day);
        const count=list.reduce((n,r)=>n+existing.filter(x=>x.id===r.id).length,0);
        const repeats=draft().days[(di+6)%7]?.[m.id]?.some(x=>x.id===list[0].id)?0.012:0;
        const fit=score(after,t,Math.min(1,(initial.k+remaining*fraction)/t.kcal))+0.045*count+repeats+0.001*(list.length-1);
        next.push({day:{...node.day,[m.id]:list},tot:after,s:fit});
      }
      if(!next.length){stopped=true;continue;}
      next.sort((a,b)=>a.s-b.s);
      beam=[...new Map(next.map(n=>[idsOf(n.day).map(x=>x.id+':'+x.g).join('/'),n])).values()].sort((a,b)=>a.s-b.s).slice(0,10);
    }
    return {day:beam[0].day,stopped};
  }
  const proposalLabel=(r,p)=>name(p)+' · '+r.g+' '+unit(p)+basis(p);
  function suggestions(day,di,t){
    const before=total(day), baseline=score(before,t);
    if(!before.k||balanceStatus({...before,c:before.cb},t).cls==='ok'||baseline<0.0003)return [];
    const groups=Array.from({length:5},()=>[]);
    const near=t.kcal*1.05;
    const tryChange=(rank,mid,n,entries,label)=>{
      const meal=rows(day,mid), original=n>=0?item(meal[n]):null;
      if(n>=0&&(!original||meal[n].lock))return;
      const list=n<0?[...meal,...entries]:[...meal.slice(0,n),...entries,...meal.slice(n+1)];
      if(list.length>14)return;
      const delta=entries.reduce((a,r)=>{const x=item(r);return x?sum(a,x.tot):a;},zero());
      const after=sum(original?sum(before,original.tot,-1):before,delta);
      if(after.k>Math.max(near,before.k)+0.001 || (before.k>near&&after.k>before.k+0.001))return;
      const improvement=baseline-score(after,t);
      if(improvement<Math.max(0.002,baseline*0.055))return;
      groups[rank].push({mid,n,entries,label,after,improvement});
    };
    for(const mid of mealIds())for(const [n,r] of rows(day,mid).entries()){
      const x=item(r);
      if(!x||r.lock)continue;
      for(const amount of [-0.25,-0.15,0.15,0.25]){
        const g=cap(x.p,Math.max(rawBounds(x.p)[0],Math.round(r.g*(1+amount)/5)*5));
        if(g!==r.g)tryChange(0,mid,n,[{...r,g}],tr('Змінити порцію: ','Adjust serving: ')+proposalLabel({...r,g},x.p));
      }
      if(x.recipe){
        for(const [id,grams] of Object.entries(x.recipe.parts)){
          const p=ingredient(id);
          if(!p||p.p<8||p.k>450||p.c==='fat')continue;
          for(const change of [20,40,60]){
            const perBatch=Math.round(change*x.recipe.yieldG/r.g), yieldG=x.recipe.yieldG+perBatch,g=r.g+change;
            if(!isGram(g,650)||!isGram(yieldG,15000)||!isGram(grams+perBatch,10000))continue;
            tryChange(1,mid,n,[{...r,g,yieldG,parts:{...x.recipe.parts,[id]:grams+perBatch}}],
              tr('Більше в страві «','Add to “')+name(x.p)+tr('»: близько ','”: about ')+change+' '+unit(p)+basis(p)+' · '+name(p));
          }
        }
        for(const p of autoFoods(mid)){
          if(p.i===r.id||!limitAllows(p,di,day,r.id))continue;
          const g=recommendedGrams(p,x.tot.k);
          if(!g||Math.abs(item({id:p.i,g}).tot.k-x.tot.k)>Math.max(45,x.tot.k*0.12))continue;
          tryChange(4,mid,n,[{id:p.i,g,lock:false}],tr('Замінити «','Replace “')+name(x.p)+tr('» на ','” with ')+proposalLabel({g},p));
        }
      }
    }
    const room=Math.max(85,t.kcal-before.k);
    for(const mid of mealIds().filter(m=>m!=='sw')){
      const existing=rows(day,mid);
      if(existing.some(r=>r.lock))continue;
      const snack=mid.startsWith('s'), adjacent=existing.length>0;
      if(!adjacent&&!snack)continue;
      const allowed=presets.map(get).filter(p=>p&&available(p)&&limitAllows(p,di,day)&&!existing.some(r=>r.id===p.i))
        .filter(p=>snack?['fruit','dairy','fat'].includes(p.c)||['p21','p20','c13'].includes(p.i):
          mid==='b'?p.brk||['fruit','dairy'].includes(p.c)||['c13','p21'].includes(p.i):
          !['fruit','dairy'].includes(p.c)||p.i==='p21');
      for(const p of allowed)for(const share of [0.45,0.75,1]){
        const g=recommendedGrams(p,room*share);
        if(!g)continue;
        tryChange(snack?3:2,mid,-1,[{id:p.i,g,lock:false}],tr('Додати: ','Add: ')+proposalLabel({g},p));
      }
      if(snack)for(const ids of [['p21','r02'],['d02','r02'],['d03','r01'],['vp07','c13']]){
        const ps=ids.map(get);
        if(!ps.every(p=>available(p)&&limitAllows(p,di,day))||existing.some(r=>ids.includes(r.id)))continue;
        const entries=ps.map((p,i)=>({id:p.i,g:recommendedGrams(p,room*(i===0?0.58:0.42)),lock:false}));
        if(entries.some(r=>!r.g))continue;
        tryChange(3,mid,-1,entries,tr('Перекус: ','Snack: ')+entries.map((r,i)=>proposalLabel(r,ps[i])).join(' + '));
      }
    }
    const result=[], seen=new Set();
    for(const group of groups){
      group.sort((a,b)=>b.improvement-a.improvement);
      for(const x of group){
        const key=x.mid+'|'+x.entries.map(r=>r.id).join('+')+'|'+x.n;
        if(seen.has(key))continue;
        result.push(x);seen.add(key);break;
      }
      if(result.length===3)break;
    }
    return result;
  }
  let pending=[], undo=null, notice='', muted='', search='', current=null, editor=[];
  const titles={auto:['Автоматичний','Automatic'],dishes:['Конструктор страв','Dish planner'],pro:['Професійний','Professional']};
  function nutrientHtml(tot,t){
    const g=target(t);
    return '<dl class="dp-macros">'+keys.map(k=>'<div><dt>'+tr(...names[k])+'</dt><dd><b>'+fmtN(tot[k])+'</b> / '+fmtN(g[k])+(k==='k'?tr(' ккал',' kcal'):' '+tr('г','g'))+'</dd></div>').join('')+'</dl>';
  }
  function option(p){return '<option value="'+escape(p.i)+'">'+escape(name(p))+'</option>';}
  const group=(label,ps)=>ps.length?'<optgroup label="'+escape(label)+'">'+ps.map(option).join('')+'</optgroup>':'';
  function searchCatalog(mid,q='',old=null){
    const allow=p=>available(p)&&limitAllows(p,state.activeDay,draft().days[state.activeDay],old)&&(!q||name(p).toLocaleLowerCase().includes(q));
    const list=[...catalog()];
    if(mid==='sw')list.sort((a,b)=>Number(!a.brk)-Number(!b.brk));
    return group(tr('Страви','Dishes'),list.filter(allow))+
      group(tr('Продукти й доповнення','Foods and sides'),PRODUCTS.filter(p=>!p.recipe&&!p.season).filter(allow));
  }
  function refreshOptions(){
    const form=byId('dpChoose'),mid=form.elements.meal.value;
    search=form.elements.query.value.trim().toLocaleLowerCase();
    const select=form.elements.food,value=select.value;
    select.innerHTML='<option value="">'+tr('Оберіть страву або продукт','Choose a dish or food')+'</option>'+searchCatalog(mid,search,current?.old);
    if(Array.from(select.options).some(x=>x.value===value))select.value=value;
  }
  const gramsHtml=(p,g)=>g+' '+unit(p)+basis(p);
  function recipeHtml(recipe,portion,p){
    return '<details class="dp-recipe"><summary>'+tr('Рецепт і склад','Recipe and ingredients')+'</summary><p>'+
      tr('Вихід: ','Cooked yield: ')+recipe.yieldG+' '+tr('г','g')+' · '+tr('нижче: на вашу порцію','below: for your serving')+'</p>'+
      '<ul>'+Object.entries(recipe.parts).map(([id,g])=>{
        const q=ingredient(id)||grocery(id);return '<li>'+escape(q?name(q):id)+' · '+gramsHtml(q,fmtN(g*portion/recipe.yieldG))+'</li>';
      }).join('')+'</ul>'+(p.rc?'<p>'+escape(window.nutriLanguage==='en'?(window.NUTRI_EN?.[p.rc]||p.rc):p.rc)+'</p>':'')+
      '<small>'+tr('Значення орієнтовні: залежать від рецепта та фактичного виходу.','Values are estimates and depend on ingredients and cooked yield.')+'</small></details>';
  }
  function shopping(){
    const agg=new Map();
    const add=(id,g)=>agg.set(id,(agg.get(id)||0)+g);
    for(const day of draft().days)for(const r of idsOf(day)){
      const x=item(r);
      if(!x)continue;
      if(x.recipe){for(const [id,g] of Object.entries(x.recipe.parts))add(id,g*r.g/x.recipe.yieldG);}
      else add(r.id,r.g);
    }
    return [...agg].map(([id,g])=>[ingredient(id)||get(id),g]).filter(([p])=>p)
      .sort(([a],[b])=>name(a).localeCompare(name(b)));
  }
  function rerender(){render();saveLocal();}
  function editDay(day,msg=''){
    undo={draft:draft(),di:state.activeDay,day:copy(draft().days[state.activeDay])};
    draft().days[state.activeDay]=day;notice=msg;muted='';rerender();
  }
  let bound=false;
  function render(){
    const modes=byId('dpModes'), box=byId('dishPlanner');
    if(!modes||!box)return;
    if(!bound){bind();bound=true;}
    const enabled=activeMode(), professional=!enabled, reason=enabled?planBlock():'';
    const stateChanged=current&&current.draft!==draft();
    if(stateChanged&&byId('dpChooseDialog').open)byId('dpChooseDialog').close();
    document.body.dataset.mealPlanner=professional?'pro':draft().mode;
    modes.hidden=isClient()||state.ui.locked;
    box.hidden=professional;
    byId('dpShopping').hidden=professional;
    modes.querySelectorAll('[data-dp-mode]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.dpMode===draft().mode));
      b.textContent=tr(...titles[b.dataset.dpMode]);
    });
    const legacyNote=byId('dpLegacyNote');if(legacyNote)legacyNote.hidden=professional;
    if(professional)return;
    const di=state.activeDay, day=draft().days[di]||{}, t=calcTargets();
    if(reason){box.innerHTML='<p class="notice">'+escape(reason)+'</p>';byId('dpShopping').innerHTML='';return;}
    const picked=idsOf(day), tot=total(day);
    const signature=JSON.stringify([di,day,t.kcal,t.prot,t.fat,t.carb]);
    pending=muted===signature?[]:suggestions(day,di,t);
    const rejected=picked.filter(r=>!item(r)).length;
    box.innerHTML='<div class="dp-top"><div><h3>'+escape(DAY_NAMES[di])+' · '+tr('План зі страв','Dish plan')+'</h3><p class="hint">'+
      (draft().mode==='auto'?tr('Автоматично заповніть порожні прийоми. Вже обрані страви не зміняться.','Fill empty meals automatically. Your existing choices stay unchanged.'):
        tr('Оберіть, що хочете з’їсти. Підказки врахують баланс усього дня.','Choose what you want to eat. Suggestions consider the entire day.'))+
      '</p></div><div class="dp-actions"><button type="button" class="btn primary" data-dp="fill">'+tr('Доповнити день','Fill the day')+'</button>'+
      (draft().mode==='auto'?'<button type="button" class="btn" data-dp="week">'+tr('Доповнити тиждень','Fill the week')+'</button>':'')+
      '<button type="button" class="btn" data-dp="recipe">'+tr('Свій рецепт','My recipe')+'</button>'+
      '<button type="button" class="btn" data-dp="undo" '+(undo?.draft===draft()&&(undo.days||undo.di===di)?'':'disabled')+'>'+tr('Скасувати зміну','Undo change')+'</button></div></div>'+
      '<p class="hint" role="status">'+escape(notice)+'</p>'+
      (rejected?'<p class="notice">'+tr('Деякі позиції більше не відповідають обмеженням. Вони не враховані в підсумку та покупках.','Some items no longer match your restrictions. They are excluded from totals and shopping.')+'</p>':'')+
      '<div class="dp-meals">'+getPlan().map(m=>'<section class="dp-card"><div class="dp-heading"><h4>'+escape(window.nutriLanguage==='en'?(window.NUTRI_EN?.[m.name]||m.name):m.name)+'</h4><button class="btn" type="button" data-dp="pick" data-mid="'+m.id+'">'+tr('+ Страва','+ Dish')+'</button></div>'+
        (rows(day,m.id).length?rows(day,m.id).map((r,n)=>{
          const x=item(r),p=get(r.id);
          const attr=' data-mid="'+m.id+'" data-index="'+n+'" ';
          return '<div class="dp-row"><strong>'+escape(p?name(p):tr('Недоступна позиція','Unavailable item'))+'</strong>'+
            '<div class="dp-controls"><label>'+tr('Порція','Serving')+' <input aria-label="'+escape(tr('Порція: ','Serving: ')+(p?name(p):''))+'" type="number" inputmode="numeric" min="1" max="1500" data-dp="grams"'+attr+'value="'+r.g+'" '+(!x||r.lock?'disabled':'')+'> '+unit(p)+'</label>'+
            '<label><input type="checkbox" data-dp="lock"'+attr+(r.lock?'checked':'')+'> '+tr('Зафіксувати','Keep fixed')+'</label>'+
            '<button class="btn" type="button" data-dp="pick"'+attr+(r.lock?'disabled':'')+'>'+tr('Замінити','Replace')+'</button>'+
            '<button class="btn" type="button" data-dp="remove"'+attr+(r.lock?'disabled':'')+'>'+tr('Видалити','Remove')+'</button></div>'+
            (x?'<p class="hint">'+fmtN(x.tot.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(x.tot.p)+tr(' г · Ж ',' g · F ')+fmtN(x.tot.f)+tr(' г · В ',' g · C ')+fmtN(x.tot.cb)+tr(' г',' g')+'</p>':'<p class="hint">'+tr('Не враховано. Замініть або видаліть.','Not counted. Replace or remove.')+'</p>')+
            (x?.recipe?recipeHtml(x.recipe,r.g,x.p):'')+'</div>';
        }).join(''):'<p class="hint">'+tr('Нічого не додано','Nothing added')+'</p>')+'</section>').join('')+'</div>'+
      '<section class="dp-card dp-balance"><h4>'+tr('Баланс дня','Daily balance')+'</h4>'+
      nutrientHtml(tot,t)+
      (!tot.k?'<p class="hint">'+tr('Додайте першу страву, щоб побачити баланс.','Add your first dish to see the balance.')+'</p>':
       pending.length?'<h4>'+tr('Що можна змінити','Suggested changes')+'</h4><p class="hint">'+tr('Обирайте один варіант за раз. Це прогноз, а не зміна меню.','Choose one option at a time. This is a preview, not a change to your menu.')+'</p>'+
        '<ol class="dp-suggestions">'+pending.map((x,i)=>'<li><b>'+escape(x.label)+'</b> <span class="hint">· '+escape(getPlan().find(m=>m.id===x.mid).name)+'</span>'+
          '<p>'+tr('Після зміни: ','After the change: ')+fmtN(x.after.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(x.after.p)+tr(' г · Ж ',' g · F ')+fmtN(x.after.f)+tr(' г · В ',' g · C ')+fmtN(x.after.cb)+tr(' г',' g')+'</p>'+
          '<button type="button" class="btn" data-dp="apply" data-index="'+i+'">'+tr('Застосувати','Apply')+'</button></li>').join('')+'</ol><button type="button" class="btn" data-dp="dismiss">'+tr('Залишити як є','Leave as is')+'</button>':
        '<p class="hint">'+(muted===signature?tr('Меню залишено без змін.','Menu left unchanged.'):balanceStatus({...tot,c:tot.cb},t).cls==='ok'?tr('Нічого вирівнювати не потрібно.','No adjustment needed.'):tr('Немає доречного невеликого виправлення. Перегляньте порції або доповніть порожні прийоми.','No suitable small adjustment. Review portions or fill empty meals.'))+'</p>')+'</section>';
    const list=shopping();
    byId('dpShopping').innerHTML='<h3>'+tr('Покупки для плану зі страв','Dish-plan shopping')+'</h3>'+
      (list.length?'<ul class="dp-shopping">'+list.map(([p,g])=>'<li><span>'+escape(name(p))+'</span><b>'+gramsHtml(p,fmtN(g))+'</b></li>').join('')+'</ul><button class="btn" type="button" data-dp-copy>'+tr('Скопіювати список','Copy shopping list')+'</button>':
        '<p class="hint">'+tr('Список з’явиться, коли ви додасте страви.','Add dishes to populate the list.')+'</p>');
  }
  function openPicker(mid,n){
    const d=draft().days[state.activeDay], r=n>=0?rows(d,mid)[n]:null;
    if(r?.lock||(!r&&rows(d,mid).length>=14))return;
    const dialog=byId('dpChooseDialog'), form=byId('dpChoose');
    current={draft:draft(),di:state.activeDay,mid,n,old:r?.id};
    form.reset();form.elements.meal.value=mid;form.elements.query.value='';
    refreshOptions();byId('dpGramLabel').textContent=r?unit(get(r.id))+basis(get(r.id)):tr('г','g');
    if(r){form.elements.food.value=r.id;form.elements.grams.value=r.g;}
    else form.elements.grams.value='';
    dialog.showModal();form.elements.query.focus();
  }
  function redrawEditor(){
    const list=PRODUCTS.filter(p=>!p.recipe&&available(p));
    byId('dpIngredients').innerHTML=editor.map(([id,g],n)=>'<div class="dp-controls"><label>'+tr('Інгредієнт','Ingredient')+
      ' <select required data-ingredient="'+n+'"><option value="">'+tr('Оберіть продукт','Choose a food')+'</option>'+list.map(option).join('')+
      '</select></label><label>'+tr('Маса, г / мл','Amount, g / ml')+' <input required type="number" min="1" max="10000" inputmode="numeric" data-ingredient-grams="'+n+'" value="'+escape(g)+'"></label>'+
      '<button class="btn" type="button" data-dp-ingredient-remove="'+n+'">'+tr('Видалити','Remove')+'</button></div>').join('');
    byId('dpIngredients').querySelectorAll('select').forEach(el=>{el.value=editor[+el.dataset.ingredient][0];});
  }
  function readEditor(){return [...byId('dpIngredients').querySelectorAll('select')].map((el,n)=>[el.value,byId('dpIngredients').querySelector('[data-ingredient-grams="'+n+'"]').value]);}
  function bind(){
    byId('dpModes').addEventListener('click',e=>{
      const b=e.target.closest('[data-dp-mode]');
      if(!b||isClient()||!titles[b.dataset.dpMode])return;
      draft().mode=b.dataset.dpMode;notice='';rerender();
    });
    const box=byId('dishPlanner');
    box.addEventListener('click',e=>{
      const b=e.target.closest('button[data-dp]');if(!b||!activeMode()||planBlock())return;
      const {dp,mid}=b.dataset, n=+(b.dataset.index??-1), di=state.activeDay, day=draft().days[di]||{};
      if(dp==='pick'){openPicker(mid,n);return;}
      if(dp==='fill'){
        if(idsOf(day).some(r=>!item(r))){notice=tr('Спершу замініть недоступні позиції.','Replace unavailable items first.');render();return;}
        const result=autoFill(day,di,calcTargets());
        const msg=result.stopped?tr('Деякі прийоми залишились порожніми: не вистачає енергії або сумісних страв.','Some meals stay empty: insufficient energy room or compatible dishes.'):
          JSON.stringify(result.day)===JSON.stringify(day)?tr('Порожніх прийомів немає.','There are no empty meals.'):tr('Порожні прийоми доповнено. Ваш вибір не змінено.','Empty meals filled. Your choices are unchanged.');
        if(JSON.stringify(result.day)!==JSON.stringify(day))editDay(result.day,msg);
        else {notice=msg;render();}
      }
      if(dp==='week'){
        const source=copy(draft().days),t=calcTargets();
        let incomplete=0;
        for(const [idx,planned] of draft().days.entries()){
          if(idsOf(planned).some(r=>!item(r))){incomplete++;continue;}
          const result=autoFill(planned,idx,t);
          draft().days[idx]=result.day;
          if(result.stopped)incomplete++;
        }
        if(JSON.stringify(source)!==JSON.stringify(draft().days))undo={draft:draft(),days:source};
        notice=incomplete?tr('Не всі прийоми можна заповнити без порушення цілі або обмежень.','Some meals could not be filled within your goals or restrictions.')+
          ' '+tr('Перевірте дні: ','Review days: ')+incomplete:tr('Тиждень доповнено без зміни обраних страв.','Week filled without changing selected dishes.');
        muted='';rerender();
      }
      if(dp==='undo'&&undo?.draft===draft()&&(undo.days||undo.di===di)){
        if(undo.days)draft().days=undo.days;else draft().days[di]=undo.day;
        undo=null;notice='';muted='';rerender();
      }
      if(dp==='remove'&&rows(day,mid)[n]&&!rows(day,mid)[n].lock)editDay({...day,[mid]:rows(day,mid).filter((_,i)=>i!==n)});
      if(dp==='apply'&&pending[n]){
        const {mid,n:index,entries}=pending[n], list=rows(day,mid);
        if(index>=0&&list[index]?.lock)return;
        editDay({...day,[mid]:index<0?[...list,...entries]:[...list.slice(0,index),...entries,...list.slice(index+1)]},tr('Зміну застосовано.','Suggestion applied.'));
      }
      if(dp==='dismiss'){const t=calcTargets();muted=JSON.stringify([di,day,t.kcal,t.prot,t.fat,t.carb]);render();}
      if(dp==='recipe'){
        const form=byId('dpRecipeForm');form.reset();byId('dpRecipeError').textContent='';editor=[['','']];redrawEditor();
        byId('dpRecipeDialog').showModal();
      }
    });
    box.addEventListener('change',e=>{
      const b=e.target.closest('input[data-dp]');if(!b||!activeMode()||planBlock())return;
      const {dp,mid,index}=b.dataset, day=draft().days[state.activeDay], list=rows(day,mid), r=list[+index];if(!r)return;
      const g=Number(b.value);
      if(dp==='grams'){
        if(r.lock||!isGram(g)){b.value=r.g;return;}
        editDay({...day,[mid]:list.map((x,i)=>i===+index?{...r,g}:x)});
      }
      if(dp==='lock')editDay({...day,[mid]:list.map((x,i)=>i===+index?{...r,lock:b.checked}:x)});
    });
    const form=byId('dpChoose');
    form.elements.query.addEventListener('input',refreshOptions);
    form.elements.food.addEventListener('change',()=>{
      const p=get(form.elements.food.value);
      if(p)form.elements.grams.value=p.dish?250:cap(p,100);
      const label=byId('dpGramLabel');if(label)label.textContent=p?unit(p)+basis(p):tr('г','g');
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(!current||current.draft!==draft()||state.activeDay!==current.di||!activeMode()||planBlock())return;
      const {di,mid,n,old}=current, day=draft().days[di], list=rows(day,mid);
      const p=get(form.elements.food.value), g=Number(form.elements.grams.value);
      if(!available(p)||!isGram(g)||!limitAllows(p,di,day,old)||(n>=0&&(list[n]?.lock||list[n]?.id!==old))||(n<0&&list.length>=14))return;
      const row={id:p.i,g,lock:false};
      byId('dpChooseDialog').close();editDay({...day,[mid]:n<0?[...list,row]:[...list.slice(0,n),row,...list.slice(n+1)]});
    });
    byId('dpShopping').addEventListener('click',async e=>{
      if(!e.target.closest('[data-dp-copy]')||!activeMode()||planBlock())return;
      const b=e.target.closest('[data-dp-copy]'), list=shopping();
      try{
        await navigator.clipboard.writeText(list.map(([p,g])=>name(p)+' — '+gramsHtml(p,fmtN(g))).join('\n'));
        b.textContent=tr('Скопійовано','Copied');
      }catch{b.textContent=tr('Копіювання недоступне','Copy unavailable');}
    });
    byId('dpChooseCancel').onclick=()=>byId('dpChooseDialog').close();
    byId('dpRecipeCancel').onclick=()=>byId('dpRecipeDialog').close();
    byId('dpIngredientAdd').onclick=()=>{editor=readEditor();if(editor.length<20){editor.push(['','']);redrawEditor();}};
    byId('dpIngredients').addEventListener('click',e=>{
      const b=e.target.closest('[data-dp-ingredient-remove]');
      if(!b||editor.length<2)return;
      editor=readEditor();editor.splice(+b.dataset.dpIngredientRemove,1);redrawEditor();
    });
    byId('dpRecipeForm').addEventListener('submit',e=>{
      e.preventDefault();if(!activeMode()||planBlock())return;
      const form=e.currentTarget,n=plainText(form.elements.title.value,80),yieldG=Number(form.elements.yieldG.value),pairs=readEditor();
      if(!n||!isGram(yieldG,15000)||!pairs.length||pairs.some(([id,g])=>!available(ingredient(id))||!isGram(Number(g),10000))||draft().recipes.length>=50){
        byId('dpRecipeError').textContent=tr('Перевірте назву, вихід, інгредієнти й ліміт 50 рецептів.','Check the name, yield, ingredients and 50-recipe limit.');return;
      }
      const parts={};
      for(const [id,g] of pairs)parts[id]=(parts[id]||0)+Number(g);
      if(Object.values(parts).some(g=>!isGram(g,10000)))return;
      const recipe={i:'dr-'+newId().slice(0,34),n,dish:1,recipe:{parts,yieldG}};
      draft().recipes.push(recipe);
      byId('dpRecipeDialog').close();notice=tr('Рецепт збережено. Його можна вибрати під кнопкою «+ Страва».','Recipe saved. Find it under “+ Dish”.');rerender();
    });
  }
  return {sanitize,render,setMode:mode=>{draft().mode=mode;}};
})();
