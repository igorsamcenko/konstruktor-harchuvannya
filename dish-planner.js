/* Dish-first planner. This draft is independent of the issued/client plan. */
const dishPlanner = (() => {
  const tr=(uk,en)=>say(uk,en);
  const copy=value=>JSON.parse(JSON.stringify(value));
  const cleanId=x=>typeof x==='string'&&/^[\w-]{1,48}$/.test(x);
  const isGram=(n,max=1500)=>Number.isInteger(n)&&n>=1&&n<=max;
  const blank=()=>({mode:'dishes', simpleShopping:true, pantry:[], days:Array.from({length:7},()=>({})), recipes:[]});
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
    out.simpleShopping=raw.simpleShopping!==false;
    if(Array.isArray(raw.pantry))out.pantry=[...new Set(raw.pantry.filter(cleanId))].slice(0,350);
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
    if(!draft().simpleShopping)return fillVariants(day,di,t,false)[0];
    const normal=fillVariants(day,di,t,false)[0], actual=normal.tot;
    const working=fillVariants(day,di,t,true);
    const needFat=tot=>Math.max(0,Math.max(t.fatMin||0,0.20*tot.k/9)-tot.f);
    const shortage=(x,target)=>Math.max(0,target-x);
    const acceptable=working.find(x=>
      (!x.stopped||normal.stopped) &&
      Math.abs(x.tot.k-t.kcal)<=Math.abs(actual.k-t.kcal)+0.02*t.kcal &&
      shortage(x.tot.p,t.prot)<=shortage(actual.p,t.prot)+0.03*t.prot &&
      shortage(x.tot.fb,t.fib)<=shortage(actual.fb,t.fib)+2.5 &&
      needFat(x.tot)<=needFat(actual)+2 &&
      score(x.tot,t)<=score(actual,t)+0.018);
    return acceptable||normal;
  }
  function fillVariants(day,di,t,simplify){
    const plan=getPlan(), missing=plan.filter(m=>!rows(day,m.id).length);
    const initial=total(day);
    if(!missing.length)return [{day,tot:initial,stopped:false}];
    const existingCart=new Set(simplify?[...weeklyCart(di,day).keys(),...draft().pantry]:[]);
    let beam=[{day:copy(day),tot:initial,s:0,added:new Set()}], fraction=0;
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
        return items.every(Boolean)?[{list,tot:items.reduce((a,x)=>sum(a,x.tot),zero()),
          newKeys:simplify?list.flatMap((r,i)=>cartParts(r,items[i]).map(([id])=>id)).filter(id=>!existingCart.has(id)):[]}]:[];
      });
      for(const node of beam)for(const {list,tot,newKeys} of candidates){
        if(list.some(r=>!limitAllows(get(r.id),di,node.day)))continue;
        const after=sum(node.tot,tot);
        if(after.k>t.kcal*1.06)continue;
        const existing=idsOf(node.day);
        const count=list.reduce((n,r)=>n+existing.filter(x=>x.id===r.id).length,0);
        const repeats=draft().days[(di+6)%7]?.[m.id]?.some(x=>x.id===list[0].id)?0.012:0;
        const fit=score(after,t,Math.min(1,(initial.k+remaining*fraction)/t.kcal))+0.045*count+repeats+0.001*(list.length-1);
        const added=newKeys.length?new Set([...node.added,...newKeys]):node.added;
        // Small, bounded preference. A substantially better-balanced menu still wins.
        next.push({day:{...node.day,[m.id]:list},tot:after,added,s:fit+Math.min(10,added.size)*0.004});
      }
      if(!next.length){stopped=true;continue;}
      next.sort((a,b)=>a.s-b.s);
      beam=[...new Map(next.map(n=>[idsOf(n.day).map(x=>x.id+':'+x.g).join('/'),n])).values()].sort((a,b)=>a.s-b.s).slice(0,10);
    }
    return beam.map(({day,tot})=>({day,tot,stopped}));
  }
  const proposalLabel=(r,p)=>name(p)+' · '+r.g+' '+unit(p)+basis(p);
  function suggestions(day,di,t){
    const before=total(day), baseline=score(before,t);
    if(!before.k||balanceStatus({...before,c:before.cb},t).cls==='ok'||baseline<0.0003)return [];
    const groups=Array.from({length:5},()=>[]);
    const near=t.kcal*1.05, baseCart=weeklyCart(di,day);
    const changeFor=(removed,added)=>{
      const delta=new Map();
      for(const [id,g] of removed)delta.set(id,(delta.get(id)||0)-g);
      for(const [id,g] of added)delta.set(id,(delta.get(id)||0)+g);
      const output={added:[],removed:[],more:false};
      for(const [id,g] of delta){
        if(pantryHas(id))continue;
        const was=baseCart.get(id)||0, will=was+g;
        if(!was&&will>0.0001)output.added.push(id);
        if(was&&will<=0.0001)output.removed.push(id);
        if(was&&g>0.05)output.more=true;
      }
      return output;
    };
    const tryChange=(rank,mid,n,entries,label)=>{
      const meal=rows(day,mid), original=n>=0?item(meal[n]):null;
      if(n>=0&&(!original||meal[n].lock))return;
      const list=n<0?[...meal,...entries]:[...meal.slice(0,n),...entries,...meal.slice(n+1)];
      if(list.length>14)return;
      const options=entries.map(item);
      if(options.some(x=>!x))return;
      const delta=options.reduce((a,x)=>sum(a,x.tot),zero());
      const after=sum(original?sum(before,original.tot,-1):before,delta);
      if(after.k>Math.max(near,before.k)+0.001 || (before.k>near&&after.k>before.k+0.001))return;
      const improvement=baseline-score(after,t);
      if(improvement<Math.max(0.002,baseline*0.055))return;
      const cart=changeFor(n>=0?cartParts(meal[n],original):[],entries.flatMap((r,i)=>cartParts(r,options[i])));
      groups[rank].push({mid,n,entries,label,after,improvement,cart});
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
    const result=[], seen=new Set(), simplify=draft().simpleShopping;
    const value=x=>x.improvement-(simplify?Math.min(6,x.cart.added.length)*0.007:0);
    const order=(a,b)=>value(b)-value(a)||(simplify?a.cart.added.length-b.cart.added.length:0);
    // Keep the existing change hierarchy, but prioritize a materially useful option
    // using what is already available over a similar option with a longer list.
    if(simplify){
      const best=Math.max(...groups.flat().map(x=>x.improvement),0);
      const reuse=groups.flat().filter(x=>!x.cart.added.length&&x.improvement>=0.72*best).sort(order)[0];
      if(reuse){result.push(reuse);seen.add(reuse.mid+'|'+reuse.entries.map(r=>r.id).join('+')+'|'+reuse.n);}
    }
    for(const group of groups){
      group.sort(order);
      for(const x of group){
        const key=x.mid+'|'+x.entries.map(r=>r.id).join('+')+'|'+x.n;
        if(seen.has(key))continue;
        result.push(x);seen.add(key);break;
      }
      if(result.length===3)break;
    }
    return result;
  }
  let pending=[], undo=null, notice='', muted='', search='', current=null, editor=[], pantryOpen=false;
  const proposalSignature=(di,day,t)=>JSON.stringify([di,day,t.kcal,t.prot,t.fat,t.carb,draft().simpleShopping,draft().pantry]);
  const titles={auto:['Автоматичний','Automatic'],dishes:['Конструктор страв','Dish planner'],pro:['Професійний','Professional']};
  function nutrientHtml(tot,t){
    const g=target(t);
    return '<dl class="dp-macros">'+keys.map(k=>'<div><dt>'+tr(...names[k])+'</dt><dd><b>'+fmtN(tot[k])+'</b> / '+fmtN(g[k])+(k==='k'?tr(' ккал',' kcal'):' '+tr('г','g'))+'</dd></div>').join('')+'</dl>';
  }
  function option(p){return '<option value="'+escape(p.i)+'">'+escape(name(p))+'</option>';}
  const group=(label,ps)=>ps.length?'<optgroup label="'+escape(label)+'">'+ps.map(option).join('')+'</optgroup>':'';
  const searchKey=value=>value.normalize('NFKC').toLocaleLowerCase().replace(/['’ʼ]/g,'').trim();
  function searchCatalog(mid,q='',old=null){
    const words=q?q.split(/\s+/):[];
    const allow=p=>available(p)&&limitAllows(p,state.activeDay,draft().days[state.activeDay],old)
      &&words.every(w=>searchKey(name(p)+' '+p.n).includes(w));
    const list=[...catalog()];
    if(mid==='sw')list.sort((a,b)=>Number(!a.brk)-Number(!b.brk));
    return group(tr('Страви','Dishes'),list.filter(allow))+
      group(tr('Продукти й доповнення','Foods and sides'),PRODUCTS.filter(p=>!p.recipe&&!p.season).filter(allow));
  }
  function refreshOptions(){
    const form=byId('dpChoose'),mid=form.elements.meal.value;
    search=searchKey(form.elements.query.value);
    const select=form.elements.food,value=select.value;
    select.innerHTML='<option value="">'+tr('Оберіть страву або продукт','Choose a dish or food')+'</option>'+searchCatalog(mid,search,current?.old);
    if(Array.from(select.options).some(x=>x.value===value))select.value=value;
    const box=byId('dpSearchMatches');
    box.hidden=!search;
    const matches=Array.from(select.options).filter(o=>o.value).sort((a,b)=>{
      const rank=o=>searchKey(o.text)===search?0:searchKey(o.text).split(/\s+/).some(x=>x.startsWith(search))?1:2;
      return rank(a)-rank(b)||a.text.localeCompare(b.text);
    });
    byId('dpSearchCount').textContent=!search?'':matches.length?
      tr('Знайдено: ','Matches: ')+matches.length+(matches.length>8?tr(' · показано 8, звузьте пошук або відкрийте список',' · showing 8; refine the search or open the list'):''):
      tr('Нічого не знайдено серед доступних страв і продуктів.','No matches among available dishes and ingredients.');
    byId('dpSearchList').innerHTML=!search?'':matches.slice(0,8).map(o=>
      '<button class="btn" type="button" data-dp-match="'+escape(o.value)+'">'+escape(o.text)+'</button>').join('');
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
  // Purchase keys are exact ingredient IDs: raw, dry and cooked amounts must not be merged.
  const cartParts=(r,x)=>!x?[]:x.recipe?
    Object.entries(x.recipe.parts).map(([id,g])=>[id,g*r.g/x.recipe.yieldG]):[[r.id,r.g]];
  function weeklyCart(index=-1,override={}){
    const agg=new Map();
    for(const [di,planned] of draft().days.entries())for(const r of idsOf(di===index?override:planned)){
      for(const [id,g] of cartParts(r,item(r)))agg.set(id,(agg.get(id)||0)+g);
    }
    return agg;
  }
  const pantryHas=id=>draft().pantry.includes(id);
  function shopping(){
    return [...weeklyCart()].map(([id,g])=>[ingredient(id)||get(id),g]).filter(([p])=>p)
      .sort(([a],[b])=>name(a).localeCompare(name(b)));
  }
  const cartText=n=>n===0?tr('0 нових позицій','0 new shopping items'):
    '+'+n+tr(' до списку покупок',' new shopping '+(n===1?'item':'items'));
  function cartBadge(change){
    const {added,removed,more}=change;
    return '<p class="dp-cart-impact" data-cart-added="'+added.length+'"><b>'+cartText(added.length)+'</b>'+
      (added.length?' · '+escape(added.map(id=>name(ingredient(id)||get(id))).join(', ')):'')+
      (removed.length?' · −'+removed.length+tr(' зі списку',' from list'):'')+
      (more?'<small>'+tr('Кількість уже запланованих продуктів може зрости.','You may need more of items already on the list.')+'</small>':'')+'</p>';
  }
  // Additive completion for a filled day. Never change an existing row to make the math fit.
  function topUpOptions(day,di,t){
    const before=total(day), gap=t.kcal-before.k;
    const empty=[null,null];
    if(!before.k||gap<50||idsOf(day).some(r=>!item(r)))return empty;
    const planned=weeklyCart(di,day), stocked=new Set([...planned.keys(),...draft().pantry]);
    const goal=target(t);
    // These are planning tolerances, not medical limits. Never materially increase
    // a macro that was already over its target before opening the preview.
    const allowed={k:t.kcal+Math.min(35,t.kcal*0.01)};
    for(const key of ['p','f','cb']){
      const slack=Math.max(1,Math.min(key==='cb'?12:5,goal[key]*0.05));
      allowed[key]=before[key]>=goal[key]?before[key]+1.5:goal[key]+slack;
    }
    const within=x=>['k','p','f','cb'].every(k=>x[k]<=allowed[k]+1e-7);
    const rank=x=>{
      const d=k=>Math.max(0,goal[k]-x.tot[k])/Math.max(1,goal[k]);
      const energy=Math.abs(x.tot.k-t.kcal)/Math.max(1,gap);
      const fatMin=Math.max(t.fatMin||0,0.2*x.tot.k/9);
      return 2.4*energy**2+3.3*d('p')**2+1.25*d('f')**2+0.65*d('cb')**2+0.45*d('fb')**2+
        0.7*(Math.max(0,fatMin-x.tot.f)/Math.max(1,t.fat))**2+0.006*x.list.length;
    };
    const mids=getPlan().filter(m=>m.id!=='sw'&&rows(day,m.id).length<14);
    if(!mids.length)return empty;
    const common=[...presets,'p20','f03','f04','f05','f06','f07','f08','f19','f21','f29','c10','c14','c25'];
    const ids=[...new Set([...idsOf(day).map(r=>r.id),...stocked,...common])];
    const picks=[];
    for(const id of ids){
      const p=get(id);
      if(!p||!available(p)||(!p.recipe&&(p.c==='sweet'||p.manualOnly||p.season))||!limitAllows(p,di,day))continue;
      const sample=item({id,g:100});
      if(!sample||sample.tot.k<20)continue;
      const need=cartParts({id,g:100},sample).map(([key])=>key).filter(key=>!stocked.has(key));
      if(need.length>1)continue;
      const [usualMin,usualMax]=rawBounds(p);
      const sliced=p.u&&(p.un==='скиб.'||p.un==='шт.')&&p.c==='carb';
      const hi=p.oil?Math.min(15,usualMax):p.c==='fat'&&p.k>=400?Math.min(45,usualMax):
        sliced?Math.min(3*p.u,usualMax):p.dish?Math.min(420,usualMax):p.dry?Math.min(100,usualMax):Math.min(240,usualMax);
      const lo=p.oil?5:Math.min(hi,usualMin);
      const fits={k:allowed.k-before.k,p:allowed.p-before.p,f:allowed.f-before.f,cb:allowed.cb-before.cb};
      const byMacro=Math.min(hi,...['k','p','f','cb'].map(k=>sample.tot[k]>0?100*fits[k]/sample.tot[k]:Infinity));
      if(byMacro<lo)continue;
      const step=p.oil?1:5;
      const portions=new Set([lo,...[0.32,0.55,0.77,1].map(x=>Math.floor(byMacro*x/step)*step)]);
      for(let g of portions){
        if(p.u&&p.iw)g=snapUnitGrams(p,g,lo,hi);
        if(!isGram(g)||g<lo||g>hi)continue;
        const n=sum(zero(),sample.tot,g/100);
        if(n.k<18||!within(sum(before,n)))continue;
        picks.push({row:{id,g,lock:false},p,n,needs:need[0]||null});
      }
    }
    if(!picks.length)return empty;
    // Search small bundles with and without a single new ingredient. Preserve a
    // separate frontier for no-purchase candidates so the other branch cannot crowd it out.
    const start={tot:before,list:[],newKey:null};
    let beam=[start];
    const best=[null,null];
    const keyOf=x=>x.list.map(a=>a.row.id+':'+a.row.g).sort().join('|');
    for(let depth=1;depth<=(gap>=750?4:gap>=420?3:2);depth++){
      const next=[new Map(),new Map()];
      for(const node of beam)for(const p of picks){
        if(node.list.some(q=>q.row.id===p.row.id||(q.p.oil&&p.p.oil)))continue;
        if(node.newKey&&p.needs&&node.newKey!==p.needs)continue;
        const tot=sum(node.tot,p.n);
        if(!within(tot))continue;
        const x={tot,list:[...node.list,p],newKey:node.newKey||p.needs};
        const branch=Number(!!x.newKey), key=keyOf(x);
        if(next[branch].has(key))continue;
        x.s=rank(x);
        next[branch].set(key,x);
      }
      beam=[];
      for(let i=0;i<2;i++){
        const ranked=[...next[i].values()].sort((a,b)=>a.s-b.s);
        const winner=ranked[0];
        if(winner&&winner.tot.k-before.k>=Math.min(60,gap*0.32)&&(!best[i]||winner.s<best[i].s))best[i]=winner;
        beam.push(...ranked.slice(0,30));
      }
      if(!beam.length)break;
    }
    return best.map(x=>{
      if(!x)return null;
      const order=['d','l','s1','s2','b'];
      const meals=mids.slice().sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
      const room=new Map(meals.map(m=>[m.id,14-rows(day,m.id).length]));
      const plannedAdds=[];
      for(const a of x.list.slice().sort((a,b)=>b.n.k-a.n.k)){
        const main=(a.p.dish&&!a.p.brk&&a.p.meal!=='s'&&a.p.meal!=='b')||a.p.oil||a.p.raw||a.p.dry;
        const preferred=main?['d','l','b']:['s1','s2','b','d','l'];
        const savory=m=>[...rows(day,m.id),...plannedAdds.filter(e=>e.mid===m.id).map(e=>e.row)].some(r=>{
          const p=get(r.id);return p&&(['c01','c02','c03','c10','c11'].includes(p.i)||
            p.raw||p.c==='veg'||(p.dish&&!p.brk&&p.meal!=='s'&&p.meal!=='b'));
        });
        const penalty=m=>(a.p.oil&&!savory(m)?2:0)+(gap>=420&&plannedAdds.some(e=>e.mid===m.id)?1:0)
          +0.1*(preferred.indexOf(m.id)<0?5:preferred.indexOf(m.id));
        const targetMeal=meals.filter(m=>room.get(m.id)>0).sort((a,b)=>penalty(a)-penalty(b))[0];
        if(!targetMeal)return null;
        room.set(targetMeal.id,room.get(targetMeal.id)-1);
        plannedAdds.push({mid:targetMeal.id,row:a.row,p:a.p});
      }
      return {entries:plannedAdds,after:x.tot,added:x.newKey?[x.newKey]:[],removed:[],
        more:x.list.some(a=>cartParts(a.row,item(a.row)).some(([k])=>planned.has(k)&&!pantryHas(k)))};
    });
  }
  let topUp=null;
  function topUpKey(di,day,t){
    // Any changed draft/target, restriction or weekly shopping context invalidates the preview.
    return JSON.stringify([proposalSignature(di,day,t),t.fib,t.fatMin,calcTargets().calcW,state.profile.diet,
      state.settings.strict,state.settings.powder,[...activeExcludedSet()].sort(),mealIds(),[...weeklyCart(di,day).keys()].sort()]);
  }
  function topUpHtml(di,day,t,tot){
    if(!tot.k)return '';
    const gap=t.kcal-tot.k, valid=topUp?.store===draft()&&topUp.key===topUpKey(di,day,t);
    if(gap<50&&!valid)return '<p class="hint">'+tr('Калорії добирати не потрібно.','No energy top-up needed.')+'</p>';
    return '<div class="dp-topup"><div class="dp-heading"><p class="hint">'+tr('До цілі: ','To target: ')+Math.max(0,Math.round(gap))+tr(' ккал',' kcal')+'</p>'+
      '<button type="button" class="btn primary" data-dp="topup" aria-expanded="'+valid+'" aria-controls="dpTopUpOptions">'+tr('Добрати до цілі','Top up to target')+'</button></div>'+
      '<div id="dpTopUpOptions" '+(valid?'':'hidden')+'>'+
      (valid?'<p class="hint">'+tr('Дві альтернативи. Уже внесені порції не зміняться. Обери лише один варіант.','Two alternatives. Existing servings stay unchanged. Choose at most one.')+'</p><div class="dp-topup-grid">'+
        topUp.options.map((x,i)=>{
          const title=i?tr('З однією новою покупкою','One new shopping item'):tr('З того, що вже є','Use what you already have');
          if(!x)return '<article class="dp-card"><h5>'+title+'</h5><p class="hint">'+tr('Доречного варіанта не знайдено.','No suitable option found.')+'</p></article>';
          const rest=Math.round(t.kcal-x.after.k);
          return '<article class="dp-card" data-dp-topup="'+i+'"><h5>'+title+'</h5><ul>'+
            x.entries.map(({mid,row,p})=>'<li><b>'+escape(name(p))+' · '+gramsHtml(p,row.g)+'</b> <small>· '+
              escape(getPlan().find(m=>m.id===mid).name)+(p.oil?tr(' · до страви',' · add to food'):'')+'</small></li>').join('')+
            '</ul>'+cartBadge(x)+'<p><b>'+tr('Після додавання','After adding')+'</b></p>'+nutrientHtml(x.after,t)+
            '<p class="hint">'+(rest>0?tr('Ще залишиться: ','Still short by: ')+rest+tr(' ккал',' kcal'):
              rest<0?tr('На ','By ')+(-rest)+tr(' ккал вище орієнтира',' kcal above target'):tr('На цілі за калоріями','On the energy target'))+'</p>'+
            '<button type="button" class="btn primary" data-dp="topup-apply" data-index="'+i+'">'+tr('Додати цей варіант','Add this option')+'</button></article>';
        }).join('')+'</div>':'')+'</div></div>';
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
    const signature=proposalSignature(di,day,t);
    pending=muted===signature?[]:suggestions(day,di,t);
    const rejected=picked.filter(r=>!item(r)).length;
    box.innerHTML='<div class="dp-top"><div><h3>'+escape(DAY_NAMES[di])+' · '+tr('План зі страв','Dish plan')+'</h3><p class="hint">'+
      (draft().mode==='auto'?tr('Автоматично заповніть порожні прийоми. Вже обрані страви не зміняться.','Fill empty meals automatically. Your existing choices stay unchanged.'):
        tr('Оберіть, що хочете з’їсти. Підказки врахують баланс усього дня.','Choose what you want to eat. Suggestions consider the entire day.'))+
      '</p></div><div class="dp-actions"><button type="button" class="btn primary" data-dp="fill">'+tr('Доповнити день','Fill the day')+'</button>'+
      (draft().mode==='auto'?'<button type="button" class="btn" data-dp="week">'+tr('Доповнити тиждень','Fill the week')+'</button>':'')+
      '<button type="button" class="btn" data-dp="recipe">'+tr('Свій рецепт','My recipe')+'</button>'+
      '<button type="button" class="btn" data-dp="undo" '+(undo?.draft===draft()&&(undo.days||undo.di===di)?'':'disabled')+'>'+tr('Скасувати зміну','Undo change')+'</button></div></div>'+
      '<label class="dp-simple"><input type="checkbox" data-dp="simple" '+(draft().simpleShopping?'checked':'')+'> <b>'+tr('Прості покупки','Simple shopping')+'</b> <small>'+
        tr('Перевага продуктам, які вже є вдома або в меню.','Prefer ingredients already at home or in the plan.')+' <a href="#step4">'+tr('Що є вдома','What I have')+'</a></small></label>'+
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
      nutrientHtml(tot,t)+topUpHtml(di,day,t,tot)+
      (!tot.k?'<p class="hint">'+tr('Додайте першу страву, щоб побачити баланс.','Add your first dish to see the balance.')+'</p>':
       pending.length?'<h4>'+tr('Що можна змінити','Suggested changes')+'</h4><p class="hint">'+tr('Обирайте один варіант за раз. Це прогноз, а не зміна меню.','Choose one option at a time. This is a preview, not a change to your menu.')+'</p>'+
        '<ol class="dp-suggestions">'+pending.map((x,i)=>'<li><b>'+escape(x.label)+'</b> <span class="hint">· '+escape(getPlan().find(m=>m.id===x.mid).name)+'</span>'+
          '<p>'+tr('Після зміни: ','After the change: ')+fmtN(x.after.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(x.after.p)+tr(' г · Ж ',' g · F ')+fmtN(x.after.f)+tr(' г · В ',' g · C ')+fmtN(x.after.cb)+tr(' г',' g')+'</p>'+
          cartBadge(x.cart)+'<button type="button" class="btn" data-dp="apply" data-index="'+i+'">'+tr('Застосувати','Apply')+'</button></li>').join('')+'</ol><button type="button" class="btn" data-dp="dismiss">'+tr('Залишити як є','Leave as is')+'</button>':
        '<p class="hint">'+(muted===signature?tr('Меню залишено без змін.','Menu left unchanged.'):balanceStatus({...tot,c:tot.cb},t).cls==='ok'?tr('Нічого вирівнювати не потрібно.','No adjustment needed.'):tr('Немає доречного невеликого виправлення. Перегляньте порції або доповніть порожні прийоми.','No suitable small adjustment. Review portions or fill empty meals.'))+'</p>')+'</section>';
    const list=shopping(), buy=list.filter(([p])=>!pantryHas(p.i));
    const pantry=draft().pantry.map(ingredient).filter(Boolean);
    byId('dpShopping').innerHTML='<h3>'+tr('Покупки для плану зі страв','Dish-plan shopping')+'</h3>'+
      '<p class="hint">'+tr('Потрібно купити: ','To buy: ')+buy.length+' / '+list.length+tr(' позицій плану',' planned items')+'</p>'+
      (list.length?'<ul class="dp-shopping">'+list.map(([p,g])=>'<li><label><input type="checkbox" data-dp-stock="'+escape(p.i)+'"'+(pantryHas(p.i)?' checked':'')+
        '> <span>'+escape(name(p))+'</span></label><b>'+gramsHtml(p,fmtN(g))+'</b></li>').join('')+'</ul>'+
        '<button class="btn" type="button" data-dp-copy '+(buy.length?'':'disabled')+'>'+tr('Скопіювати, що купити','Copy items to buy')+'</button>':
        '<p class="hint">'+tr('Список з’явиться, коли ви додасте страви.','Add dishes to populate the list.')+'</p>')+
      '<details class="dp-pantry" '+(pantryOpen?'open':'')+'><summary>'+tr('Що є вдома','What I have at home')+' · '+pantry.length+'</summary>'+
        '<p class="hint">'+tr('Познач продукт, якщо його вистачає на план. Залишки в грамах не відстежуються.','Mark an item if you have enough for the plan. Stock amounts are not tracked.')+'</p>'+
        '<form class="dp-controls" id="dpStockForm"><label>'+tr('Знайти продукт','Find an ingredient')+' <input type="search" name="query"></label>'+
        '<label>'+tr('Є вдома','In stock')+' <select name="food" aria-label="'+tr('Продукт є вдома','Ingredient in stock')+'" required></select></label>'+
        '<button type="submit" class="btn">'+tr('Додати','Add')+'</button></form>'+
        '<ul class="dp-shopping">'+pantry.map(p=>'<li><span>'+escape(name(p))+'</span><button class="btn" type="button" data-dp-stock-remove="'+escape(p.i)+'">'+tr('Прибрати','Remove')+'</button></li>').join('')+'</ul></details>';
    const sb=byId('dpShopping'), sf=sb.querySelector('#dpStockForm');
    if(sf){
      const refresh=()=>{
        const q=sf.elements.query.value.trim().toLocaleLowerCase(), ls=sf.elements.food,value=ls.value;
        const options=[...PRODUCTS.filter(p=>!p.recipe),...Object.values(RECIPE_PANTRY)]
          .filter(p=>!pantryHas(p.i)&&(!q||name(p).toLocaleLowerCase().includes(q)))
          .sort((a,b)=>name(a).localeCompare(name(b)));
        ls.innerHTML='<option value="">'+tr('Оберіть зі списку','Choose from the list')+'</option>'+
          options.map(p=>'<option value="'+escape(p.i)+'">'+escape(name(p)+basis(p))+'</option>').join('');
        if(options.some(p=>p.i===value))ls.value=value;
      };
      sf.elements.query.addEventListener('input',refresh);
      sb.querySelector('details').addEventListener('toggle',e=>{if(e.target.isConnected)pantryOpen=e.target.open;});
      refresh();
    }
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
      if(dp==='topup'){
        const t=calcTargets(),key=topUpKey(di,day,t);
        topUp=topUp?.store===draft()&&topUp.key===key?null:{store:draft(),key,options:topUpOptions(day,di,t)};
        render();box.querySelector('[data-dp=topup]')?.focus();return;
      }
      if(dp==='topup-apply'&&topUp?.store===draft()&&topUp.key===topUpKey(di,day,calcTargets())){
        const option=topUp.options[n];
        if(!option)return;
        const updated={...day};
        for(const {mid,row} of option.entries)updated[mid]=[...rows(updated,mid),row];
        topUp=null;editDay(updated,tr('Доповнення додано. Початкові порції не змінено.','Added. Original servings were not changed.'));
        box.querySelector('.dp-balance')?.scrollIntoView({block:'nearest'});
        return;
      }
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
      if(dp==='dismiss'){const t=calcTargets();muted=proposalSignature(di,day,t);render();}
      if(dp==='recipe'){
        const form=byId('dpRecipeForm');form.reset();byId('dpRecipeError').textContent='';editor=[['','']];redrawEditor();
        byId('dpRecipeDialog').showModal();
      }
    });
    box.addEventListener('change',e=>{
      const b=e.target.closest('input[data-dp]');if(!b||!activeMode()||planBlock())return;
      if(b.dataset.dp==='simple'){draft().simpleShopping=b.checked;rerender();byId('dishPlanner').querySelector('[data-dp=simple]')?.focus();return;}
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
    form.elements.query.addEventListener('search',refreshOptions);
    const matches=byId('dpSearchList');
    function selectMatch(b){
      if(!b||!Array.from(form.elements.food.options).some(o=>o.value===b.dataset.dpMatch))return;
      form.elements.food.value=b.dataset.dpMatch;
      form.elements.food.dispatchEvent(new Event('change'));
      form.elements.grams.focus();
    }
    matches.addEventListener('click',e=>selectMatch(e.target.closest('[data-dp-match]')));
    form.elements.query.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();selectMatch(matches.querySelector('[data-dp-match]'));}
    });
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
    function markStock(id,checked){
      if(!ingredient(id)||!activeMode()||planBlock())return;
      const stock=new Set(draft().pantry);
      if(checked&&stock.size<350)stock.add(id);else if(!checked)stock.delete(id);
      draft().pantry=[...stock];rerender();
    }
    const shop=byId('dpShopping');
    shop.addEventListener('submit',e=>{
      if(e.target.id!=='dpStockForm')return;
      e.preventDefault();pantryOpen=true;markStock(e.target.elements.food.value,true);
      shop.querySelector('#dpStockForm [name=query]')?.focus();
    });
    shop.addEventListener('change',e=>{
      if(!e.target.matches('[data-dp-stock]'))return;
      markStock(e.target.dataset.dpStock,e.target.checked);
      [...shop.querySelectorAll('[data-dp-stock]')].find(x=>x.dataset.dpStock===e.target.dataset.dpStock)?.focus();
    });
    shop.addEventListener('click',async e=>{
      if(!activeMode()||planBlock())return;
      const rem=e.target.closest('[data-dp-stock-remove]');
      if(rem){pantryOpen=true;markStock(rem.dataset.dpStockRemove,false);return;}
      const b=e.target.closest('[data-dp-copy]'), list=shopping().filter(([p])=>!pantryHas(p.i));
      if(!b||!list.length)return;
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
