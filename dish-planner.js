/* Dish-first planner. This draft is independent of the issued/client plan. */
const dishPlanner = (() => {
  const tr=(uk,en)=>say(uk,en);
  const copy=value=>JSON.parse(JSON.stringify(value));
  const cleanId=x=>typeof x==='string'&&/^[\w-]{1,48}$/.test(x);
  const isGram=(n,max=1500)=>Number.isInteger(n)&&n>=1&&n<=max;
  const blank=()=>({mode:'dishes', autoTreat:true, simpleShopping:true, pantryMode:'prefer', amounts:{}, period:1, pantry:[], recent:[], favorites:[], avoid:[], skipped:[], eaten:{}, extras:[], logWeek:null, issued:false, basis:null, days:Array.from({length:7},()=>({})), recipes:[]});
  const keys=['k','p','f','cb','fb'];
  const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
  const sum=(a,b,s=1)=>Object.fromEntries(keys.map(k=>[k,a[k]+b[k]*s]));
  const fmtN=n=>Math.round(n*10)/10;
  const names={k:['Калорії','Calories'],p:['Білки','Protein'],f:['Жири','Fat'],cb:['Вуглеводи','Carbs'],fb:['Клітковина','Fiber']};
  const name=p=>p.en?tr(p.n,p.en):pickerProductName(p);
  const unit=p=>p?.ml?tr('мл','ml'):tr('г','g');
  const basis=p=>p?.raw?tr(' сирої ваги',' raw'):p?.dry?tr(' сухої ваги',' dry'):p?.dish&&!p?.ml?tr(' готової страви',' cooked'):'';
  const draft=()=>state.dishDraft??(state.dishDraft=blank());
  const mealIds=()=>getPlan().map(m=>m.id);
  const escape=esc=>escHtml(esc);
  const quick=[
    ['dp-coffee-milk','Кава з молоком (50 мл на чашку)','Coffee with milk (50 ml per cup)',220,{dpcoffee:170,d05:50},'manual'],
    ['dp-cappuccino','Капучино без цукру (орієнтовно)','Unsweetened cappuccino (estimate)',180,{dpcoffee:45,d05:135},'manual'],
    ['dp-latte','Лате без цукру (орієнтовно)','Unsweetened latte (estimate)',250,{dpcoffee:50,d05:200},'manual'],
    ['dp-tea-sugar','Чай із цукром (5 г на чашку)','Tea with sugar (5 g per cup)',205,{dptea:200,sugar:5},'manual'],
    ['dp-porridge-milk','Вівсяна каша на молоці','Milk oatmeal',240,{c04:50,d05:200},'b'],
    ['dp-cheese-sandwich','Канапка із сиром','Cheese sandwich',100,{c13:70,f13:30},'s'],
    ['dp-sausage-sandwich','Канапка з вареною ковбасою','Bologna sandwich',120,{c13:70,dpsausage:50},'s'],
    ['dp-eggs','Яєчня (попередній рецепт)','Fried eggs (prior recipe)',105,{p18:110,f02:5},'legacy'],
    ['dp-eggs-whole','Яєчня','Fried eggs',110,{p18:110,f02:5},'b'],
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
    ['dp-potato','Картопля з салатом і сочевицею','Potatoes with salad and lentils',490,{c11:200,vp07:180,v02:110,f02:8},'d'],
    // v78: страви без молока, яєць, глютену, горіхів і (де можна) сої, з продуктів, які вже є в базі.
    ['dp-buck-banana','Гречана каша з бананом','Buckwheat porridge with banana',260,{c01:60,r02:100},'b'],
    ['dp-rice-apple','Рисова каша на воді з яблуком','Rice porridge with apple',285,{c02:55,r01:120},'b'],
    ['dp-millet-apple','Пшоняна каша на воді з яблуком','Millet porridge with apple',285,{c07:55,r01:120},'b'],
    ['dp-tofu-scramble','Скрембл із тофу й томатами','Tofu scramble with tomatoes',240,{vp13:150,v02:100,f02:5},'b'],
    ['dp-hummus-veg','Хумус з овочами й кукурудзою','Hummus with vegetables and corn',360,{vp11:80,v01:100,v02:80,c16:100},'s'],
    ['dp-apple-seeds','Яблуко з гарбузовим насінням','Apple with pumpkin seeds',170,{r01:150,f09:20},'s'],
    ['dp-chickpea-salad','Нут з огірком і томатом','Chickpeas with cucumber and tomato',310,{vp08:150,v01:80,v02:80},'s'],
    ['dp-banana-orange','Банан і апельсин','Banana and orange',250,{r02:100,r03:150},'s'],
    ['dp-tofu-buck','Тофу з гречкою та овочами','Tofu with buckwheat and vegetables',550,{vp13:180,c01:70,v08:80,v02:100,f02:8},'l'],
    ['dp-tvp-rice','Соєвий текстурат з рисом і овочами','Textured soy with rice and vegetables',450,{vp14:50,c02:65,v08:80,v34:20,f02:8},'d'],
    ['dp-chickpea-stew','Нут тушкований з овочами та рисом','Chickpea and vegetable stew with rice',560,{vp08:200,c02:60,v02:120,v08:60,f02:8},'d'],
    ['dp-lentil-salad','Салат із сочевиці з овочами','Lentil salad with vegetables',315,{vp07:150,v02:80,v01:80,f02:5},'s'],
    ['dp-pea-mash','Горохове пюре з морквою та огірком','Pea mash with carrot and cucumber',380,{vp10:200,v08:80,v01:100},'d'],
    ['dp-pea-shake','Коктейль із горохового протеїну з бананом (на 250 мл води)','Pea protein shake with banana (250 ml water)',380,{vp12:30,r02:100},'s'],
    // v79: прості страви з продуктів бази (сира вага м'яса й риби, суха вага круп; вихід — орієнтовна вага готової страви).
    ['dp-buck-mush','Гречка з печерицями й цибулею','Buckwheat with mushrooms and onion',360,{c01:70,v12:150,v20:40,f02:8},'l'],
    ['dp-liver-onion','Печінка куряча з цибулею і гречкою','Chicken liver with onion and buckwheat',350,{p08:150,v20:60,c01:60,f02:8},'d'],
    ['dp-herring-potato','Оселедець з вареною картоплею і цибулею','Herring with boiled potatoes and onion',325,{p23:80,c11:220,v20:20,f02:5},'d'],
    ['dp-mackerel-potato','Скумбрія запечена з печеною картоплею й огірком','Baked mackerel with baked potatoes and cucumber',450,{p14:150,c31:200,v01:100},'d'],
    ['dp-turkey-bulgur','Індичка з булгуром і овочами','Turkey with bulgur and vegetables',460,{p02:150,c05:60,v07:80,v02:80,f02:8},'l'],
    ['dp-pasta-cheese','Макарони з сиром','Pasta with cheese',255,{c10:80,f13:30,f27:5},'l'],
    ['dp-rice-veg','Рис з овочами','Rice with vegetables',410,{c02:70,v36:200,f02:8},'l'],
    ['dp-cabbage-stew','Капуста тушкована з морквою','Braised cabbage with carrot',330,{v03:300,v08:60,v34:20,f02:10},'d'],
    ['dp-chicken-rice','Курка з рисом і овочами','Chicken with rice and vegetables',510,{p01:180,c02:70,v36:150,f02:8},'l'],
    ['dp-pork-buck','Свинина з гречкою та огірком','Pork with buckwheat and cucumber',420,{p05:150,c01:70,v01:100,f02:6},'d'],
    ['dp-beef-potato','Яловичина тушкована з картоплею й морквою','Braised beef with potatoes and carrot',450,{p03:150,c11:220,v08:60,v20:40,f02:6},'l'],
    ['dp-hake-rice','Хек з рисом і помідорами','Hake with rice and tomatoes',455,{p09:180,c02:65,v02:120,f02:6},'d'],
    ['dp-cod-broccoli','Тріска з броколі та картоплею','Cod with broccoli and potatoes',455,{p11:180,v04:150,c11:150,f01:6},'d'],
    ['dp-turkey-pasta','Макарони з індичим фаршем у томаті','Pasta with turkey mince in tomato',480,{p34:130,c10:70,v41:150,v20:30,f02:6},'l'],
    ['dp-chicken-salad','Салат з куркою й овочами','Chicken and vegetable salad',380,{p01:130,v10:60,v02:100,v01:100,f01:10},'l'],
    ['dp-tuna-pasta','Паста з тунцем і помідорами чері','Pasta with tuna and cherry tomatoes',400,{c10:70,p15:100,v39:100,f01:8},'l'],
    ['dp-shrimp-rice','Креветки з рисом і овочами','Shrimp with rice and vegetables',480,{p45:150,c02:65,v36:150,f02:6},'d'],
    ['dp-carp-potato','Короп запечений з картоплею і салатом','Baked carp with potatoes and salad',450,{p24:180,c31:200,v18:100},'d'],
    ['dp-trout-buck','Форель з гречкою та огірком','Trout with buckwheat and cucumber',410,{p44:150,c01:60,v01:100},'d'],
    ['dp-omelet-cheese','Омлет із сиром','Cheese omelette',180,{p18:110,d05:50,f13:20,f02:5},'b'],
    ['dp-boiled-eggs','Яйця варені з хлібом і огірком','Boiled eggs with bread and cucumber',245,{p18:110,c13:35,v01:100},'b'],
    ['dp-cottage-berry','Кисломолочний сир з ягодами й медом','Cottage cheese with berries and honey',260,{p20:150,r33:100,s06:10},'b'],
    ['dp-buck-milk','Гречана каша на молоці','Buckwheat porridge with milk',300,{c01:50,d05:200},'b'],
    ['dp-semolina','Манна каша на молоці','Semolina porridge with milk',290,{c23:40,d05:250},'b'],
    ['dp-kefir-banana','Кефір з бананом','Kefir with banana',350,{d01:250,r02:100},'s'],
    ['dp-ham-sandwich','Бутерброд з курячою шинкою й помідором','Chicken ham and tomato sandwich',105,{c13:35,p35:40,v02:30},'s'],
    ['dp-brynza-sandwich','Бутерброд з бринзою й огірком','Brynza and cucumber sandwich',105,{c13:35,f23:30,v01:40},'s'],
    ['dp-salmon-sandwich','Бутерброд з лососем і крем-сиром','Salmon and cream cheese sandwich',80,{c13:35,p42:30,dpcream:15},'s'],
    ['dp-apple-walnut','Яблуко з волоськими горіхами','Apple with walnuts',165,{r01:150,f04:15},'s'],
    ['dp-yogurt-berries','Йогурт натуральний з ягодами','Natural yoghurt with berries',260,{d03:180,r33:80},'s']
  ].map(([i,n,en,yieldG,parts,meal])=>({i,n,en,dish:1,ml:meal==='manual',recipe:{yieldG,parts},meal}));
  const presets=['p21','p01','p02','p09','p18','d02','d03','d01','c11','c13','c01','c02','c04','r01','r02','r03','v01','v02','v08','f01','f02','f13','vp07','vp09','vp10'];
  const makeParts=parts=>Object.fromEntries(Object.entries(parts).filter(([id,g])=>cleanId(id)&&isGram(g,10000)).slice(0,20));
  function sanitize(raw){
    const out=blank();
    if(!raw||typeof raw!=='object')return out;
    if(['auto','dishes','pro'].includes(raw.mode))out.mode=raw.mode;
    out.simpleShopping=raw.simpleShopping!==false;
    // Since v89 the treat is added by default; an explicit «off» stays off.
    out.autoTreat=raw.autoTreat!==false;
    out.stockChanged=raw.stockChanged===true;
    if(Object.hasOwn(pantryModes,raw.pantryMode))out.pantryMode=raw.pantryMode;
    if(Array.isArray(raw.pantry))out.pantry=[...new Set(raw.pantry.filter(cleanId))].slice(0,1000);
    out.issued=raw.issued===true;
    if([1,3,7].includes(raw.period))out.period=raw.period;
    for(const id of out.pantry){
      const g=raw.amounts?.[id];
      if(Number.isSafeInteger(g)&&g>0&&g<=1000000)out.amounts[id]=g;
    }
    if(Number.isFinite(raw.basis?.kcal)&&raw.basis.kcal>=500&&raw.basis.kcal<=10000&&Number.isFinite(raw.basis?.prot)&&raw.basis.prot>0&&raw.basis.prot<=600)
      out.basis={kcal:Math.round(raw.basis.kcal),prot:Math.round(raw.basis.prot),
        ...(Number.isFinite(raw.basis.sw)&&raw.basis.sw>=0&&raw.basis.sw<=0.5?{sw:Math.round(raw.basis.sw*100)/100}:{})};
    out.recent=Array.isArray(raw.recent)?[...new Set(raw.recent.filter(cleanId))].slice(0,24):[];
    out.skipped=Array.isArray(raw.skipped)?raw.skipped.filter(cleanId).slice(0,8):[];
    out.avoid=Array.isArray(raw.avoid)?[...new Set(raw.avoid.filter(cleanId))].slice(0,120):[];
    out.favorites=Array.isArray(raw.favorites)?[...new Set(raw.favorites.filter(cleanId))].slice(0,100):[];
    if(Number.isInteger(raw.logWeek)){
      out.logWeek=raw.logWeek;
      const validTotals=t=>t&&keys.every(k=>Number.isFinite(t[k])&&t[k]>=0&&t[k]<=100000);
      for(const [k,t] of Object.entries(raw.eaten||{}))
        if(/^[0-6]:(b|l|d|s1|s2|sw)$/.test(k)&&validTotals(t))out.eaten[k]=Object.fromEntries(keys.map(key=>[key,t[key]]));
      out.extras=(Array.isArray(raw.extras)?raw.extras:[]).slice(0,500).filter(r=>Number.isInteger(r?.di)&&r.di>=0&&r.di<7&&cleanId(r.id)&&isGram(r.g));
    }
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
  const quickById=new Map(quick.map(p=>[p.i,p]));
  function get(id){return prodById(id)||quickById.get(id)||draft().recipes.find(p=>p.i===id);}
  function ingredient(id){return prodById(id)||RECIPE_PANTRY[id];}
  function recipeFor(row,p){return row.parts?{parts:row.parts,yieldG:row.yieldG}:p.recipe;}
  function available(p,recipe=p?.recipe){
    if(!p||p.i==null)return false;
    const ex=activeExcludedSet(), addOn=!p.dish;
    const check=q=>q&&dietAllows(q)&&foodAllowed(q,ex)&&!(state.settings.strict&&(q.i?.startsWith('dr-')||q.estimate))&&!(q.i==='vp12'&&!state.settings.powder);
    if((!p.i.startsWith('dp-')&&!p.i.startsWith('dr-')&&!check(p)) || (p.season&&addOn))return false;
    if((p.i.startsWith('dp-')||p.i.startsWith('dr-'))&&(ex.has(p.i)||(state.settings.strict&&p.i.startsWith('dr-'))))return false;
    const active=(state.settings.activePresets||[]).filter(t=>t!=='vegetarian');
    return !recipe||Object.keys(recipe.parts).every(id=>{
      const q=ingredient(id);
      return q&&!q.recipe&&check(q)&&!q.excludes?.some(tag=>active.includes(tag));
    });
  }
  const isIssued=()=>state.ui.locked&&draft().issued===true;
  const activeMode=()=>isIssued()||(!isClient()&&!state.ui.locked&&draft().mode!=='pro');
  const canEdit=()=>activeMode()&&!isIssued();
  const log=()=>{const d=draft(), w=monday();if(d.logWeek!==w){d.eaten={};d.extras=[];d.logWeek=w;}return d;};
  const logged=(di,mid)=>log().eaten[di+':'+mid];
  function actual(di){
    const d=log(), eaten=Object.entries(d.eaten).filter(([key])=>key.startsWith(di+':'));
    const extras=d.extras.filter(x=>x.di===di).map(item).filter(Boolean);
    const tot=[...eaten.map(([,v])=>v),...extras.map(x=>x.tot)].reduce((a,b)=>sum(a,b),zero());
    return {...tot,c:tot.cb,count:eaten.length+extras.length};
  }
  function diary(){
    return draft().days.map((d,di)=>{const tot=total(d);return {plan:{...tot,c:tot.cb},actual:actual(di)};});
  }
  const isDone=(di,mid)=>!!logged(di,mid);
  /* Шаблон тижня Пн–Нд: день, що вже минув і нічого не записано, — це наступний такий день.
     Наприклад, у неділю понеділок означає завтра, а не минулий понеділок. */
  function slotDay(di){
    const today=weekday(), used=actual(di).count>0;
    return monday()+di+(di<today&&!used?7:0);
  }
  const mandatory=()=>getPlan().filter(m=>['b','l','d'].includes(m.id));
  const readyToBalance=(day,t)=>total(day).k>=0.75*t.kcal||
    (total(day).k>=0.6*t.kcal&&mandatory().every(m=>rows(day,m.id).length));
  function initialize(){
    if(!canEdit()||planBlock()||Object.values(draft().days[state.activeDay]).some(list=>list.length))return;
    const t=calcTargets();
    if(draft().days.every(d=>!idsOf(d).length))draft().basis=basisOf(t);
    draft().stockChanged=false;
    if(draft().period>1&&draft().days.every(d=>!idsOf(d).length)){buildDays(scope(),false,t);return;}
    const goal=planTargets({},state.activeDay,t);
    let filled=autoFill({},state.activeDay,goal), day;
    try{
      if(filled.stopped&&onlyHome()){
        relaxMeals=true;
        const retry=autoFill({},state.activeDay,goal);
        if(!retry.stopped||idsOf(retry.day).length>idsOf(filled.day).length)filled=retry;
      }
      day=addVegetables(tuneServings(shareMainPlate(filled.day,state.activeDay,goal),{},state.activeDay,goal),state.activeDay,goal);
    }finally{relaxMeals=false;}
    draft().days[state.activeDay]=withTreat(day,state.activeDay,t);
  }
  function inactiveMeals(next){
    if(!canEdit())return [];
    const ids=new Set(next);const names={b:'Сніданок',l:'Обід',d:'Вечеря',s1:'Перекус 1',s2:'Перекус 2',sw:'Смаколик'};
    return Object.keys(names).filter(id=>!ids.has(id)&&draft().days.some(d=>rows(d,id).length)).map(id=>names[id]);
  }
  function transferInactive(next){
    const ids=new Set(next);
    const proposed=copy(draft().days);
    for(const [di,d] of proposed.entries()){
      for(const [mid,list] of Object.entries(d)){
        if(ids.has(mid)||!list.length)continue;
        if(isDone(di,mid))return false;
        const order=mid==='s2'?['s1','d','l','b']:mid==='s1'?['b','l','d']:['s1','s2','d','l','b'];
        for(const r of list){
          const into=order.find(id=>ids.has(id)&&!isDone(di,id)&&rows(d,id).length<14);
          if(!into)return false;
          d[into]=[...rows(d,into),r];
        }
        d[mid]=[];
      }
    }
    draft().days=proposed;undo=null;topUp=null;return true;
  }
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
  // A tuna salad and a tuna pasta share the same weekly tuna allowance.
  function cappedFoods(p,parts=p?.recipe?.parts){
    const caps=p?.maxPerWeek?[p]:[];
    if(parts)for(const id of Object.keys(parts)){
      const q=ingredient(id);
      if(q?.maxPerWeek)caps.push(q);
    }
    return caps;
  }
  const limitAllows=(p,di,day,old,parts)=>{
    if(!p)return false;
    if(old===p.i)return true;
    return cappedFoods(p,parts).every(q=>{
      let count=0;
      for(let i=0;i<7;i++){
        let replacing=i===di&&!!old;
        for(const r of idsOf(di===i?day:draft().days[i])){
          if(replacing&&r.id===old){replacing=false;continue;}
          if(r.id===q.i||(r.parts||get(r.id)?.recipe?.parts)?.[q.i])count++;
        }
      }
      return count<q.maxPerWeek;
    });
  };
  const catalog=()=>[...PRODUCTS.filter(p=>p.recipe),...quick.filter(p=>p.meal!=='legacy'),...draft().recipes].filter(p=>available(p));
  // Оцінки активного часу для домашніх рецептів. Час у духовці не враховано.
  const minutes=new Map();
  for(const [n,ids] of [
    [5,'dp-banana dp-apple dp-kefir-banana dp-yogurt-berries dp-apple-seeds dp-apple-walnut dp-banana-orange dp-fruit-toast dp-cottage-berry dp-salmon-sandwich dp-brynza-sandwich dp-cheese-sandwich dp-sausage-sandwich dp-ham-sandwich dp-pea-shake'],
    [10,'m19 m30 m31 dp-eggs-whole dp-omelet-cheese dp-boiled-eggs dp-tofu-scramble dp-toast dp-porridge-milk dp-oats dp-oats-water dp-yogurtberry dp-buck-banana dp-millet-apple dp-rice-apple dp-buck-milk dp-semolina dp-hummus-veg dp-chickpea-salad dp-lentil-toast dp-lentil-salad dp-herring-potato dp-pasta-cheese dp-tuna-pasta dp-rice-veg dp-beans dp-potato'],
    [15,'m20 m21 m35 dp-chicken-salad dp-chicken-rice dp-buck dp-turkey-bulgur dp-hake-rice dp-hake dp-cod-broccoli dp-lentil dp-tofu-buck dp-tvp-rice dp-shrimp-rice dp-trout-buck dp-buck-mush dp-turkey-pasta dp-chickpea-stew dp-pea-mash'],
    [20,'m08 m10 m11 m13 m15 m16 m22 m23 m24 m25 m27 m29 m34 m36 dp-pork-buck dp-liver-onion dp-cabbage-stew dp-carp-potato dp-mackerel-potato dp-beef-potato'],
    [30,'m01 m02 m06 m09 m12 m14 m17 m18 m26 m28 m33 m37 m38']
  ])for(const id of ids.split(' '))minutes.set(id,n);
  const activeTime=p=>minutes.get(p.i)??(p.recipe?40:p.raw||p.dry||p.i==='c11'?10:p.i==='p18'?5:2);
  const premium=new Set(['p42','p44','p45','p14','p24','p11','r33','v39','dpcream']);
  const everyday=new Set('m01 m08 m10 m11 m19 m21 m23 m24 m25 m26 m27 m28 m34 m35 dp-boiled-eggs dp-eggs-whole dp-toast dp-oats dp-porridge-milk dp-chicken-rice dp-buck dp-hake-rice dp-kefir-banana dp-apple dp-banana'.split(' '));
  const coldLunch=new Set('m16 m30 m31 dp-chicken-salad dp-hummus-veg dp-lentil-salad dp-chickpea-salad dp-lentil-toast dp-ham-sandwich dp-brynza-sandwich dp-salmon-sandwich dp-cheese-sandwich dp-herring-potato dp-boiled-eggs'.split(' '));
  const sweetDishes=new Set('m05 m08 m14 m15 m22 dp-apple dp-banana dp-apple-seeds dp-banana-orange dp-cottage-berry dp-porridge-milk dp-oats-water dp-fruit-toast dp-oats dp-yogurtberry dp-buck-banana dp-rice-apple dp-millet-apple dp-pea-shake dp-buck-milk dp-semolina dp-kefir-banana dp-apple-walnut dp-yogurt-berries'.split(' '));
  const partsOf=p=>p.recipe?Object.keys(p.recipe.parts):[p.i];
  const inBudget=p=>!state.settings.budget||!partsOf(p).some(id=>premium.has(id)&&!planningStock().includes(id));
  const avoided=id=>draft().avoid?.includes(id);
  const liked=id=>draft().favorites?.includes(id);
  const mainSlot=mid=>mid==='l'||mid==='d';
  function fitsMeal(p,mid){
    if(!p||p.meal==='manual'||avoided(p.i)||!inBudget(p)||!stockAllows(p))return false;
    if(!p.recipe)return true;
    if(mid==='b')return p.meal==='b'||!!p.brk||p.i.startsWith('dr-');
    if(mid.startsWith('s'))return p.meal==='s'||['m08','m15','m21','m22'].includes(p.i)||p.i.startsWith('dr-');
    if(mid==='l'&&state.settings.cold)return coldLunch.has(p.i);
    return mainSlot(mid)&&!p.brk&&p.meal!=='s'&&p.meal!=='b'&&!sweetDishes.has(p.i)&&!sweetMain(p);
  }
  function autoFoods(mid){
    if(mid==='sw')return []; // Portions for treats are chosen separately, after the main meals.
    const pool=catalog().filter(p=>fitsMeal(p,mid));
    if(!state.settings.quick)return pool;
    const fast=pool.filter(p=>activeTime(p)<=15);
    return fast.length?fast:pool;
  }
  // Спільна перевірка після додавання гарніру, заміни або зміни порцій.
  const mealLimit=(mid,t)=>{
    const max=mid.startsWith('s')?Math.min(480,Math.max(380,Math.round(t.kcal*.13))):mainMass(t);
    return state.settings.foodVolume==='compact'?Math.round(max*.82):max;
  };
  const sweetFood=p=>sweetDishes.has(p.i)||p.c==='fruit'||p.c==='sweet'||p.recipe&&sweetMain(p);
  const savoryFood=p=>p.raw||p.oil||p.c==='veg'||p.recipe&&!sweetFood(p)&&p.meal!=='manual'||
    ['p18','c11','c13','c25','c26','f13','vp07','vp08','vp09','vp11','vp13','vp14'].includes(p.i);
  function plateFits(mid,list,t){
    if(mid==='sw')return true;
    if(list.length>14||countMass(list)>mealLimit(mid,t)||mealClash(list))return false;
    const ps=list.map(r=>get(r.id)).filter(p=>p&&!p.ml);
    if(ps.some(sweetFood)&&ps.some(savoryFood))return false;
    if(ps.filter(p=>p.recipe&&p.dish&&!p.brk).length>1)return false;
    if(ps.filter(p=>sideStarch(p)).length>1)return false;
    if(ps.some(p=>p.recipe)&&ps.some(p=>p.c==='fruit'&&!p.recipe&&ps.some(q=>q.recipe?.parts[p.i])))return false;
    if(ps.some(p=>p.recipe)&&ps.some(p=>p.dry&&!p.recipe&&p.i!=='vp14'))return false;
    if(mid.startsWith('s')&&ps.some(p=>p.raw||p.oil||p.i==='c11'||p.dry&&p.i!=='c04'))return false;
    if(ps.some(p=>p.oil)&&ps.some(p=>['d08','d09'].includes(p.i)))return false;
    if(ps.some(p=>p.oil)&&!ps.some(p=>!p.oil&&savoryFood(p)))return false;
    return true;
  }
  // Prefer meat or fish with a side over a large serving of cutlets alone.
  const needsSide=new Set(['m10','m26','m28','m34','m35','m36']);
  const plateCost=list=>list.length===1&&needsSide.has(list[0].id)?.07:0;
  function preference(p){
    const keys=partsOf(p);
    const familiar=everyday.has(p.i)?-.012:0;
    const rare=state.profile.diet==='omnivore'&&keys.some(k=>['vp14','vp13','vp12'].includes(k))?.12:0;
    const cost=state.settings.budget?keys.reduce((s,id)=>s+(planningStock().includes(id)?0:
      ['p03','p05','p02','p15','p23','p34','p35','f23','f04'].includes(id)?.014:.002),0):0;
    // Поза сезоном продукти дорожчі й гірші на смак: невеликий штраф за кожен такий складник.
    const offSeason=keys.reduce((n,id)=>{const q=ingredient(id)||PRODUCTS.find(x=>x.i===id);return n+(q&&!planningStock().includes(id)&&!inSeason(q)?.04:0);},0);
    return (liked(p.i)?-.065:draft().skipped?.includes(p.i)?.055:0)+(keys.some(liked)?-.009:0)+familiar+rare+cost+offSeason+
      (state.settings.quick?activeTime(p)*.002:0);
  }

  // Menu variety defaults, not medical limits. Grams use the same basis as recipe parts.
  // Count a substantial serving once per meal. Small recipe ingredients still use the gram budget.
  const varietyRules=new Map();
  function varietyGroup(ids,limit,portion,meals,uk,en){
    const rule={limit,portion,meals,uk,en};
    for(const id of ids.split(' '))varietyRules.set(id,rule);
  }
  varietyGroup('p18',165,40,1,'Яйця','Eggs');
  varietyGroup('p15',150,40,1,'Тунець','Tuna');
  varietyGroup('p01 p07 p37',330,90,1,'Курятина','Chicken');
  varietyGroup('p02 p34',330,90,1,'Індичка','Turkey');
  varietyGroup('p03 p04 p33',310,90,1,'Яловичина','Beef');
  varietyGroup('p20 p21 p39 d06 d21',300,90,2,'Кисломолочний сир','Cottage cheese');
  varietyGroup('d02 d03 d17 d20',450,100,2,'Йогурт','Yogurt');
  varietyGroup('f13 f23 f24 f25 f26 f28 f29 dpgouda dpedam dpcheddar dpparm',90,25,2,'Сир','Cheese');
  varietyGroup('c13 c25 c26 dpwhitebread dpbaguette',180,30,2,'Хліб','Bread');
  varietyGroup('f04 f05 f06 f07 f08 f09 f11 f19 f21 f31 f32 f33',55,15,2,'Горіхи та насіння','Nuts and seeds');
  varietyGroup('f01 f02',40,Infinity,0,'Олія','Oil');
  varietyGroup('c02 c03 c29',180,35,2,'Рис сухий','Dry rice');
  varietyGroup('c10 c30 c35',180,35,2,'Макарони сухі','Dry pasta');
  varietyGroup('c11 c31 c34',600,130,2,'Картопля','Potatoes');
  varietyGroup('rice',450,100,2,'Рис варений','Cooked rice');
  varietyGroup('buck',450,100,2,'Гречка варена','Cooked buckwheat');
  varietyGroup('dppasta',450,100,2,'Макарони варені','Cooked pasta');
  for(const p of PRODUCTS){
    if(p.recipe||varietyRules.has(p.i))continue;
    let limits;
    if(p.c==='protein'&&/^p\d/.test(p.i)&&p.i!=='p19')limits=[Math.min(330,(p.gb?.[1]??300)+30),90,1];
    else if(p.c==='carb'&&p.dry)limits=[180,35,2];
    else if(p.c==='fruit')limits=p.k>150?[80,25,2]:[400,80,2];
    else if(p.i.startsWith('vp')&&!p.dry)limits=[400,90,2];
    if(limits)varietyRules.set(p.i,{limit:limits[0],portion:limits[1],meals:limits[2],product:p});
  }
  function mealLoad(parts){
    const load=new Map();
    for(const [id,g] of parts){
      const rule=varietyRules.get(id);
      if(rule)load.set(rule,(load.get(rule)||0)+g);
    }
    return load;
  }
  function dailyLoad(day,except){
    const totals=new Map();
    for(const mid of mealIds()){
      if(mid===except||!rows(day,mid).length)continue;
      for(const [rule,g] of mealLoad(requirements(rows(day,mid)))){
        const sum=totals.get(rule)||{g:0,n:0};
        sum.g+=g;
        if(g>=rule.portion)sum.n++;
        totals.set(rule,sum);
      }
    }
    return totals;
  }
  /* «Лише з наявного»: якщо інакше прийом лишається порожнім, той самий продукт може бути ще в одному прийомі.
     Це вмикається лише на час складання такого дня. Добова межа в грамах не змінюється. */
  let relaxMeals=false;
  const mealsAllowed=rule=>rule.meals+(relaxMeals&&rule.meals?1:0);
  function fitsDay(other,meal){
    for(const [rule,g] of meal){
      const used=other.get(rule);
      if(g+(used?.g||0)>rule.limit+1e-6||g>=rule.portion&&(used?.n||0)>=mealsAllowed(rule))return false;
    }
    return true;
  }
  const fitsDaily=(day,mid,list)=>fitsDay(dailyLoad(day,mid),mealLoad(requirements(list)));
  function varietyIssues(day){
    const issues=[];
    for(const [rule,{g,n}] of dailyLoad(day)){
      const allowed=rule.meals+(onlyHome()&&rule.meals?1:0);
      if(g<=rule.limit+1e-6&&n<=allowed)continue;
      const label=rule.product?name(rule.product):tr(rule.uk,rule.en);
      const amount=rule===varietyRules.get('p18')?fmtN(g/55)+tr(' шт.',' eggs'):Math.round(g)+tr(' г',' g');
      issues.push(label+' · '+amount+tr(' за день',' today')+(n>allowed?tr(' у ',' in ')+n+tr(' прийомах',' meals'):''));
    }
    return issues;
  }

  const typical={s01:25,s02:25,s45:25,s12:20,s06:15,s18:20,s19:20,s17:20,s24:15,s08:30,s23:30,s13:30,s20:40,s03:30,s04:30,s05:30,s07:30,'dp-eggs-whole':110,f13:30,c13:70,c25:70,c26:70,f03:10,f27:10,f01:10,f02:10,p18:55,r02:120,d01:250,dpcoffee:200,dptea:200,'dp-coffee-milk':220,'dp-cappuccino':180,'dp-latte':250,'dp-tea-sugar':205,dpgouda:30,dpedam:30,dpcheddar:30,dpparm:20,dpcream:25,dpsausage:50,dpsalami:35,dpham:50,dpbacon:30,dpketchup:15,dpmustard:10,dpsoysauce:10,dpwhitebread:35,dpbaguette:35,dpfries:100,rice:150,buck:150,dppasta:150,d02:170,d03:170,p20:150,p21:150};
  const autoCaps={p15:150,'dp-cheese-sandwich':150,'dp-sausage-sandwich':160,'dp-ham-sandwich':210,'dp-salmon-sandwich':160,'dp-brynza-sandwich':190,d08:60,d09:50,'dp-eggs-whole':165,f13:40,c13:105,c25:105,c26:105,f03:15,f27:15,f01:15,f02:15,p18:165,r02:150,d01:300,d02:250,d03:250,p20:200,p21:200,vp07:200,vp09:200};

  const MAIN_MASS=650;
  /* Для дуже високої норми (набір маси, великі навантаження) основний прийом може бути більшим, але не понад 1100 г. */
  const mainMass=t=>Math.round(Math.max(MAIN_MASS,Math.min(1100,(t?.kcal||0)*0.25)));
  /* Кулінарна сумісність: страва з тістом, картоплею, крупою чи локшиною вже є гарніром,
     тож до неї не додаємо картоплю, а хліб — лише до супу. Дві такі страви в одному прийомі не поєднуємо. */
  const STARCH=new Set(['flour','potato','noodle']);
  const starchCache=new Map();
  function starchyDish(p){
    if(!p?.recipe?.parts)return false;
    if(starchCache.has(p.i))return starchCache.get(p.i);
    const e=Object.entries(p.recipe.parts), all=e.reduce((a,[,g])=>a+g,0);
    const st=e.filter(([k])=>STARCH.has(k)||ingredient(k)?.c==='carb').reduce((a,[,g])=>a+g,0);
    const v=all>0&&st/all>=0.1;starchCache.set(p.i,v);return v;
  }
  // Сметана пасує до страв із тіста чи картоплі (вареники, деруни, пельмені, млинці), а не до круп чи соєвого текстурату.
  const doughDish=p=>!!p?.recipe?.parts&&Object.entries(p.recipe.parts).some(([k,g])=>['flour','potato','c11'].includes(k)&&g/Object.values(p.recipe.parts).reduce((a,b)=>a+b,0)>=0.1);
  const soupDish=p=>/борщ|юшка|суп|капусняк/i.test(p?.n||'');
  const sideStarch=p=>!!p&&!p.recipe&&(p.c==='carb'||/картопл|хліб|батон|рис|гречк|макарон|булгур|кус-кус/i.test(p.n||''));
  function mealClash(list){
    const ps=list.map(r=>get(r.id)).filter(Boolean), dishes=ps.filter(starchyDish);
    if(dishes.length>1)return true;
    if(!dishes.length)return false;
    const soup=dishes.some(soupDish);
    return ps.some(p=>sideStarch(p)&&!(soup&&/хліб|батон/i.test(p.n||'')));
  }
  const sweetMain=p=>/вареник.*(виш|ягід)|млинець.*(солод|ягід)|cherry dumpling/i.test(p.n||'');
  const suggestedCap=p=>Math.min(rawBounds(p)[1],autoCaps[p.i]??(p.c==='fat'&&p.k>480?45:p.dish?650:rawBounds(p)[1]));
  const defaultServing=p=>typical[p.i]??(p.dish?250:Math.max(rawBounds(p)[0],Math.min(suggestedCap(p),100)));
  const cap=(p,g)=>Math.max(1,Math.min(p.dish?650:rawBounds(p)[1],g));
  // У великих раціонах збільшуємо саму страву, не подвоюючи гарнір.
  function servingLimit(p,mid,t){
    const base=suggestedCap(p);
    // A larger bowl of porridge avoids packing a high-energy breakfast with extra sides.
    if(mid==='b'&&t?.kcal>2800&&['dp-oats','dp-oats-water','dp-porridge-milk','dp-buck-milk'].includes(p.i))
      return Math.max(base,Math.min(480,Math.round(t.kcal/38)*5));
    if(autoCaps[p.i]||!p.recipe||!mainSlot(mid)||p.ml||p.i.startsWith('dr-'))return base;
    return Math.max(base,Math.min(t.kcal>3500?650:500,Math.round((t.kcal-1200)/12)*5));
  }
  function recommendedGrams(p,kcal,mid,t){
    const v=item({id:p.i,g:100})?.tot.k||0;
    if(!v)return 0;
    // На низькій нормі перекус малий: порція страви може бути від 50 г (пів канапки), інакше перекус удвічі більший за свою частку.
    const lo=p.dish?(mid?.startsWith('s')&&t?.kcal<1600?50:100):rawBounds(p)[0];
    const hi=p.c==='veg'&&!p.dish?Math.min(suggestedCap(p),p.i==='v08'?120:180):servingLimit(p,mid,t);
    let g=Math.min(hi,cap(p,Math.max(lo,Math.round((100*kcal/v)/5)*5)));
    if(p.i==='dp-eggs-whole')g=55*Math.min(3,Math.max(1,Math.round(g/55)));
    else if(!p.dish&&p.u)g=snapUnitGrams(p,g,Math.min(hi,lo),hi);
    return g;
  }
  const target=t=>({k:t.kcal,p:t.prot,f:t.fat,cb:t.carb,fb:t.fib});
  function score(a,t,fill=1){
    const goal=target(t);
    const dd=(key,min,max)=>{const q=a[key]-goal[key]*fill; return (q<min?q-min:q>max?q-max:0)/Math.max(1,goal[key]);};
    // У веганському меню білок найдефіцитніший, тож мінімум жирів рахуємо пропорційно вже складеній частині дня,
    // щоб знежирені білкові страви (бобові, гороховий протеїн) не програвали на початку дня.
    const fatFloor=Math.max((t.fatMin||0)*(state.profile.diet==='vegan'?fill:1),0.2*a.k/9)*0.95;
    return 11*dd('k',-0.04*t.kcal,0.04*t.kcal)**2
      +5*dd('p',-0.05*t.prot,Math.max(0,(2.2*(t.calcW||0)-t.prot)*fill))**2
      +3*(Math.max(0,fatFloor-a.f,a.f-0.35*a.k/9)/Math.max(1,t.fat))**2
      +1.4*dd('cb',-0.1*t.carb,0.1*t.carb)**2+0.65*dd('fb',-0.12*t.fib,Infinity)**2;
  }
  const ingredientFamily=id=>['f13','dpgouda','dpedam','dpcheddar','dpparm','p20','p21','p39','d06','d21','dpcream'].includes(id)?'cheese':
    ['vp07','c17'].includes(id)?'lentils':(['c13','c25','c26','dpwhitebread','dpbaguette'].includes(id)?'bread':id);
  function meaningfulKeys(r,x=item(r)){
    if(!x)return [];
    const ingredients=cartParts(r,x);
    return [...new Set(ingredients.filter(([id,g])=>!x.recipe||g>=Math.max(12,r.g*0.10))
      .filter(([id])=>{const q=ingredient(id);return q&&!q.oil&&!['v20','v22','sugar','dpcoffee','dptea'].includes(id);})
      .map(([id])=>ingredientFamily(id)))];
  }
  const usedKeys=rs=>new Set(rs.flatMap(r=>meaningfulKeys(r)));
  const duplicates=(candidate,used)=>candidate.reduce((n,k)=>n+Number(used.has(k)),0);
  // Вода в протеїновому коктейлі не займає місця тарілки: рахуємо лише банан і порошок.
  const solidShare=p=>p?.i==='dp-pea-shake'?Object.values(p.recipe.parts).reduce((a,b)=>a+b,0)/p.recipe.yieldG:1;
  const countMass=l=>l.reduce((s,r)=>{const p=get(r.id);return s+(p?.ml?0:r.g*solidShare(p));},0);
  const mealOptions={
    b:[[['p18',110],['c13',70],['v02',100]],[['p18',55],['c13',70],['v01',100]],
       [['d02',170],['c04',45],['r02',120]],[['d03',170],['c04',45],['r01',150]],
       [['vp11',75],['c13',70],['v02',100]],[['vp13',120],['c13',70],['v02',100]],
       [['dp-oats-water',250],['vp07',100]],[['c11',150],['p18',110],['v02',100]]],
    s:[[['d02',170],['r02',120]],[['p21',150],['r01',150]],[['d03',170],['r01',150]],
       [['r02',120],['f04',20]],[['c13',35],['vp11',60]],[['p18',55],['r01',150]]],
    main:[[['c11',230],['p01',145],['v02',100]],[['c01',70],['p02',140],['v08',90]],
          [['c02',65],['p09',150],['v08',90]],[['c02',65],['vp09',140],['v02',100]],
          [['c11',230],['vp13',145],['v01',100]],[['c01',70],['vp07',160],['v08',90]],
          [['c13',70],['p18',110],['v02',100]],[['c11',160],['p02',145],['v01',100]]],
    cold:[[['c13',70],['p18',110],['v02',100]],[['c13',70],['vp11',100],['v01',100]],
          [['c13',70],['p21',150],['v02',100]],[['c11',160],['vp09',140],['v01',100]]]
  };
  function mealEnergy(day,mid){return rows(day,mid).reduce((a,r)=>{const x=item(r);return x?sum(a,x.tot):a;},zero());}
  /* Норми, під які складено меню. Порції зі страв мають фіксовані грами, тому після
     зміни цілі, ваги чи темпу меню потрібно перерахувати, інакше лишається старий раціон. */
  const treatShare=()=>Math.round((getPlan().find(m=>m.id==='sw')?.share||0)*100)/100;
  const basisOf=t=>({kcal:Math.round(t.kcal),prot:Math.round(t.prot),sw:treatShare()});
  /* Норма для основних прийомів: повна норма мінус резерв смаколику. */
  const mainKcal=b=>b.kcal*(1-(b.sw||0));
  function targetDrift(t){
    const b=draft().basis;
    if(!b||!draft().days.some(d=>idsOf(d).length))return null;
    const now=basisOf(t), treat=b.sw!=null&&b.sw!==now.sw;
    const norm=Math.abs(now.kcal/b.kcal-1)>=0.05||Math.abs(now.prot/b.prot-1)>=0.10;
    return norm||treat?{from:b,to:now,norm,treat}:null;
  }
  /* Смаколик необов'язковий, але його частку резервуємо: поки слот порожній,
     основні прийоми складаються на (100 - частка)% енергії, вуглеводів і жирів. */
  function planTargets(day,di,full){
    const s=getPlan().find(m=>m.id==='sw')?.share||0;
    if(!s||rows(day,'sw').length||isDone(di,'sw'))return full;
    return {...full,kcal:full.kcal*(1-s),carb:full.carb*(1-s),fat:full.fat*(1-s),whole:full.kcal,reserve:Math.round(full.kcal*s)};
  }
  const mealLabel=m=>window.nutriLanguage==='en'?(window.NUTRI_EN?.[m.name]||m.name):m.name;
  const freeRow=(di,mid,r)=>mid!=='sw'&&!isDone(di,mid)&&!r.lock&&!!item(r)&&stockedRows([r])&&get(r.id)?.meal!=='manual';
  function scaledGrams(r,f){
    const p=get(r.id);
    const hi=Math.max(r.g,suggestedCap(p)), lo=Math.min(r.g,p.dish?100:rawBounds(p)[0]);
    const g=Math.min(hi,Math.max(lo,r.g*f));
    if(p.i==='dp-eggs-whole')return 55*Math.max(1,Math.round(g/55));
    if(!p.dish&&p.u)return snapUnitGrams(p,g,lo,hi);
    return Math.max(1,Math.min(1500,Math.round(g/5)*5));
  }
  /* Повний день підганяємо до нової норми, неповний масштабуємо пропорційно зміні норми.
     З'їдені прийоми, зафіксовані порції, напої та смаколик не змінюємо. */
  function retargetDays(t){
    const b=draft().basis, ratio=mainKcal(basisOf(t))/mainKcal({...b,sw:b.sw??treatShare()});
    return draft().days.map((day,di)=>{
      let freeK=0, fixedK=0;
      for(const m of getPlan())for(const r of rows(day,m.id)){
        const x=item(r);if(!x)continue;
        if(freeRow(di,m.id,r))freeK+=x.tot.k;else fixedK+=x.tot.k;
      }
      if(!freeK)return day;
      const complete=getPlan().every(m=>m.id==='sw'||rows(day,m.id).length||isDone(di,m.id));
      const goal=planTargets(day,di,t);
      const f=Math.min(2,Math.max(0.5,complete?(goal.kcal-fixedK)/freeK:ratio));
      let next=Object.fromEntries(Object.entries(day).map(([mid,list])=>[mid,
        list.map(r=>freeRow(di,mid,r)?{...r,g:scaledGrams(r,f)}:r)]));
      // Якщо прийом із повним масштабом не вміщується (вага прийому, денні межі), беремо найбільший масштаб, що вміщується.
      for(const mid of Object.keys(next)){
        if(plateFits(mid,next[mid],goal)&&fitsDaily(next,mid,next[mid]))continue;
        next[mid]=day[mid];
        for(const s of [.8,.6,.4,.2]){
          const k=1+(f-1)*s, list=day[mid].map(r=>freeRow(di,mid,r)?{...r,g:scaledGrams(r,k)}:r), trial={...next,[mid]:list};
          if(plateFits(mid,list,goal)&&fitsDaily(trial,mid,list)){next[mid]=list;break;}
        }
      }
      // Порції мають стелю. Якщо її досягнуто, повний день доповнюємо так само, як кнопка «Баланс дня».
      for(let n=0;n<4&&complete&&goal.kcal-total(next).k>0.05*goal.kcal;n++){
        const [own,fresh]=topUpOptions(next,di,goal,true), x=own||fresh;
        if(!x)break;
        next={...next};for(const e of x.entries)next[e.mid]=[...rows(next,e.mid),e.row];
      }
      return next;
    });
  }
  /* Стан меню: зелений — готове, жовтий — потребує перевірки, червоний — неповне. */
  function dayStatus(day,di,full){
    // З автосмаколиком стан рахуємо від повної норми: «Готове» означає, що день її покриває.
    const t=draft().autoTreat?full:planTargets(day,di,full), issues=[];let level='green';
    const raise=l=>{if(l==='red'||level==='green')level=l;};
    const plan=getPlan().filter(m=>m.id!=='sw');
    const empty=plan.filter(m=>!rows(day,m.id).length&&!isDone(di,m.id));
    if(empty.length){raise('red');issues.push(tr('порожні прийоми: ','empty meals: ')+empty.map(mealLabel).join(', ').toLocaleLowerCase());}
    if(idsOf(day).some(r=>!item(r))){raise('red');issues.push(tr('є недоступні позиції','unavailable items'));}
    const excess=varietyIssues(day);
    if(excess.length){
      raise('yellow');
      issues.push(...excess,tr('Перегляньте порції або замініть одну зі страв','Review portions or replace a dish'));
    }
    const oversized=plan.filter(m=>countMass(rows(day,m.id))>mealLimit(m.id,t));
    if(oversized.length){raise('yellow');issues.push(tr('великі порції: ','large meals: ')+oversized.map(mealLabel).join(', '));}
    const tot=total(day);
    if(tot.k){
      const k=tot.k/t.kcal;
      if(k<0.75){raise('red');issues.push(tr('енергія ','energy ')+Math.round(tot.k)+' / '+Math.round(t.kcal)+tr(' ккал',' kcal'));}
      else if(Math.abs(k-1)>0.08){raise('yellow');issues.push(tr('енергія ','energy ')+Math.round(tot.k)+' / '+Math.round(t.kcal)+tr(' ккал',' kcal'));}
      if(tot.p<0.9*t.prot){raise(tot.p<0.6*t.prot?'red':'yellow');issues.push(tr('білок ','protein ')+Math.round(tot.p)+' / '+Math.round(t.prot)+tr(' г',' g'));}
      if(t.fatMin&&tot.f<0.95*t.fatMin){raise('yellow');issues.push(tr('жири ','fat ')+Math.round(tot.f)+' / '+Math.round(t.fatMin)+tr(' г мінімуму',' g minimum'));}
      const partial=plan.filter(m=>mealStatus(day,m,di,t)==='partial');
      if(partial.length){raise('yellow');issues.push(tr('замалі прийоми: ','small meals: ')+partial.map(mealLabel).join(', ').toLocaleLowerCase());}
    }
    return {level,issues};
  }
  const statusNames={green:['Готове','Ready'],yellow:['Потребує перевірки','Needs review'],red:['Неповне','Incomplete']};
  function weekStatus(t=calcTargets()){
    const days=draft().days.map((d,di)=>({di,...dayStatus(d,di,t)}));
    const level=days.some(d=>d.level==='red')?'red':days.some(d=>d.level==='yellow')?'yellow':'green';
    return {level,days};
  }
  function statusHtml(level,text){
    return '<p class="dp-status" data-level="'+level+'"><span class="dp-status-dot" aria-hidden="true"></span><b>'+tr(...statusNames[level])+'</b>'+(text?' · '+escape(text):'')+'</p>';
  }
  function weekStatusText(w){
    const count=l=>w.days.filter(d=>d.level===l).length;
    return tr('тиждень: готові ','week: ready ')+count('green')+tr(', перевірити ',', review ')+count('yellow')+tr(', неповні ',', incomplete ')+count('red');
  }
  function weekIssues(w){
    return w.days.filter(d=>d.level!=='green').map(d=>DAY_NAMES[d.di]+': '+d.issues.join('; ')).join('\n');
  }
  function mealStatus(day,m,di,t){
    if(m.id==='sw'||isDone(di,m.id))return 'ready';
    const list=rows(day,m.id);
    if(!list.length)return 'empty';
    const k=mealEnergy(day,m.id).k;
    if(list.some(r=>!item(r)))return 'ready';
    if(k<0.60*(t.whole??t.kcal)*m.share&&t.kcal-total(day).k>=70)return 'partial';
    return 'ready';
  }
  function completionOptions(day,m,di,t){
    if(!m||mealStatus(day,m,di,t)!=='partial')return [];
    const list=rows(day,m.id), before=mealEnergy(day,m.id), daily=total(day);
    const budget=(t.whole??t.kcal)*m.share;
    const room=Math.min(t.kcal-daily.k+Math.min(25,0.01*t.kcal),budget*1.12-before.k);
    const already=usedKeys(list), elsewhere=usedKeys(idsOf(day).filter(r=>!list.includes(r)));
    const pantryKeys=new Set([...weeklyCart(di,day).keys(),...planningStock()]);
    const type=m.id==='b'?'b':m.id.startsWith('s')?'s':m.id==='l'&&state.settings.cold?'cold':'main';
    const suggestions=[], seen=new Set();
    for(const group of mealOptions[type])for(const scale of [1,.78,1.22]){
      const entries=[];
      for(const [id,base] of group){
        const p=get(id);
        if(!p||!available(p)||!fitsMeal(p,m.id)||!limitAllows(p,di,day)||list.some(r=>r.id===id))continue;
        let g=Math.max(5,Math.round(base*scale/5)*5);
        if(p.u&&p.iw)g=Math.max(p.u,Math.round(g/p.u)*p.u);
        if(g>suggestedCap(p))continue;
        const row={id,g,lock:false}, x=item(row);
        if(x&&!duplicates(meaningfulKeys(row,x),already))entries.push(row);
      }
      if(!entries.length||!enoughStock(di,day,entries)||list.length+entries.length>14||countMass(entries)>(type==='s'?360:500)||!plateFits(m.id,[...list,...entries],t)||!fitsDaily(day,m.id,[...list,...entries]))continue;
      const gain=entries.reduce((a,r)=>sum(a,item(r).tot),zero());
      if(gain.k<45||gain.k>room||before.k+gain.k<Math.min(budget*.62,before.k+room*.55))continue;
      const sig=entries.map(r=>r.id).sort().join(',');
      if(seen.has(sig+'|'+scale))continue;
      seen.add(sig+'|'+scale);
      const isSavoryCheese=list.some(r=>['f13','dpgouda','dpedam','dpcheddar','dpparm'].includes(r.id));
      const tofu=entries.some(r=>r.id==='vp13');
      const hasSweet=entries.some(r=>['r01','r02','d02','d03','dp-oats-water'].includes(r.id));
      const missingProtein=Math.max(0,t.prot*(budget/t.kcal)-(before.p+gain.p));
      const newShopping=new Set(entries.flatMap(r=>cartParts(r,item(r)).map(([id])=>id)).filter(id=>!pantryKeys.has(id))).size;
      const rank=Math.abs(before.k+gain.k-budget)/Math.max(1,budget)+
        .42*missingProtein/Math.max(1,t.prot*(budget/t.kcal))+
        (isSavoryCheese&&hasSweet ? .28 : 0)+(isSavoryCheese&&tofu ? .12 : 0)+.035*duplicates(entries.flatMap(r=>meaningfulKeys(r)),elsewhere)+
        (draft().simpleShopping?0.008*newShopping:0)+0.012*Math.abs(scale-1);
      suggestions.push({entries,gain,rank,sig});
    }
    return [...new Map(suggestions.sort((a,b)=>a.rank-b.rank).reverse().map(x=>[x.sig,x])).values()]
      .sort((a,b)=>a.rank-b.rank).slice(0,2);
  }
  // Preserve drinks and a lone bread side without mistaking them for a full main meal.
  const needsFood=(day,mid)=>rows(day,mid).every(r=>get(r.id)?.ml||mainSlot(mid)&&ingredientFamily(r.id)==='bread');
  function completePartials(day,di,t){
    let updated=day;
    for(const m of getPlan()){
      if(needsFood(updated,m.id))continue;
      const opt=completionOptions(updated,m,di,t)[0];
      if(opt)updated={...updated,[m.id]:[...rows(updated,m.id),...opt.entries]};
    }
    return updated;
  }
  function autoFill(day,di,t,alternatives){
    day=completePartials(day,di,t);
    // If no purchases are needed for a balanced day, prefer that plan.
    if(pantryMode()==='prefer'&&planningStock().length){
      const home=fillVariants(day,di,t,draft().simpleShopping,null,true);
      const ready=home.find(x=>!x.stopped&&Math.abs(x.tot.k/t.kcal-1)<=.08&&
        x.tot.p>=.90*t.prot&&x.tot.f>=.95*t.fatMin&&score(x.tot,t)<.13);
      if(ready){
        if(alternatives)alternatives.push(...home);
        return ready;
      }
    }
    const options=fillVariants(day,di,t,false);
    if(alternatives)alternatives.push(...options);
    const normal=options[0], actual=normal.tot;
    if(!draft().simpleShopping)return normal;
    const working=fillVariants(day,di,t,true);
    if(alternatives)alternatives.push(...working);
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
  const weekModes={
    rot2:['Простіше готувати','Less cooking','Два меню чергуються, щоб спростити готування й покупки.','Rotate two menus to simplify cooking and shopping.'],
    rot3:['Збалансоване меню · рекомендовано','Balanced menu · recommended','Три меню чергуються протягом тижня.','Rotate three menus across the week.'],
    vary:['Щодня щось нове','Something new every day','Підбираємо різні страви; обмеження й цілі харчування важливіші за різноманітність.','Vary dishes while honoring restrictions and nutrition targets.'],
    batch:['Готую на 2 порції','Cook two portions','За можливості вечеря повторюється на обід наступного дня.','Reuse dinner as the next day’s lunch when compatible.']
  };
  const weekMode=()=>Object.hasOwn(weekModes,state.settings.weekMode)?state.settings.weekMode:'rot3';
  const mealKey=(day,mid)=>rows(day,mid).map(r=>r.id).sort().join('+');
  // Swapping the same lunch and dinner is not a new menu.
  const dayKey=day=>{
    return getPlan().filter(m=>!['l','d','sw'].includes(m.id)).map(m=>mealKey(day,m.id)).join('|')+
      '|'+['l','d'].map(mid=>mealKey(day,mid)).sort().join('|');
  };
  function weekContext(di,mode){
    const history=new Map(), families=new Map();
    const prior=draft().days.slice(0,di);
    for(const day of prior){
      for(const id of new Set(['b','l','d'].flatMap(mid=>rows(day,mid).filter(r=>get(r.id)?.dish).map(r=>r.id))))
        history.set(id,1+(history.get(id)||0));
      for(const key of usedKeys(['l','d'].flatMap(mid=>rows(day,mid))))families.set(key,1+(families.get(key)||0));
    }
    return {mode,history,families,prior};
  }
  function weeklyCost(week,di,mid,list,families){
    if(!week)return 0;
    const {mode,history,prior}=week;
    const recipeCount=list.reduce((n,r)=>n+(history.get(r.id)||0),0);
    const excess=list.reduce((n,r)=>n+Math.max(0,(history.get(r.id)||0)-(mode==='vary'?1:mode==='rot3'?2:3)),0);
    const prev=prior[di-1], prev2=prior[di-2];
    const same=prev&&mealKey(prev,mid)===mealKey({[mid]:list},mid);
    const three=same&&mid==='b'&&prev2&&mealKey(prev2,'b')===mealKey(prev,'b');
    const repeats=prior.filter(d=>rows(d,mid)[0]?.id===list[0]?.id).length;
    const rotation=mode==='rot2'||mode==='rot3';
    const repeatedAnchor=rotation&&draft().days.some((d,i)=>i!==di&&rows(d,mid)[0]?.id===list[0]?.id);
    // Основна страва обіду чи вечері, що вже є в іншому дні ротації, повторилася б ще 2–3 рази на тиждень.
    const familiarity=(repeatedAnchor?(mainSlot(mid)?.2:.065):0)+(mode==='vary'?.05:.022)*repeats;
    if(mid.startsWith('s'))return familiarity+(same?.045:0);
    const core=mid==='b'?[]:[...new Set(families)].filter(id=>['protein','carb','dairy'].includes(ingredient(id)?.c)||['lentils','cheese'].includes(id));
    const use=core.reduce((n,k)=>n+(week.families.get(k)||0),0);
    return familiarity+(three ? .27 : 0)+(mode==='vary' ? .033*recipeCount+.10*excess+.012*use:
      .014*recipeCount+.055*excess+.009*use)+(same ? .018 : 0);
  }
  function canReuse(list,di,day,mid){
    if(!fitsDaily(day,mid,list))return false;
    if(!enoughStock(di,day,list))return false;
    if(pantryMode()==='prefer'&&measured()&&missingFor(list,weeklyCart(di,day)).some(pantryHas))return false;
    let checked=day;
    const added=[];
    // Use a temporary slot for counts only; the actual day is not changed.
    for(const r of list){
      if(avoided(r.id)||!item(r)||!limitAllows(get(r.id),di,checked,null,r.parts))return false;
      added.push(r);checked={...day,sw:[...rows(day,'sw'),...added]};
    }
    return true;
  }
  // Adjust only newly generated servings. Keep user choices, leftovers and diary intact.
  /* Якість дня: овочі, жирна риба, насичені жири. Орієнтири, а не медичні межі. */
  const OILY_FISH=new Set(['p13','p14','p23','p29','p38','p42','p44']);
  function partsWithGrams(r){const x=item(r);return x?cartParts(r,x):[];}
  // Овочі за день у грамах: овочеві складники рецептів і половина маси овочевої страви без рецепта (борщ, рагу).
  function vegGrams(list){
    let g=0;
    for(const r of list){
      const p=get(r.id);if(!p||!item(r))continue;
      if(!p.recipe&&p.dish){if(p.c==='veg')g+=r.g*.5;continue;}
      for(const [id,w] of partsWithGrams(r)){const q=ingredient(id)||get(id);if(q?.c==='veg'&&!q.season&&q.k<100)g+=w;}
    }
    return g;
  }
  function qualityOf(list){
    const out={na:0,sf:0,sug:0};
    for(const r of list){
      const p=get(r.id);if(!p||!item(r))continue;
      const parts=!p.recipe&&p.dish?[[p.i,r.g]]:partsWithGrams(r);
      for(const [id,w] of parts){const q=ingredient(id)||get(id);if(!q)continue;const v=qualityNutrients(q);out.na+=v.na*w/100;out.sf+=v.sf*w/100;out.sug+=v.sug*w/100;}
    }
    return out;
  }
  // Недорогі овочі для гарніру: узимку капуста, морква, буряк, квашена капуста; влітку спершу огірок і помідор.
  function vegetableSides(){
    const month=new Date().getMonth()+1, winter=month>=11||month<=3;
    const order=winter?['v03','v08','v09','v37','v01','v02','v35']:['v01','v02','v03','v08','v07','v06','v35','v39'];
    return order.map(get).filter(p=>p&&available(p)&&!avoided(p.i)&&inBudget(p)&&stockAllows(p)&&inSeason(p));
  }
  /* Овочі щодня: якщо в дні менше 150 г овочів, додаємо недорогий овочевий гарнір до обіду чи вечері. */
  function addVegetables(day,di,t){
    const have=vegGrams(idsOf(day));
    if(have>=150)return day;
    const sides=vegetableSides();
    if(!sides.length)return day;
    // У режимі «Готую на 2 порції» обід — це вчорашня вечеря, тож його не змінюємо.
    const mains=getPlan().filter(m=>mainSlot(m.id)&&!isDone(di,m.id)&&rows(day,m.id).length&&!rows(day,m.id).some(r=>r.lock)&&!(weekMode()==='batch'&&m.id==='l'&&di>0));
    for(const [k,m] of mains.entries()){
      if(vegGrams(idsOf(day))>=150)break;
      const list=rows(day,m.id), used=new Set(idsOf(day).flatMap(r=>partsOf(get(r.id)||{i:r.id})));
      const pool=sides.filter(p=>!used.has(p.i));
      for(const p of [...pool.slice((di+k)%Math.max(1,pool.length)),...pool]){
        const g=Math.min(150,Math.max(100,Math.round((150-vegGrams(idsOf(day)))/10)*10));
        const next=[...list,{id:p.i,g,lock:false}];
        if(!plateFits(m.id,next,t)||!fitsDaily(day,m.id,next)||!enoughStock(di,day,[{id:p.i,g}]))continue;
        day={...day,[m.id]:next};break;
      }
    }
    return day;
  }
  /* Омега-3: якщо жирної риби в тижні менше двох порцій, підказуємо, як вибрати добавку.
     Орієнтир EFSA — 250 мг EPA + DHA на добу для дорослих (EFSA, 2012). */
  function oilyFishServings(){
    let n=0;
    for(const day of draft().days)for(const r of idsOf(day))if(partsWithGrams(r).some(([id,g])=>OILY_FISH.has(id)&&g>=60))n++;
    return n;
  }
  function omegaHtml(){
    if(draft().days.filter(d=>idsOf(d).length).length<3||oilyFishServings()>=2)return '';
    const noFish=state.profile.diet!=='omnivore'||(state.settings.activePresets||[]).includes('fish');
    return '<details class="dp-more dp-omega"><summary>'+tr('Омега-3: жирної риби менше двох разів на тиждень','Omega-3: oily fish less than twice a week')+'</summary>'+
      '<p class="hint">'+(noFish?
        tr('Без риби омега-3 можна взяти з олії мікроводоростей.','Without fish, omega-3 can come from algal oil.'):
        tr('Жирна риба (оселедець, скумбрія, сардини, лосось) — головне джерело омега-3. Оселедець і скумбрія зазвичай дешевші за лосось. Якщо риби мало, можна взяти добавку.',
           'Oily fish (herring, mackerel, sardines, salmon) is the main source of omega-3. Herring and mackerel usually cost less than salmon. If you eat little fish, a supplement can help.'))+'</p>'+
      '<p class="hint">'+tr('На етикетці дивіться суму EPA + DHA (ейкозапентаєнова й докозагексаєнова кислоти) в одній капсулі, а не напис «1000 мг риб’ячого жиру». У звичайній капсулі на 1000 мг їх близько 300 мг, у концентратах («ультра», «форте») зазвичай 500–900 мг. Орієнтир EFSA (Європейське агентство з безпеки харчових продуктів) — 250 мг EPA + DHA на добу.',
        'On the label, check the combined EPA + DHA per capsule, not “1000 mg fish oil”. A regular 1000 mg capsule has about 300 mg, concentrates (“ultra”, “forte”) usually 500–900 mg. EFSA (European Food Safety Authority) suggests 250 mg EPA + DHA a day.')+'</p>'+
      '<p class="hint">'+tr('Якщо приймаєте ліки, що розріджують кров, перед добавкою порадьтеся з лікарем.','If you take blood thinners, ask your doctor before taking a supplement.')+'</p></details>';
  }
  /* «Лише з наявного»: коли для обіду чи вечері не лишилось окремої тарілки, ділимо готову тарілку
     іншого основного прийому на дві частини. Далі порції підганяються під норму в межах добових лімітів. */
  function shareMainPlate(day,di,t){
    if(!onlyHome())return day;
    const mains=getPlan().filter(m=>mainSlot(m.id)&&!isDone(di,m.id));
    for(const m of mains){
      if(rows(day,m.id).length)continue;
      const src=mains.filter(x=>x.id!==m.id&&rows(day,x.id).length&&
        rows(day,x.id).every(r=>freeRow(di,x.id,r)&&fitsMeal(get(r.id),m.id)))
        .sort((a,b)=>mealEnergy(day,b.id).k-mealEnergy(day,a.id).k)[0];
      if(!src)continue;
      const list=rows(day,src.id), srcK=mealEnergy(day,src.id).k, left=Math.max(srcK,t.kcal-(total(day).k-srcK));
      // Білкову частину ділимо між прийомами, решту енергії дає гарнір, щоб не перебрати білка.
      const isProtein=r=>['protein','dairy'].includes(get(r.id)?.c)&&!get(r.id)?.recipe;
      const used=new Set(idsOf(day).flatMap(r=>partsOf(get(r.id))));
      const sideIds=['c01','c02','c11','c10','c05','c03','c07','c08','c09','c29','c30','c35','c36','c37','c13','c25','c26'];
      const swapSide=(rs,mid)=>{
        const i=rs.findIndex(r=>sideIds.includes(r.id));
        const alt=i<0?null:sideIds.find(id=>id!==rs[i].id&&!used.has(id)&&pantryHas(id)&&stockSelectable(get(id))&&fitsMeal(get(id),mid));
        if(!alt)return rs;
        const g=Math.round(rs[i].g*(item(rs[i])?.tot.k||0)/Math.max(1,item({id:alt,g:rs[i].g})?.tot.k||1)/5)*5;
        return rs.map((r,j)=>j===i?{id:alt,g:Math.max(5,g),lock:false}:r);
      };
      const part=(q,budget,mid)=>{
        let rs=list.map(r=>isProtein(r)?{...r,g:scaledGrams(r,q)}:r);
        if(mid===m.id)rs=swapSide(rs,mid);
        const fixedK=rs.reduce((n,r)=>n+(isProtein(r)?item(r)?.tot.k||0:0),0);
        const restK=rs.reduce((n,r)=>n+(isProtein(r)?0:item(r)?.tot.k||0),0);
        const f=restK?Math.max(.3,(budget-fixedK)/restK):1;
        return rs.map(r=>isProtein(r)?r:{...r,g:scaledGrams(r,f)});
      };
      const q=m.share/(m.share+src.share);
      for(let shrink=1;shrink>.45;shrink-=.1){
        const k=left*shrink/(m.share+src.share);
        const next={...day,[src.id]:part(1-q,k*src.share,src.id),[m.id]:part(q,k*m.share,m.id)};
        if(plateFits(m.id,next[m.id],t)&&plateFits(src.id,next[src.id],t)&&
           fitsDaily(next,m.id,next[m.id])&&fitsDaily(next,src.id,next[src.id])){day=next;break;}
      }
    }
    return day;
  }
  function tuneServings(day,old,di,t){
    let current=total(day);
    for(let pass=0;pass<5;pass++){
      const gap=t.kcal-current.k;
      if(Math.abs(gap)<.035*t.kcal)break;
      let best=null;
      for(const m of getPlan()){
        const mid=m.id, list=rows(day,mid);
        if(mid==='sw'||isDone(di,mid)||rows(old,mid).length||weekMode()==='batch'&&mid==='l'&&di>0)continue;
        for(const [i,r] of list.entries()){
          if(!freeRow(di,mid,r))continue;
          const p=get(r.id),before=item(r).tot;
          // A large menu may have room for a larger fruit portion, even at the recipe caps.
          const growFruit=t.kcal>2800&&gap>0&&p.c==='fruit'&&!p.u&&p.k<=150;
          if(!before.k||(!p.recipe&&!growFruit)||p.i==='dp-eggs-whole')continue;
          const hi=Math.min(servingLimit(p,mid,t),mealLimit(mid,t)-countMass(list)+r.g);
          const g=5*Math.round(Math.max(100,Math.min(hi,r.g*(1+gap/before.k)))/5);
          if(g===r.g||g>hi||g<100)continue;
          const next=list.slice();next[i]={...r,g};
          if(!plateFits(mid,next,t)||!fitsDaily(day,mid,next))continue;
          if(g>r.g&&measured()&&planningStock().length&&!enoughStock(di,day,[{...r,g:g-r.g}],true))continue;
          const after=sum(sum(current,before,-1),item(next[i]).tot);
          const rank=tot=>score(tot,t)+6*((t.kcal-tot.k)/t.kcal)**2;
          if(rank(after)<rank(best?.tot||current))best={mid,next,tot:after};
        }
      }
      if(!best)break;
      day={...day,[best.mid]:best.next};current=best.tot;
    }
    return day;
  }
  function fillWeekDay(day,di,t,mode,anchors,seen){
    const week={...weekContext(di,mode),seen}, simple=draft().simpleShopping;
    const original=day;
    if(mode==='batch'&&di>0&&!state.settings.cold&&!rows(day,'l').length&&!isDone(di,'l')){
      const batch=rows(draft().days[di-1],'d');
      if(batch.length&&plateFits('l',batch,t)&&canReuse(batch,di,day,'l'))
        day={...day,l:copy(batch).map(r=>({...r,lock:false}))};
    }
    const width=mode==='rot2'?2:mode==='rot3'?3:0;
    const reference=width?anchors[di%width]:null;
    if(reference){
      for(const m of getPlan()){
        if(m.id==='sw'||rows(day,m.id).length||isDone(di,m.id))continue;
        const list=rows(reference,m.id);
        const third=m.id==='b'&&di>1&&mealKey(reference,'b')===mealKey(week.prior[di-1],'b')&&mealKey(reference,'b')===mealKey(week.prior[di-2],'b');
        if(list.length&&!third&&list.every(r=>fitsMeal(get(r.id),m.id))&&plateFits(m.id,list,t)&&canReuse(list,di,day,m.id))day={...day,[m.id]:copy(list).map(r=>({...r,lock:false}))};
      }
    }
    // Повтор уже перевіреного дня не потребує нового пошуку всіх комбінацій.
    if(reference&&getPlan().every(m=>m.id==='sw'||rows(day,m.id).length)&&
       Math.abs(total(day).k/t.kcal-1)<.075&&total(day).p>=.90*t.prot)
      return {day,tot:total(day),stopped:false};
    const alternatives=mode==='vary'?[]:null;
    const base=autoFill(original,di,t,alternatives);
    const completed=completePartials(day,di,t);
    const candidates=fillVariants(completed,di,t,simple,week);
    if(pantryMode()==='prefer'&&planningStock().length){
      const home=fillVariants(completed,di,t,simple,week,true);
      candidates.unshift(...home);
    }
    const enough=(x,ref=base)=>!x.stopped&&
      Math.abs(x.tot.k-t.kcal)<=Math.max(.075*t.kcal,Math.abs(ref.tot.k-t.kcal)+.035*t.kcal)&&
      x.tot.p>=Math.min(ref.tot.p-.07*t.prot,.9*t.prot)&&
      x.tot.f>=Math.min(ref.tot.f-3,.95*(t.fatMin||0))&&x.tot.fb>=Math.min(ref.tot.fb-3,.87*t.fib)&&
      score(x.tot,t)<=score(ref.tot,t)+.10;
    let viable=candidates.filter(x=>enough(x));
    const balanced=x=>Math.abs(x.tot.k/t.kcal-1)<=.075&&x.tot.p>=.9*t.prot&&x.tot.f>=.95*t.fatMin;
    viable.sort((a,b)=>Number(balanced(b))-Number(balanced(a)));
    // Коли білка не вистачає в жодному варіанті (часто в рослинному меню), беремо лише найбільш білкові варіанти.
    const bestP=Math.max(base.tot.p,...viable.map(x=>x.tot.p));
    if(bestP<.9*t.prot){
      const strong=x=>x.tot.p>=bestP-.04*t.prot;
      viable=viable.filter(strong);
      if(strong(base)&&!viable.length)viable=[base];
    }
    if(width&&!reference){
      /* Опорний день повторюватиметься в ротації, тож беремо варіант без страв, тижневий ліміт яких менший за кількість повторів. */
      const repeats=[0,1,2,3,4,5,6].filter(k=>k>=di&&k%width===di%width).length;
      const fresh=viable.filter(x=>!seen.has(dayKey(x.day)));
      const fits=x=>idsOf(x.day).every(r=>cappedFoods(get(r.id),r.parts).every(q=>q.maxPerWeek>=repeats));
      // Сніданок нового опорного дня відрізняється від інших опорних, інакше в ротації вийде три однакові сніданки поспіль.
      const others=anchors.filter((a,k)=>a&&k!==di%width), ownBreakfast=x=>others.every(a=>mealKey(a,'b')!==mealKey(x.day,'b'));
      // Основна страва обіду й вечері теж інша, ніж в інших опорних днях: інакше той самий обід стоїть увесь тиждень.
      const mainDish=(d,mid)=>rows(d,mid)[0]?.id, ownMains=x=>['l','d'].every(mid=>!mainDish(x.day,mid)||others.every(a=>mainDish(a,mid)!==mainDish(x.day,mid)));
      return fresh.find(x=>balanced(x)&&fits(x)&&ownBreakfast(x)&&ownMains(x))||
        candidates.find(x=>!x.stopped&&!seen.has(dayKey(x.day))&&balanced(x)&&fits(x)&&ownMains(x))||
        candidates.find(x=>!x.stopped&&!seen.has(dayKey(x.day))&&Math.abs(x.tot.k/t.kcal-1)<=.08&&x.tot.p>=.85*t.prot&&fits(x)&&ownMains(x))||
        fresh.find(x=>balanced(x)&&fits(x)&&ownBreakfast(x))||fresh.find(x=>fits(x)&&ownBreakfast(x))||fresh.find(fits)||fresh[0]||viable[0]||base;
    }
    if(mode==='vary'){
      const fresh=x=>!seen.has(dayKey(x.day));
      // When the diverse candidates miss nutrition goals, also check the regular shortlist.
      const choice=viable.find(fresh)||alternatives.find(x=>fresh(x)&&balanced(x)&&enough(x));
      if(choice)return choice;
    }
    return viable[0]||base;
  }
  // Plain combinations use the same ingredient IDs, units and diet checks as shopping.
  // This also lets someone cook a simple plate without all the extras of a named recipe.
  function stockPlates(mid,budget,t,reserved){
    if(!planningStock().length)return [];
    const pool=ids=>ids.filter(id=>{
      const p=get(id);
      return p&&pantryHas(id)&&!shortage(id,1+(reserved?.get(id)||0))&&stockSelectable(p)&&fitsMeal(p,mid);
    });
    const plates=[];
    const add=entries=>{
      if(entries.length&&entries.every(r=>r.g>0))plates.push(entries);
    };
    const portion=(id,kcal)=>({id,g:recommendedGrams(get(id),kcal,mid,t),lock:false});
    const fixed=(id,g)=>({id,g,lock:false});
    const veg=pool(['v01','v02','v08','v03','v09']).slice(0,3);
    const fruit=pool(['r01','r02','r03','r04','r05','r06']).slice(0,3);
    const bread=pool(['c13','c25','c26']);
    const eggs=pool(['p18']);
    const dairy=pool(['p20','p21','d02','d03','d01']);
    const nuts=pool(['f04','f05','f06']);
    if(mid==='b'||mid.startsWith('s')){
      for(const a of [...dairy,...eggs]){
        const sides=a==='p18'?[...bread,...veg]:[...fruit,...nuts];
        if(!sides.length||mid!=='b')add([portion(a,budget)]);
        for(const b of sides){
          const side=portion(b,.36*budget);
          add([portion(a,budget-get(b).k*side.g/100),side]);
        }
      }
      if(mid==='b'){
        for(const a of pool(['c04','c01','c07','c02'])){
          add([portion(a,budget)]);
          for(const b of a==='c04'?[...fruit,...dairy,...nuts]:[...eggs,...fruit]){
            add([portion(a,.61*budget),portion(b,.39*budget)]);
          }
        }
      }else{
        for(const a of bread)for(const b of veg)add([portion(a,budget*.85),fixed(b,100)]);
        for(const a of fruit){
          add([portion(a,budget)]);
          for(const b of nuts)add([portion(a,budget*.55),portion(b,budget*.45)]);
        }
      }
    }else if(mainSlot(mid)){
      const cold=mid==='l'&&state.settings.cold;
      const proteins=pool(cold?['p18','vp07','vp09','vp13','p15','p20']:
        ['p01','p02','p09','p03','p05','p11','vp07','vp09','vp13','vp08','p18','p15','p04','p07','p12','p14','p34','p23','p24']).slice(0,6);
      const sides=pool(cold?['c13','c25','c11']:['c01','c02','c11','c10','c05','c13','c25','c26','rice','buck','c03','c07','c08','c09','c29','c30','c35','c36','c37']).slice(0,6);
      const oils=pool(['f02','f01']).filter(id=>!shortage(id,5+(reserved?.get(id)||0)));
      // A limited dressing may run out between lunch and dinner.
      const oil=oils[0], dressings=oil&&Number.isFinite(capacity(oil))?[...oils,null]:[oil];
      // Build a full plate around a stocked side or dressing even without a stocked protein.
      if(pantryMode()==='prefer'&&!cold&&(oil||sides.length||veg.length)){
        const fallback=(list,ids)=>{
          if(list.length)return;
          const id=ids.find(id=>stockSelectable(get(id))&&fitsMeal(get(id),mid));
          if(id)list.push(id);
        };
        fallback(proteins,['p01','vp13','vp07','p09']);
        fallback(sides,['c01','c02','c11']);
        fallback(veg,['v01','v02','v08']);
      }
      const vegetables=veg.some(id=>!Number.isFinite(capacity(id)))?veg:[...veg,null];
      const garnishes=sides.some(id=>!Number.isFinite(capacity(id)))?sides:[...sides,null];
      for(const a of proteins)for(const b of garnishes){
        for(const v of vegetables)for(const dressing of v?dressings:[null]){
          if(!b&&!v)continue;
          const extras=v?[fixed(v,100)]:[];
          if(dressing)extras.push(fixed(dressing,5));
          const left=budget-extras.reduce((n,r)=>n+get(r.id).k*r.g/100,0);
          if(left<80)continue;
          const meat=portion(a,left*(b ? .44 : 1));
          const plate=[meat];
          if(b)plate.push(portion(b,Math.max(40,left-get(a).k*meat.g/100)));
          add([...plate,...extras]);
          // Leave room for breakfast when one grain is the only available side.
          if(sides.length===1&&b&&get(b).dry&&plate[1].g>60)add([meat,fixed(b,60),...extras]);
        }
      }
    }
    return plates;
  }


  function fillVariants(day,di,t,simplify,week=null,fromStock=false){
    const plan=getPlan(), missing=plan.filter(m=>m.id!=='sw'&&!isDone(di,m.id)&&needsFood(day,m.id));
    const initial=total(day), limits=qualityLimits(t);
    if(!missing.length)return [{day,tot:initial,stopped:false}];
    const weeklyCounts=new Map();
    const countCaps=(counts,r)=>{
      for(const q of cappedFoods(get(r.id),r.parts))counts.set(q.i,(counts.get(q.i)||0)+1);
      return counts;
    };
    draft().days.forEach((d,i)=>{if(i!==di)idsOf(d).reduce(countCaps,weeklyCounts);});
    const existingCart=new Set(simplify?[...weeklyCart(di,day).keys(),...planningStock()]:[]);
    const marked=new Set(planningStock());
    const tracked=marked.size&&measured();
    const reserved=tracked?weeklyCart(di,{}):null;
    const usePantry=marked.size&&!onlyHome()&&!fromStock;
    let beam=[{day:copy(day),tot:initial,q:qualityOf(idsOf(day)),s:0,w:0,added:new Set(),outside:new Set()}], fraction=0;
    let stopped=false;
    const remaining=Math.max(0,t.kcal-initial.k), remainderShare=missing.reduce((n,m)=>n+m.share,0);
    for(const m of missing){
      if(remaining<=0.04*t.kcal){stopped=true;break;}
      const next=[], budget=remaining*m.share/remainderShare;
      const shortlist=autoFoods(m.id), kept=rows(day,m.id);
      fraction+=m.share/remainderShare;
      const singles=shortlist.flatMap(p=>[1,0.82,1.12].flatMap(mult=>{
        const g=recommendedGrams(p,budget*mult,m.id,t);
        return g?[[{id:p.i,g,lock:false}]]:[];
      }));
      const pairs=budget<280||m.id==='sw'?[]:shortlist.flatMap(p=>{
        if(['l','d'].includes(m.id)&&sweetMain(p))return [];
        const complements=p.i==='dp-pea-shake'?['f32','f11','r01','r03']:sweetDishes.has(p.i)?['r01','r02','d02','p21','f04']:m.id.startsWith('s')?['r01','r02','d02','p21']:
          m.id==='b'?['r02','d02','p21','c13']:m.id==='l'&&state.settings.cold?['c13','d02','r02']:
          starchyDish(p)?(doughDish(p)&&!soupDish(p)?['d08','v18','v01','v02','v08']:['v18','v01','v02','v08']):['c11','c13','v01','v02','v08','v18'];
        return complements.map(get).filter(q=>q&&q.i!==p.i&&available(q)&&!avoided(q.i)&&inBudget(q)&&stockAllows(q))
          .flatMap(q=>{
            const topping=['d08','d09'].includes(q.i), h=recommendedGrams(q,topping?budget*0.12:budget*0.34);
            const g=recommendedGrams(p,topping&&h?budget-q.k*h/100:budget*0.66,m.id,t);
            const list=g&&h?[{id:p.i,g,lock:false},{id:q.i,g:h,lock:false}]:null;
            return list?[list]:[];
          });
      });
      const unique=new Map();
      for(const list of [...singles,...pairs,...stockPlates(m.id,budget,t,reserved)])unique.set(list.map(r=>r.id+':'+r.g).join('/'),list);
      // The nutrition-first fallback also respects the breakfast rotation.
      const priorBreakfast=m.id==='b'&&di>=2&&weekMode()==='vary'?mealKey(draft().days[di-1],'b'):'';
      const streak=priorBreakfast&&mealKey(draft().days[di-2],'b')===priorBreakfast;
      const candidates=[...unique.values()].flatMap(list=>{
        if(fromStock&&list.some(r=>partsOf(get(r.id)).some(id=>!marked.has(id))))return [];
        if(!stockedRows(list)||!plateFits(m.id,[...kept,...list],t))return [];
        const items=list.map(item);
        if(!items.every(Boolean))return [];
        const families=list.map((r,i)=>meaningfulKeys(r,items[i]));
        if(families.length>1&&duplicates(families[1],new Set(families[0])))return [];
        const repeatBreakfast=streak&&mealKey({b:list},'b')===priorBreakfast;
        // Основний прийом має щонайменше 20 г білка. М'який штраф, а не заборона.
        const plate=kept.length?[...kept,...list]:list, q=qualityOf(list);
        const plateP=items.reduce((n,x)=>n+x.tot.p,0)+kept.reduce((n,r)=>n+(item(r)?.tot.p||0),0);
        const quality=mainSlot(m.id)&&t.prot>=80&&plateP<20?.06*(20-plateP)/20:0;
        const taste=(repeatBreakfast&&!week ? .27 : 0)+plateCost(plate)+list.reduce((s,r)=>s+preference(get(r.id)),0)+quality+
          (state.settings.foodVolume==='compact'?.045*countMass(list)/mealLimit(m.id,t):0);
        const parts=requirements(list);
        const load=mealLoad(kept.length?requirements([...kept,...list]):parts);
        return [{list,taste,load,parts,q,caps:list.flatMap(r=>cappedFoods(get(r.id))), families:families.flat(),tot:items.reduce((a,x)=>sum(a,x.tot),zero()),
          newKeys:simplify?list.flatMap((r,i)=>cartParts(r,items[i]).map(([id])=>id)).filter(id=>!existingCart.has(id)):[],
           outside:marked.size?list.flatMap((r,i)=>cartParts(r,items[i]).map(([id])=>id)).filter(id=>!marked.has(id)):[]}];
      });
      if(week)for(const candidate of candidates)
        candidate.w=weeklyCost(week,di,m.id,candidate.list,candidate.families);
      for(const node of beam){node.existing=idsOf(node.day);const dailyKeys=usedKeys(node.existing);
      const counts=node.existing.reduce(countCaps,new Map(weeklyCounts));
      const used=marked.size?requirements(node.existing):null;
      const other=dailyLoad(node.day,m.id);
      for(const {list,tot,newKeys,outside,families,taste,load,parts,q,caps,w:weekly=0} of candidates){
        if(!fitsDay(other,load))continue;
        let short=outside, hits=0;
        if(marked.size){
          for(const [id,g] of parts){
            if(!marked.has(id))continue;
            if(tracked&&shortage(id,g+(reserved.get(id)||0)+(used.get(id)||0)))short=[...short,id];
            else if(!used.has(id))hits++;
          }
          if(short.length&&(onlyHome()||fromStock))continue;
        }
        if(caps.some(q=>counts.get(q.i)>=q.maxPerWeek))continue;
        const after=sum(node.tot,tot);
        if(after.k>t.kcal*1.06)continue;
        const existing=node.existing;
        const count=list.reduce((n,r)=>n+existing.filter(x=>x.id===r.id).length,0);
        const repeats=draft().days[(di+6)%7]?.[m.id]?.some(x=>x.id===list[0].id)?0.012:0;
        const progress=Math.min(1,(initial.k+remaining*fraction)/t.kcal);
        // Large menus have less room to make up a shortfall at dinner.
        const deficit=t.kcal>2800?Math.max(0,progress-after.k/t.kcal-.02):0;
        // Насичені жири, натрій і цукор: за вже складену частину дня, не понад частку орієнтирів ВООЗ (м'який штраф).
        const qd={sf:(node.q?.sf||0)+q.sf,na:(node.q?.na||0)+q.na,sug:(node.q?.sug||0)+q.sug};
        const over=(v,limit)=>Math.max(0,v/(limit*Math.max(.25,progress))-1.1);
        const fit=score(after,t,progress)+60*deficit**2+.35*over(qd.sf,limits.sf)+.25*over(qd.na,limits.na)+.2*over(qd.sug,limits.sug)+0.045*count+repeats+0.001*(list.length-1)+
          0.028*duplicates(families,dailyKeys)+(families.includes('cheese')&&dailyKeys.has('cheese') ? .10 : 0);
        const added=newKeys.length?new Set([...node.added,...newKeys]):node.added;
        // Small, bounded preference. A substantially better-balanced menu still wins.
        const bonus=marked.size===1&&!node.usedStock ? .15 : .038;
        const repeated=[...load].filter(([rule,g])=>g>=rule.portion&&other.get(rule)?.n).length;
        const w=node.w+weekly+taste+.06*repeated-(usePantry?Math.min(2,hits)*bonus:0);
        const notHome=short.length?new Set([...node.outside,...short]):node.outside;
        next.push({day:{...node.day,[m.id]:kept.length?[...kept,...list]:list},tot:after,q:qd,added,outside:notHome,w,usedStock:node.usedStock||hits>0,
          s:fit+w+Math.min(10,added.size)*.004+Math.min(14,notHome.size)*.035});
      }
      }
      if(!next.length){stopped=true;continue;}
      // Keep alternatives with different dishes before multiple serving sizes crowd them out.
      if(week?.mode==='vary'&&m===missing.at(-1)&&week.seen.size){
        for(const node of next)if(week.seen.has(dayKey(node.day)))node.s+=.5;
      }
      next.sort((a,b)=>a.s-b.s);
      beam=next.slice(0,week?26:10);
    }
    return beam.map(({day,tot})=>({day,tot,stopped}));
  }
  const proposalLabel=(r,p)=>name(p)+' · '+r.g+' '+unit(p)+basis(p);
  function suggestions(day,di,t){
    if(!readyToBalance(day,t))return [];
    const before=total(day), baseline=score(before,t);
    if(!before.k||balanceStatus({...before,c:before.cb},t).cls==='ok'||baseline<0.0003)return [];
    const groups=Array.from({length:5},()=>[]);
    /* Якщо день ще не добрав норми, підказка не виводить його понад 102%. */
    const near=t.kcal*(before.k<t.kcal?1.02:1.05), baseCart=weeklyCart(di,day);
    const changeFor=(removed,added)=>{
      const delta=new Map();
      for(const [id,g] of removed)delta.set(id,(delta.get(id)||0)-g);
      for(const [id,g] of added)delta.set(id,(delta.get(id)||0)+g);
      const output={added:[],removed:[],more:false};
      for(const [id,g] of delta){
        const planned=baseCart.get(id)||0;
        const was=shortage(id,planned),will=shortage(id,planned+g);
        if(!was&&will>0.0001)output.added.push(id);
        if(was&&will<=0.0001)output.removed.push(id);
        if(was&&g>0.05)output.more=true;
      }
      return output;
    };
    const tryChange=(rank,mid,n,entries,label)=>{
      if(isDone(di,mid))return;
      const meal=rows(day,mid), original=n>=0?item(meal[n]):null;
      if(n>=0&&(!original||meal[n].lock))return;
      const list=n<0?[...meal,...entries]:[...meal.slice(0,n),...entries,...meal.slice(n+1)];
      if(!enoughStock(di,n<0?day:{...day,[mid]:meal.filter((_,i)=>i!==n)},entries)||list.length>14||!plateFits(mid,list,t)||!fitsDaily(day,mid,list)||entries.some(r=>avoided(r.id)||!inBudget(get(r.id))))return;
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
      if(!x||r.lock||mid==='sw')continue;
      for(const amount of [-0.25,-0.15,0.15,0.25]){
        const g=Math.min(suggestedCap(x.p),cap(x.p,Math.max(rawBounds(x.p)[0],Math.round(r.g*(1+amount)/5)*5)));
        if(g!==r.g&&(x.p.i!=='dp-eggs-whole'||g%55===0))tryChange(0,mid,n,[{...r,g}],tr('Змінити порцію: ','Adjust serving: ')+proposalLabel({...r,g},x.p));
      }
      if(x.recipe){
        for(const [id,grams] of Object.entries(x.recipe.parts)){
          const p=ingredient(id);
          if(!p||p.p<8||p.k>450||p.c==='fat'||x.p.i==='dp-eggs-whole')continue;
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
      const used=usedKeys(existing);
      const snack=mid.startsWith('s'), adjacent=existing.length>0;
      if(!adjacent&&!snack)continue;
      const allowed=presets.map(get).filter(p=>p&&available(p)&&limitAllows(p,di,day)&&!existing.some(r=>r.id===p.i))
        .filter(p=>!used.has(ingredientFamily(p.i)))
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
        if(!ps.every(p=>available(p)&&limitAllows(p,di,day)&&!used.has(ingredientFamily(p.i)))||existing.some(r=>ids.includes(r.id)))continue;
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
  let avoidOffer=null, pending=[], undo=null, notice='', muted='', search='', current=null, editor=[], pantryOpen=false, menuOptionsOpen=false;
  const proposalSignature=(di,day,t)=>JSON.stringify([di,day,draft().avoid,draft().favorites,state.settings.quick,state.settings.cold,state.settings.budget,state.settings.foodVolume,t.kcal,t.prot,t.fat,t.carb,draft().simpleShopping,pantryMode(),draft().pantry,draft().amounts]);
  const titles={auto:['Автоматичний','Automatic'],dishes:['Конструктор страв','Dish planner'],pro:['Професійний','Professional']};
  function nutrientHtml(tot,t){
    const g=target(t);
    return '<dl class="dp-macros">'+keys.map(k=>'<div><dt>'+tr(...names[k])+'</dt><dd><b>'+fmtN(tot[k])+'</b> / '+fmtN(g[k])+(k==='k'?tr(' ккал',' kcal'):' '+tr('г','g'))+'</dd></div>').join('')+'</dl>';
  }
  function option(p){return '<option value="'+escape(p.i)+'">'+escape(name(p))+'</option>';}
  const group=(label,ps)=>ps.length?'<optgroup label="'+escape(label)+'">'+ps.map(option).join('')+'</optgroup>':'';
  const popular=['p18','f13','c13','r02','p01','d05','p20','c11','c02','dp-coffee-milk'];
  /* Вибір за прийомом: спершу те, що пасує до прийому; решта лишається в пошуку й «Усі», але нижче. */
  const mealPopular={
    sw:['s01','r02','r12','s09','s18','s06','d24','s08','m05','r01'],
    b:['dp-oats','dp-eggs-whole','m08','m19','dp-porridge-milk','dp-omelet-cheese','dp-buck-milk','dp-cottage-berry','dp-toast','p18'],
    s:['dp-banana','dp-apple','dp-cheese-sandwich','dp-ham-sandwich','dp-kefir-banana','dp-yogurt-berries','dp-apple-walnut','r01','r02','d02'],
    main:['dp-buck','dp-chicken-rice','m01','m25','m35','dp-turkey-bulgur','dp-hake-rice','p01','c01','c11']
  };
  const nutsSeeds=new Set(['f04','f05','f06','f07','f09','f19','f21','f31','f32','f33']);
  const dessertDairy=new Set(['d13','d23','d24','s16']);
  const mealKind=mid=>mid==='sw'?'sw':mid==='b'?'b':mid?.startsWith('s')?'s':['l','d'].includes(mid)?'main':null;
  function mealFit(p,mid){
    const kind=mealKind(mid);
    if(!kind||!p)return 0;
    const sweet=p.c==='sweet'||sweetMain(p)||dessertDairy.has(p.i);
    if(kind==='sw')return sweet||p.c==='fruit'?0:p.c==='dairy'&&!p.add||nutsSeeds.has(p.i)?1:2;
    if(p.ml)return kind==='main'?2:1;
    if(kind==='b')return p.meal==='b'||(p.brk&&p.c!=='fruit')?0:p.meal==='s'||p.c==='fruit'||p.c==='dairy'||['f13','f23','f28','dpcream'].includes(p.i)?1:2;
    if(kind==='s')return p.meal==='s'||p.c==='fruit'||(p.c==='dairy'&&!p.add)||nutsSeeds.has(p.i)?0:p.meal==='b'||p.brk||sweet?1:2;
    if(p.recipe)return p.meal==='b'||p.meal==='s'||p.meal==='manual'||sweet?2:0;
    return ['protein','carb','veg'].includes(p.c)&&!p.brk||['protein','carb'].includes(p.c)?0:p.c==='fat'||p.c==='dairy'?1:2;
  }
  let filterMode='popular';
  function refreshOptions(){
    const form=byId('dpChoose'), select=form.elements.food, value=select.value;
    search=foodSearchKey(form.elements.query.value);
    const limit=p=>current?.mid==='extra'||limitAllows(p,state.activeDay,draft().days[state.activeDay],current?.old);
    const b=log(), fav=b.favorites||[], recent=b.recent||[];
    const all=[...catalog(),...PRODUCTS.filter(p=>!p.recipe&&!p.season).filter(p=>available(p))].filter(limit);
    let ranked=all.map(p=>({p,n:foodSearchRank(p,search,name(p))})).filter(x=>x.n>=0);
    if(!search&&filterMode==='recent')ranked=ranked.filter(x=>recent.includes(x.p.i));
    if(!search&&filterMode==='favorites')ranked=ranked.filter(x=>fav.includes(x.p.i));
    const pos=(xs,id)=>xs.includes(id)?xs.indexOf(id):999;
    const mid=current?.mid, kind=mealKind(mid), top=kind?mealPopular[kind]:popular;
    const fit=new Map(ranked.map(x=>[x.p.i,mealFit(x.p,mid)]));
    if(!search&&filterMode==='popular'&&kind)ranked=ranked.filter(x=>fit.get(x.p.i)===0);
    ranked.sort((a,b)=>b.n-a.n||
      (filterMode==='recent'?pos(recent,a.p.i)-pos(recent,b.p.i):0)||
      (search?pos(popular,a.p.i)-pos(popular,b.p.i):fit.get(a.p.i)-fit.get(b.p.i)||pos(top,a.p.i)-pos(top,b.p.i))||
      pos(recent,a.p.i)-pos(recent,b.p.i)||name(a.p).localeCompare(name(b.p)));
    const limitShown=search?14:filterMode==='all'?24:10;
    select.innerHTML='<option value=""></option>'+all.map(option).join('');
    if(all.some(p=>p.i===value))select.value=value;
    byId('dpSearchMatches').hidden=false;
    byId('dpSearchCount').textContent=ranked.length?
      tr('Знайдено: ','Matches: ')+ranked.length+(ranked.length>limitShown?tr(' · показано '+limitShown+', звузьте пошук',' · showing '+limitShown+', refine the search'):''):
      tr('Нічого не знайдено серед доступних позицій.','No matching available items.');
    byId('dpSearchList').innerHTML=ranked.slice(0,limitShown).map(({p})=>
      '<div class="dp-search-option"><button type="button" class="btn" data-dp-match="'+escape(p.i)+'" aria-pressed="'+(p.i===select.value)+'">'+
      escape(name(p))+' <small>'+portionText(p,defaultServing(p))+(p.estimate?tr(' · орієнтовний склад',' · estimated values'):'')+'</small></button>'+
      '<button type="button" class="btn dp-star" data-dp-favorite="'+escape(p.i)+'" aria-label="'+escape(tr('Улюблене: ','Favorite: ')+name(p))+'" aria-pressed="'+fav.includes(p.i)+'">'+(fav.includes(p.i)?'★':'☆')+'</button></div>').join('');
    byId('dpSearchFilters').hidden=!!search;
    byId('dpSearchFilters').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filterMode)));
  }
  const gramsHtml=(p,g)=>fmtN(g)+' '+unit(p)+basis(p);
  const houseUnit=p=>{
    if((p?.c==='sweet'||dessertDairy.has(p?.i))&&p.u&&p.un==='шт.')return {g:p.u,label:tr('шт.','pcs'),input:tr('Штуки','Pieces')};
    if(p?.i==='dp-eggs-whole'||p?.i==='p18')return {g:55,label:tr('шт.','pcs'),input:tr('Штуки','Pieces')};
    if(p?.u&&p.un==='скиб.')return {g:p.u,label:tr('скиб.','slices'),input:tr('Скибки','Slices')};
    if(p?.ml){const g=p.recipe?.yieldG||({'dpcoffee':200,'dptea':200,'d01':250}[p.i]??250);
      return {g,label:tr('чаш.','cups'),input:tr('Чашки','Cups')};}
    return null;
  };
  const portionText=(p,g,shopping=false)=>{
    const u=houseUnit(p);
    if(!u)return gramsHtml(p,g);
    const n=g/u.g;
    if(!shopping&&Math.abs(n*4-Math.round(n*4))>0.002)return gramsHtml(p,g);
    const display=Number.isInteger(n)?n:Math.round(n*100)/100;
    return (shopping&&!Number.isInteger(n)?'≈ ':'')+display.toLocaleString(window.nutriLanguage==='en'?'en':'uk')+' '+u.label;
  };
  // Keep the numeric serving separate from its preparation basis in meal rows.
  const menuPortion=(p,g)=>{
    const text=portionText(p,g), detail=basis(p);
    const hasDetail=detail&&text.endsWith(detail);
    const amount=hasDetail?text.slice(0,-detail.length):text;
    const caption=p?.raw?tr('сира вага','raw weight'):
      p?.dry?tr('суха вага','dry weight'):tr('готова страва','cooked dish');
    return '<small class="dp-portion"><b>'+escape(amount)+'</b>'+
      (hasDetail?' <span class="dp-portion-basis">'+escape(caption)+'</span>':'')+'</small>';
  };
  const portionExact=(p,g)=>{const s=portionText(p,g,true),exact=gramsHtml(p,g);return s===exact?s:s+' ('+exact+')';};
  /* Для магазину округлюємо вгору до практичних кількостей. Сам план і щоденник рахують точні грами. */
  function buyPortion(p,g){
    if(p.i==='p18'||p.i==='dp-eggs-whole')return Math.max(1,Math.ceil(g/55-1e-9))+' '+tr('шт.','pcs');
    const u=houseUnit(p);
    if(u&&p.un==='скиб.')return Math.max(1,Math.ceil(g/u.g-1e-9))+' '+u.label;
    const step=g<50?5:g<500?10:g<2000?50:100, r=Math.max(step,Math.ceil(g/step-1e-9)*step);
    const ml=unit(p)===tr('мл','ml'), loc=window.nutriLanguage==='en'?'en':'uk';
    const text=r>=1000?(r/1000).toLocaleString(loc,{maximumFractionDigits:2})+' '+(ml?tr('л','l'):tr('кг','kg')):r+' '+unit(p);
    return text+basis(p);
  }
  function pickerQuantity(p,g=null){
    const f=byId('dpChoose'), u=houseUnit(p);
    g=g??(p?defaultServing(p):null);
    const box=byId('dpUnitControl'), measure=f.elements.measure;
    box.hidden=!u;
    measure.options[0].textContent=unit(p);
    measure.options[1].textContent=u?.input||'';
    if(u){byId('dpUnitSize').textContent=tr('1 ','1 ')+u.label+' = '+u.g+' '+unit(p);measure.value=g!=null&&(Math.abs(g/u.g*4-Math.round(g/u.g*4))>0.002||(['p18','dp-eggs-whole'].includes(p?.i)&&g%u.g!==0))?'mass':'unit';}
    else measure.value='mass';
    setPickerGram(p,g??(p?defaultServing(p):null));
  }
  function setPickerGram(p,g){
    const f=byId('dpChoose'), n=f.elements.grams, m=f.elements.measure.value, u=houseUnit(p);
    const scale=m==='unit'&&u?u.g:1;
    n.min=scale===1?'1':p?.i==='p18'||p?.i==='dp-eggs-whole'?'1':'0.25';
    n.max=String(Math.floor(1500/scale*4)/4);
    n.step=scale===1||p?.i==='p18'||p?.i==='dp-eggs-whole'?'1':'0.25';
    n.inputMode=scale===1?'numeric':'decimal';
    n.value=g==null?'':String(scale===1?g:Math.round(g/scale*4)/4);
    byId('dpGramLabel').textContent=scale===1?unit(p)+basis(p):u.label;
    if(current)current.scale=scale;
  }
  function recipeHtml(recipe,portion,p){
    return '<div class="dp-recipe"><p>'+
      tr('Вихід: ','Cooked yield: ')+recipe.yieldG+' '+tr('г','g')+' · '+tr('нижче: на вашу порцію','below: for your serving')+'</p>'+
      '<ul>'+Object.entries(recipe.parts).map(([id,g])=>{
        const q=ingredient(id)||grocery(id);return '<li>'+escape(q?name(q):id)+' · '+portionExact(q,fmtN(g*portion/recipe.yieldG))+'</li>';
      }).join('')+'</ul>'+(p.rc?'<p>'+escape(window.nutriLanguage==='en'?(window.NUTRI_EN?.[p.rc]||p.rc):p.rc)+'</p>':'')+
      '<small>'+tr('Значення орієнтовні: залежать від рецепта та фактичного виходу.','Values are estimates and depend on ingredients and cooked yield.')+'</small></div>';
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
  /* Складник рецептів «томати у власному соку» і продукт v41 — одне й те саме. */
  const STOCK_ALIAS={tomato:'v41',v41:'tomato'};
  const pantryHas=id=>draft().pantry.includes(id)||!!STOCK_ALIAS[id]&&draft().pantry.includes(STOCK_ALIAS[id]);
  function shopping(){
    return [...weeklyCart()].map(([id,g])=>[ingredient(id)||get(id),g]).filter(([p])=>p)
      .sort(([a],[b])=>name(a).localeCompare(name(b)));
  }
  // Exact ingredient weights, before rounding for display. Unknown amount means "enough".
  const capacity=id=>!pantryHas(id)?0:draft().amounts?.[id]??Infinity;
  const shortage=(id,grams)=>grams>capacity(id)+1e-6?grams-capacity(id):0;
  const measured=()=>Object.keys(draft().amounts||{}).length>0;
  function requirements(list){
    const totals=new Map();
    for(const r of list)for(const [id,g] of cartParts(r,item(r)))totals.set(id,(totals.get(id)||0)+g);
    return totals;
  }
  function missingFor(list,used){
    const missing=[];
    for(const [id,g] of requirements(list)){
      if(shortage(id,g+(used.get(id)||0)))missing.push(id);
    }
    return missing;
  }
  function enoughStock(di,day,extra,force=false){
    if(!force&&!onlyHome())return true;
    if(!measured())return extra.every(r=>!!get(r.id)&&(r.parts?Object.keys(r.parts):partsOf(get(r.id))).every(pantryHas));
    return !missingFor(extra,weeklyCart(di,day)).length;
  }
  function purchases(list=shopping()){
    return list.flatMap(([p,g])=>{
      const need=shortage(p.i,g);
      return need?[[p,need]]:[];
    });
  }
  /* Список для магазину: варене перераховуємо в сире чи сухе й складаємо з таким самим продуктом.
     need — скільки докупити з урахуванням запасів обох видів. */
  function buyRows(){
    const map=new Map();
    for(const [id,g] of weeklyCart()){
      if(!(ingredient(id)||get(id)))continue;
      const parts=buyParts(id);
      for(const [target,ratio] of parts){
        if(!map.has(target))map.set(target,{p:ingredient(target)||get(target),g:0,cooked:0,own:0,ids:[],from:[]});
        const row=map.get(target);
        /* Позначене масло не означає, що вдома є все пюре: для страви з кількох продуктів позначаємо лише сам продукт. */
        row.ids.push(parts.length>1?target:id);row.from.push(id);row.g+=g*ratio;
        if(id===target)row.own+=g;else row.cooked+=shortage(id,g)*ratio;
      }
    }
    return [...map].map(([target,row])=>({...row,ids:[...new Set(row.ids)],need:shortage(target,row.own+row.cooked),
      stocked:[target,...row.from].some(pantryHas)})).sort((a,b)=>name(a.p).localeCompare(name(b.p)));
  }
  const buyIds=ids=>[...new Set(ids.flatMap(id=>buyParts(id).map(([target])=>target)))];
  const toBuy=()=>buyRows().filter(x=>x.need).map(x=>[x.p,x.need]);
  const pieceWeight=id=>({p18:55,v01:100,v02:120,r01:150,r02:120})[id]||0;
  const quantityUnit=id=>pieceWeight(id)?tr('шт.','pcs'):unit(ingredient(id));
  function quantityText(id){
    const g=capacity(id);
    return Number.isFinite(g)?fmtN(g/(pieceWeight(id)||1))+' '+quantityUnit(id):tr('Вистачає','Enough');
  }
  // Compare a new plan with the original so a saved manual excess never grows.
  function exceedsInventory(days,original){
    const prior=requirements(original.flatMap(idsOf));
    for(const [id,g] of requirements(days.flatMap(idsOf))){
      if(shortage(id,g)&&g>(prior.get(id)||0)+1e-6)return true;
    }
    return false;
  }


  const cartText=n=>n===0?tr('0 нових позицій','0 new shopping items'):
    '+'+n+tr(' до списку покупок',' new shopping '+(n===1?'item':'items'));
  function cartBadge(change){
    const planned=new Set(toBuy().map(([p])=>p.i)), more=change.more||change.added.length>0;
    const added=buyIds(change.added).filter(id=>!planned.has(id)), removed=change.removed;
    return '<p class="dp-cart-impact" data-cart-added="'+added.length+'"><b>'+cartText(added.length)+'</b>'+
      (added.length?' · '+escape(added.map(id=>name(ingredient(id)||get(id))).join(', ')):'')+
      (removed.length?' · −'+removed.length+tr(' зі списку',' from list'):'')+
      (more?'<small>'+tr('Кількість уже запланованих продуктів може зрости.','You may need more of items already on the list.')+'</small>':'')+'</p>';
  }
  // Additive completion for a filled day. Never change an existing row to make the math fit.
  function canAdd(mid,list,row,t){
    const p=get(row.id);
    if(p.i==='v36'||p.i==='v34'||p.i==='v20'||p.i==='v22'||p.i==='f27')return false;
    if(list.some(r=>r.id===row.id)||!plateFits(mid,[...list,row],t))return false;
    if(mainSlot(mid)&&sweetFood(p))return false;
    if(p.raw&&list.some(r=>(r.parts||get(r.id)?.recipe?.parts)?.[p.i]))return false;
    if(!mainSlot(mid)&&(p.raw||p.oil||p.dry&&p.i!=='c04'||p.i==='c11'))return false;
    if(mid==='l'&&state.settings.cold&&(p.raw||p.dry))return false;
    return true;
  }
  function topUpOptions(day,di,t,automatic=false){
    const before=total(day), gap=t.kcal-before.k;
    const empty=[null,null];
    if(!readyToBalance(day,t)||gap<50||idsOf(day).some(r=>!item(r)))return empty;
    const planned=weeklyCart(di,day), stocked=new Set([...planned.keys(),...planningStock()]);
    const goal=target(t);
    // These are planning tolerances, not medical limits. Never materially increase
    // a macro that was already over its target before opening the preview.
    const allowed={k:t.kcal+Math.min(35,t.kcal*0.01)};
    for(const key of ['p','f','cb']){
      const slack=Math.max(1,Math.min(key==='cb'?12:5,goal[key]*0.05));
      allowed[key]=before[key]>=goal[key]?before[key]+1.5:goal[key]+slack;
    }
    // Автоматичне складання великої норми з помітним недобором: енергію добираємо звичайною їжею (хліб, крупи,
    // картопля), а в ній теж є трохи білка й жиру. Дозволяємо їм зрости пропорційно доданій енергії, не більше.
    // Те саме для «Лише з наявного», де вибір продуктів малий. Перегляд «Доповнити» для людини лишається суворим.
    if(automatic&&(t.kcal>2800||onlyHome())&&gap>.06*t.kcal){
      allowed.p=Math.max(allowed.p,1.12*goal.p,before.p+.12*gap/4);
      allowed.f=Math.max(allowed.f,before.f+.2*gap/9);
    }
    const within=x=>['k','p','f','cb'].every(k=>x[k]<=allowed[k]+1e-7);
    const rank=x=>{
      const d=k=>Math.max(0,goal[k]-x.tot[k])/Math.max(1,goal[k]);
      const energy=Math.abs(x.tot.k-t.kcal)/Math.max(1,gap);
      const fatMin=Math.max(t.fatMin||0,0.2*x.tot.k/9);
      return 2.4*energy**2+3.3*d('p')**2+1.25*d('f')**2+0.65*d('cb')**2+0.45*d('fb')**2+
        0.7*(Math.max(0,fatMin-x.tot.f)/Math.max(1,t.fat))**2+0.006*x.list.length;
    };
    // Only an explicit preview can add an extra item beside a locked serving.
    const mids=getPlan().filter(m=>m.id!=='sw'&&!isDone(di,m.id)&&rows(day,m.id).length<14&&
      (!automatic||!rows(day,m.id).some(r=>r.lock)));
    if(!mids.length)return empty;
    const otherBySlot=new Map(mids.map(m=>[m.id,dailyLoad(day,m.id)]));
    const common=[...presets,'p20','f03','f04','f05','f06','f07','f08','f19','f21','f29','c10','c14','c25'];
    const ids=[...new Set([...idsOf(day).map(r=>r.id),...stocked,...common])];
    const picks=[];
    for(const id of ids){
      const p=get(id);
      if(!p||avoided(id)||!inBudget(p)||!available(p)||(!p.recipe&&(p.c==='sweet'||p.manualOnly||p.season))||!limitAllows(p,di,day))continue;
      const sample=item({id,g:100});
      if(!sample||sample.tot.k<20)continue;
      const need=cartParts({id,g:100},sample).map(([key])=>key).filter(key=>!stocked.has(key));
      if(need.length>1)continue;
      const [usualMin,usualMax]=rawBounds(p);
      const sliced=p.u&&(p.un==='скиб.'||p.un==='шт.')&&p.c==='carb';
      const hi=Math.min(suggestedCap(p),p.oil?Math.min(15,usualMax):p.c==='fat'&&p.k>=400?Math.min(45,usualMax):
        sliced?Math.min(3*p.u,usualMax):p.dish?Math.min(420,usualMax):p.dry?Math.min(100,usualMax):Math.min(240,usualMax));
      const lo=p.oil?5:Math.min(hi,usualMin);
      const fits={k:allowed.k-before.k,p:allowed.p-before.p,f:allowed.f-before.f,cb:allowed.cb-before.cb};
      const byMacro=Math.min(hi,...['k','p','f','cb'].map(k=>sample.tot[k]>0?100*fits[k]/sample.tot[k]:Infinity));
      if(byMacro<lo)continue;
      const step=p.oil?1:5;
      const portions=new Set([lo,...[0.32,0.55,0.77,1].map(x=>Math.floor(byMacro*x/step)*step)]);
      for(let g of portions){
        if(p.i==='dp-eggs-whole')g=Math.round(g/55)*55;
        else if(p.u&&p.iw)g=snapUnitGrams(p,g,lo,hi);
        if(!isGram(g)||g<lo||g>hi)continue;
        const n=sum(zero(),sample.tot,g/100);
        if(n.k<18||!within(sum(before,n)))continue;
        const row={id,g,lock:false};
        const slots=mids.filter(m=>fitsMeal(p,m.id)&&canAdd(m.id,rows(day,m.id),row,t)&&
          fitsDay(otherBySlot.get(m.id),mealLoad(requirements([...rows(day,m.id),row]))));
        if(!slots.length)continue;
        const extra=cartParts(row,sample);
        const missing=extra.filter(([k,g])=>shortage(k,(planned.get(k)||0)+g));
        if(onlyHome()&&missing.length)continue;
        const fresh=missing.filter(([k])=>!shortage(k,planned.get(k)||0));
        if(fresh.length<=1)picks.push({row,p,n,slots,needs:fresh[0]?.[0]||null});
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
        for(const winner of ranked){
          if(best[i]&&winner.s>=best[i].s)break;
          if(winner.tot.k-before.k<Math.min(60,gap*0.32))continue;
          const entries=place(winner);
          if(entries){best[i]={...winner,entries};break;}
        }
        beam.push(...ranked.slice(0,30));
      }
      if(!beam.length)break;
    }
    function place(x){
      const extra=requirements(x.list.map(a=>a.row));
      for(const [id,g] of extra){
        const used=planned.get(id)||0;
        if(shortage(id,used+g)&&(onlyHome()||(!shortage(id,used)&&id!==x.newKey)))return null;
      }
      const plannedAdds=[];
      for(const a of x.list.slice().sort((a,b)=>a.slots.length-b.slots.length||b.n.k-a.n.k)){
        if(cappedFoods(a.p).length&&!limitAllows(a.p,di,{...day,sw:[...rows(day,'sw'),...plannedAdds.map(e=>e.row)]}))return null;
        const main=(a.p.dish&&!a.p.brk&&a.p.meal!=='s'&&a.p.meal!=='b')||a.p.oil||a.p.raw||a.p.dry;
        const preferred=main?['d','l','b']:['s1','s2','b','d','l'];
        const savory=m=>[...rows(day,m.id),...plannedAdds.filter(e=>e.mid===m.id).map(e=>e.row)].some(r=>{
          const p=get(r.id);return p&&(['c01','c02','c03','c10','c11'].includes(p.i)||
            p.raw||p.c==='veg'||(p.dish&&!p.brk&&p.meal!=='s'&&p.meal!=='b'));
        });
        const penalty=m=>(a.p.oil&&!savory(m)?2:0)+(gap>=420&&plannedAdds.some(e=>e.mid===m.id)?1:0)
          +0.1*(preferred.indexOf(m.id)<0?5:preferred.indexOf(m.id));
        const possible=a.slots.filter(m=>canAdd(m.id,[...rows(day,m.id),...plannedAdds.filter(e=>e.mid===m.id).map(e=>e.row)],a.row,t));
        const family=meaningfulKeys(a.row), keysFor=m=>usedKeys([...rows(day,m.id),...plannedAdds.filter(e=>e.mid===m.id).map(e=>e.row)]);
        const targetMeal=possible.sort((m,n)=>(penalty(m)+2*duplicates(family,keysFor(m)))-(penalty(n)+2*duplicates(family,keysFor(n))))[0];
        if(!targetMeal)return null;

        plannedAdds.push({mid:targetMeal.id,row:a.row,p:a.p});
      }
      const updated={...day};
      for(const {mid,row} of plannedAdds)updated[mid]=[...rows(updated,mid),row];
      if(plannedAdds.some(({mid})=>!fitsDaily(updated,mid,updated[mid])))return null;
      return plannedAdds;
    }
    return best.map(x=>{
      if(!x)return null;
      const plannedAdds=x.entries;
      return {entries:plannedAdds,after:x.tot,added:x.newKey?[x.newKey]:[],removed:[],
        more:x.list.some(a=>cartParts(a.row,item(a.row)).some(([k])=>shortage(k,planned.get(k)||0))),
         extra:[...plannedAdds.reduce((m,e)=>{for(const [k,g] of cartParts(e.row,item(e.row)))m.set(k,(m.get(k)||0)+g);return m;},new Map())]};
    });
  }
  let topUp=null;
  function topUpKey(di,day,t){
    // Any changed draft/target, restriction or weekly shopping context invalidates the preview.
    return JSON.stringify([proposalSignature(di,day,t),t.fib,t.fatMin,calcTargets().calcW,state.profile.diet,
      state.settings.strict,state.settings.powder,[...activeExcludedSet()].sort(),mealIds(),[...weeklyCart(di,day)].sort()]);
  }
  function topUpHtml(di,day,t,tot){
    if(!tot.k||!readyToBalance(day,t))return '';
    const gap=t.kcal-tot.k, valid=topUp?.store===draft()&&topUp.key===topUpKey(di,day,t);
    if(gap<50&&!valid)return '<p class="hint">'+tr('Калорії близько до цілі. Якщо БЖВ не збігаються з орієнтирами, перегляньте заміни нижче.','Energy is close to target. If macros differ from your targets, review swaps below.')+'</p>';
    return '<div class="dp-topup"><div class="dp-heading"><p class="hint">'+tr('До цілі: ','To target: ')+Math.max(0,Math.round(gap))+tr(' ккал',' kcal')+'</p>'+
      '<button type="button" class="btn primary" data-dp="topup" aria-expanded="'+valid+'" aria-controls="dpTopUpOptions">'+tr('Добрати до цілі','Top up to target')+'</button></div>'+
      '<div id="dpTopUpOptions" '+(valid?'':'hidden')+'>'+
      (valid?'<p class="hint">'+tr('Дві альтернативи. Уже внесені порції не зміняться. Обери лише один варіант.','Two alternatives. Existing servings stay unchanged. Choose at most one.')+'</p><div class="dp-topup-grid">'+
        topUp.options.map((x,i)=>{
          const title=i?tr('З однією новою покупкою','One new shopping item'):tr('Без нових позицій у покупках','No new shopping items');
          if(!x)return '<article class="dp-card"><h5>'+title+'</h5><p class="hint">'+tr('Доречного варіанта не знайдено.','No suitable option found.')+'</p></article>';
          const rest=Math.round(t.kcal-x.after.k);
          return '<article class="dp-card" data-dp-topup="'+i+'"><h5>'+title+'</h5><ul>'+
            x.entries.map(({mid,row,p})=>'<li><b>'+escape(name(p))+' · '+portionText(p,row.g)+'</b> <small>· '+
              escape(getPlan().find(m=>m.id===mid).name)+(p.oil?tr(' · до страви',' · add to food'):'')+'</small></li>').join('')+
            '</ul>'+cartBadge(x)+(x.extra.length?'<details><summary>'+tr('Скільки додаткових продуктів потрібно','Additional ingredient amounts')+'</summary><ul>'+
               x.extra.map(([id,g])=>{const p=ingredient(id)||get(id);return '<li>'+escape(name(p))+' · '+portionExact(p,g)+'</li>';}).join('')+'</ul></details>':'')+
               '<p><b>'+tr('Після додавання','After adding')+'</b></p>'+nutrientHtml(x.after,t)+
            '<p class="hint">'+(rest>0?tr('Ще залишиться: ','Still short by: ')+rest+tr(' ккал',' kcal'):
              rest<0?tr('На ','By ')+(-rest)+tr(' ккал вище орієнтира',' kcal above target'):tr('На цілі за калоріями','On the energy target'))+'</p>'+
            '<button type="button" class="btn primary" data-dp="topup-apply" data-index="'+i+'">'+tr('Додати цей варіант','Add this option')+'</button></article>';
        }).join('')+'</div>':'')+'</div></div>';
  }
  function rerender(){render();saveLocal();}
  function editDay(day,msg='',mid=null){
    undo={draft:draft(),di:state.activeDay,day:copy(draft().days[state.activeDay]),mid};
    draft().days[state.activeDay]=day;notice=mid?'':msg;cardNote=mid?msg:'';muted='';rerender();
  }
  let cardNote='';
  let bound=false, renderedDay=null, completion=null, swap=null, stockOpen=false;
  const homeShort=['p01','p18','c01','c11','c04','c02','c13','v01','v02','v08','r01','f02','p09','vp07','d05'];
  const swapKey=(di,day,t,mid)=>JSON.stringify([modalKey(di,day,t,mid),draft().pantry,
    draft().days, state.settings.quick,state.settings.budget,state.settings.cold,isDone(di,mid)]);
  // A suggestion is not part of the plan or shopping list until accepted.
  // Only standalone desserts (no toppings, energy drinks or cooking ingredients).
  const dessertCaps={
    s01:35,s02:35,s03:66,s04:50,s05:50,s07:35,s08:54,s09:120,s10:80,s11:100,
    s12:35,s13:45,s16:45,s20:60,s21:50,s22:60,s23:42,s24:40,s31:70,s36:70,
    s43:44,s47:60,s48:35,s50:35,d13:150,d23:200,d24:150
  };
  function treatRoom(day,full){
    const kept=rows(day,'sw').filter(r=>r.lock);
    const base={...day,sw:kept};
    const room=Math.min(full.kcal*treatShare()-mealEnergy(base,'sw').k,full.kcal-total(base).k);
    return {base,room:Math.max(0,Math.floor(room+1e-7))};
  }
  function treatChoices(day,di,full,home=onlyHome()){
    if(!treatShare()||isDone(di,'sw')||!mandatory().every(m=>rows(day,m.id).length||isDone(di,m.id)))return [];
    const {base,room}=treatRoom(day,full);
    if(!room||base.sw.length>=14||idsOf(base).some(r=>!item(r)))return [];
    const reserved=weeklyCart(di,base), used=new Set(rows(day,'sw').map(r=>r.id));
    const stockFirst=home||pantryMode()==='prefer', options=[];
    const repeats=new Map();
    draft().days.forEach((d,i)=>{
      if(i!==di)for(const r of rows(d,'sw'))repeats.set(r.id,(repeats.get(r.id)||0)+1);
    });
    for(const p of PRODUCTS){
      const id=p.i, fruit=p.c==='fruit'&&p.k<=150;
      if(!fruit&&!Object.hasOwn(dessertCaps,id))continue;
      if(used.has(id)||p.manualOnly||p.recipe||p.ml||!p.k||!available(p)||!fitsMeal(p,'sw')||!limitAllows(p,di,base))continue;
      const left=Math.max(0,capacity(id)-(reserved.get(id)||0));
      const [min,max]=rawBounds(p), step=p.u&&(p.iw||p.un==='шт.')?p.u:5;
      const cap=Math.min(max,dessertCaps[id]??180,room*100/p.k);
      const portion=limit=>Math.floor((limit+1e-7)/step)*step;
      const stocked=portion(Math.min(cap,left));
      const g=stockFirst&&stocked>=min?stocked:portion(cap);
      if(g<min||!isGram(g)||home&&g>left)continue;
      const row={id,g,lock:false}, next={...base,sw:[...base.sw,row]};
      if(!fitsDaily(next,'sw',next.sw))continue;
      const kcal=p.k*g/100, after=total(next), atHome=g<=left;
      const rank=(stockFirst&&!atHome?5:0)+(fruit&&!liked(id)?2:0)+(repeats.get(id)||0)*.45+
        (liked(id)?-.65:0)+Math.abs(room-kcal)/room+.25*score(after,full);
      options.push({rank,entries:[row],title:name(p),after,kcal:Math.round(kcal),missing:atHome?[]:[id],
        serving:portionExact(p,g),tag:atHome?'home':''});
    }
    options.sort((a,b)=>a.rank-b.rank);
    return options;
  }
  /* Смаколик додаємо автоматично. Якщо його порція менша за резерв (стелі десертів),
     основні прийоми доводимо до повної норми, щоб день не недобирав енергії. */
  function withTreat(day,di,full){
    if(!draft().autoTreat||rows(day,'sw').length)return day;
    // Без відповідного смаколику (наприклад, «Лише з наявного») основні прийоми покривають усю норму.
    const option=treatChoices(day,di,full)[0];
    let next=option?{...day,sw:option.entries}:day;
    if(!mandatory().every(m=>rows(next,m.id).length||isDone(di,m.id)))return next;
    // Повна норма — стеля: доведений день не має її перевищувати.
    const within=x=>total(x).k<=full.kcal+1e-7;
    if(total(next).k<.95*full.kcal){const tuned=tuneServings(next,day,di,full);if(within(tuned))next=tuned;}
    for(let n=0;n<4&&total(next).k<.94*full.kcal;n++){
      const [own,fresh]=topUpOptions(next,di,full,true), x=own||fresh;
      if(!x)break;
      const added={...next};for(const e of x.entries)added[e.mid]=[...rows(added,e.mid),e.row];
      if(!within(added))break;
      next=added;
    }
    return next;
  }
  function treatPreview(option,day,full){
    const {room}=treatRoom(day,full);
    if(!option){
      const msg=!mandatory().every(m=>rows(day,m.id).length)?tr('Спочатку заповніть основні прийоми їжі.','Complete the main meals first.'):
        !room?tr('Вільних калорій на смаколик немає.','No calories left for a treat.'):
        onlyHome()?tr('Немає відповідної порції в холодильнику.','No suitable serving in your fridge.'):
        tr('Немає відповідної порції в межах залишку.','No serving fits the remaining calories.');
      return '<p class="hint">'+msg+'</p>';
    }
    return '<div class="dp-treat-preview"><small>'+tr('Пропозиція · до ','Suggestion · up to ')+room+tr(' ккал',' kcal')+'</small>'+
      '<strong>'+escape(option.title)+'</strong><span>'+escape(option.serving)+' · '+option.kcal+tr(' ккал',' kcal')+
      (!option.missing.length?tr(' · є вдома',' · at home'):'')+'</span></div>';
  }


  const maySwap=(di,day,mid)=>canEdit()&&!isDone(di,mid)&&
    (rows(day,mid).some(r=>!r.lock)||(mid==='sw'&&!rows(day,mid).length&&treatShare()>0));
  function swapOptions(day,m,di,t,onlyHome=false){
    if(!m||!maySwap(di,day,m.id))return [];
    if(m.id==='sw'){
      const full=calcTargets(), choices=treatChoices(day,di,full,onlyHome);
      const shown=!rows(day,'sw').length?treatChoices(day,di,full)[0]?.entries[0].id:null;
      return choices.filter(x=>x.entries[0].id!==shown).slice(0,5);
    }
    const mid=m.id,list=rows(day,mid),fixed=list.filter(r=>r.lock);
    if(fixed.some(r=>!item(r)))return [];
    const unchanged={...day,[mid]:fixed}, rest=total(unchanged), prev=total(day), full=calcTargets();
    const fullMeal=(t.whole??t.kcal)*m.share, kept=mealEnergy(unchanged,mid).k;
    const old=Math.max(0,prev.k-rest.k);
    const goal=Math.max(65,Math.min(fullMeal*1.17-kept, t.kcal-rest.k>0?t.kcal-rest.k:old));
    if(kept>=fullMeal*.94||fixed.length>=14)return [];
    const useStock=onlyHome||planningStock().length>0;
    const reserved=weeklyCart(di,unchanged);
    const kind=mid==='b'?'b':mid.startsWith('s')?'s':mid==='l'&&state.settings.cold?'cold':'main';
    const groups=mealOptions[kind];
    const sig=arr=>arr.map(r=>r.id).sort().join('/');
    const oldSet=sig(list), seen=new Map(), other=dailyLoad(day,mid);
    const valid=n=>fitsMeal(n,mid)&&limitAllows(n,di,unchanged)&&available(n)&&!fixed.some(r=>r.id===n.i);
    const add=(entries,title)=>{
      if(!entries.length||entries.length+fixed.length>14||!plateFits(mid,[...fixed,...entries],t)||!fitsDay(other,mealLoad(requirements([...fixed,...entries]))))return;
      const xs=entries.map(item);
      if(xs.some(x=>!x)||sig([...fixed,...entries])===oldSet)return;
      const gain=xs.reduce((a,x)=>sum(a,x.tot),zero()), after=sum(rest,gain);
      if(gain.k<Math.max(45,goal*.54)||gain.k>goal*1.35+15||
        Math.abs(after.k-t.kcal)>Math.max(.09*t.kcal,Math.abs(prev.k-t.kcal)+.025*t.kcal)||
        after.p<prev.p-Math.max(10,t.prot*.075)&&after.p<t.prot*.93||
        after.f>Math.max(t.fat*1.16,prev.f+6)||
        after.cb>Math.max(t.carb*1.17,prev.cb+22))return;
      const missing=missingFor(entries,reserved);
      if((onlyHome||pantryMode()==='only')&&missing.length)return;
      const k=sig(entries), fit=score(after,t)+.5*Math.abs(gain.k-goal)/Math.max(120,fullMeal);
      const level=dayStatus({...unchanged,[mid]:[...fixed,...entries]},di,full);
      const record={entries,after,missing,title,fit,level:level.level,issues:level.issues,
        partsCount:new Set(entries.flatMap(r=>partsOf(get(r.id)))).size,
        minutes:Math.max(...entries.map(r=>activeTime(get(r.id)))),
        family:partsOf(get(entries[0].id)).filter(id=>!ingredient(id)?.oil).sort().join(','),
        taste:plateCost([...fixed,...entries])+entries.reduce((s,r)=>s+preference(get(r.id)),0),kcal:Math.round(gain.k+kept)};
      if(!seen.has(k)||seen.get(k).fit>fit)seen.set(k,record);
    };
    const oldKeys=usedKeys(fixed);
    for(const group of groups){
      const ps=group.map(([id])=>get(id));
      if(!ps.every(p=>valid(p)&&!duplicates(meaningfulKeys({id:p.i,g:100}),oldKeys)))continue;
      const atBase=group.map(([id,g])=>item({id,g})?.tot.k||0).reduce((a,b)=>a+b,0);
      if(!atBase)continue;
      for(const mult of [1,.88,1.12]){
        const f=Math.max(.55,Math.min(1.75,goal/atBase*mult));
        const entries=group.map(([id,g],i)=>{
          const p=ps[i],hi=suggestedCap(p),lo=Math.min(hi,rawBounds(p)[0]);
          let q=Math.max(lo,Math.min(hi,5*Math.round(f*g/5)));
          if(p.u)q=snapUnitGrams(p,q,lo,hi);
          return {id,g:Math.round(q),lock:false};
        });
        if(entries.every(r=>isGram(r.g)))add(entries,ps.slice(0,2).map(name).join(' + '));
      }
    }
    for(const p of autoFoods(mid).filter(p=>valid(p)&&!duplicates(meaningfulKeys({id:p.i,g:100}),oldKeys))){
      if((mid==='d'||mid==='l')&&sweetMain(p))continue;
      for(const mult of [1,.86,1.14]){
        const g=recommendedGrams(p,goal*mult,mid,t);
        if(g)add([{id:p.i,g,lock:false}],name(p));
      }
    }
    for(const entries of stockPlates(mid,goal,t,reserved)){
      if(entries.every(r=>valid(get(r.id))))add(entries,entries.slice(0,2).map(r=>name(get(r.id))).join(' + '));
    }

    const arr=[], sorted=[...seen.values()].sort((a,b)=>{
      if(useStock){const zero=Number(!b.missing.length)-Number(!a.missing.length); if(zero)return zero;}
      return a.taste-b.taste+a.fit-b.fit+(useStock?(a.missing.length-b.missing.length)*.035:(a.partsCount-b.partsCount)*.006);
    });
    /* «Грецький йогурт із бананом» і «Йогурт грецький 2% + Банан» — та сама їжа. Лишаємо першу.
       Дві справжні страви з однаковим складом (різне приготування) не чіпаємо. */
    const made=new Map();
    for(const x of sorted){
      const k=[...new Set(x.entries.flatMap(r=>partsOf(get(r.id))))].sort().join('/');
      const plain=x.entries.every(r=>!get(r.id).recipe), same=made.get(k);
      if(same&&(plain||same.plain))continue;
      if(!same)made.set(k,{plain});
      arr.push(x);
    }
    /* Спершу лише заміни, після яких день лишається «Готовим»: найкраща за балансом, з того, що є вдома, і найшвидша.
       Інші варіанти показуємо окремо з попередженням. */
    const green=arr.filter(x=>x.level==='green'), picked=[], LIMIT=5;
    const current=new Set(list.filter(r=>!r.lock).map(r=>r.id));
    const fresh=x=>!x.entries.some(r=>current.has(r.id));
    const take=(x,tag)=>{if(x&&!picked.includes(x)&&picked.length<LIMIT)picked.push(Object.assign(x,{tag}));};
    take(green[0],'best');
    if(useStock)take(green.find(x=>!x.missing.length),'home');
    const distinct=x=>!picked.some(y=>x.family===y.family);
    const fastest=[...green].sort((a,b)=>a.minutes-b.minutes)[0];
    if(fastest&&distinct(fastest))take(fastest,'quick');
    /* Спершу справді інші страви, а не та сама з гарніром. */
    for(const x of green)if(distinct(x)&&fresh(x))take(x,'');
    for(const x of green)if(distinct(x))take(x,'');
    for(const x of green)if(fresh(x))take(x,'');
    for(const x of green)take(x,'');
    const others=arr.filter(x=>x.level!=="green").sort((a,b)=>Number(fresh(b))-Number(fresh(a))).slice(0,Math.max(0,Math.min(3,LIMIT-picked.length))).map(x=>Object.assign(x,{tag:'warn'}));
    return [...picked,...others];
  }
  const swapSummary=x=>Math.round(x.after.k)+tr(' ккал · Б ',' kcal · P ')+Math.round(x.after.p)+
    tr(' г · Ж ',' g · F ')+Math.round(x.after.f)+tr(' г · В ',' g · C ')+Math.round(x.after.cb)+tr(' г',' g');
  function swapHtml(day,m,di,t){
    if(swap?.store!==draft()||swap.mid!==m.id||swap.key!==swapKey(di,day,t,m.id)||!maySwap(di,day,m.id))return '';
    const a=swap.options,n=swap.selected, x=a[n];
    const label=escape(mealLabel(m)), adding=m.id==='sw'&&!rows(day,'sw').length;
    return '<div class="dp-sheet-backdrop" data-dp="swap-dismiss" data-mid="'+m.id+'" aria-hidden="true"></div>'+
      '<div class="dp-swap-panel dp-sheet" data-swap-panel="'+m.id+'" role="dialog" aria-modal="true" aria-labelledby="dp-sheet-title-'+m.id+'">'+
      '<div class="dp-sheet-head"><b id="dp-sheet-title-'+m.id+'">'+(m.id==='sw'?tr('Інший смаколик','Choose another treat'):tr('Замінити: ','Swap: ')+label)+'</b><button type="button" class="dp-sheet-close" data-dp="swap-dismiss" data-mid="'+m.id+'" aria-label="'+tr('Закрити','Close')+'">✕</button></div>'+
      '<label class="dp-swap-filter"><input type="checkbox" data-dp="swap-home" data-mid="'+m.id+'" '+(swap.only?'checked':'')+(onlyHome()?' disabled':'')+'> '+tr('Лише з того, що є','Only what I have')+'</label>'+
      (a.length?'<div class="dp-swap-options">'+a.map((o,i)=>(o.tag==='warn'&&a[i-1]?.tag!=='warn'?'<p class="hint dp-swap-warn-head">'+tr('Інші варіанти погіршують баланс дня:','Other options make the day less balanced:')+'</p>':'')+
        '<button type="button" class="dp-swap-option" data-dp="swap-preview" data-mid="'+m.id+'" data-index="'+i+'" data-level="'+o.level+'" aria-pressed="'+(i===n)+'">'+
        (o.tag&&o.tag!=='warn'?'<em class="dp-swap-tag">'+tr(...{best:['Найкращий баланс','Best balance'],home:['Є вдома','At home'],quick:['Найшвидше','Quickest']}[o.tag])+'</em>':'')+
        '<strong>'+escape(o.title)+'</strong><small>'+(o.serving?escape(o.serving)+' · '+o.kcal+tr(' ккал',' kcal'):o.kcal+tr(' ккал · ≈',' kcal · ≈')+o.minutes+tr(' хв роботи',' min hands-on'))+'</small>'+(o.tag==='warn'?'<small class="dp-swap-warn">'+tr('Потребує перевірки: ','Needs review: ')+escape(o.issues.join('; '))+'</small>':'')+'<small>'+
        (o.missing.length?o.serving?tr('Потрібно докупити','Purchase needed'):tr('Докупити: ','To buy: ')+escape(buyIds(o.missing).map(id=>name(ingredient(id)||get(id))).join(', ')):tr('Є вдома · без покупок','At home · no shopping'))+'</small></button>').join('')+'</div>':
        '<p class="hint">'+(swap.only?tr('З позначених запасів немає збалансованої заміни. Перевірте розділ «Що є вдома».','No balanced swap from marked stock. Check “What I have at home”.'):tr('Не знайшлося доречної заміни без погіршення балансу. Порції залишилися як є.','No suitable swap without worsening balance. Servings are unchanged.'))+'</p>')+
      (x?'<div class="dp-swap-preview" aria-live="polite"><div class="dp-mini-plate" aria-hidden="true"></div><div><b>'+tr('Нова порція','New serving')+'</b><ul>'+
        x.entries.map(r=>'<li><span>'+escape(name(get(r.id)))+'</span><strong>'+portionExact(get(r.id),r.g)+'</strong></li>').join('')+'</ul>'+
        '<p class="hint">'+(adding?tr('За день із десертом · ','Day with treat · '):tr('За день після заміни: ','Day after swap: '))+swapSummary(x)+'</p></div></div>':'')+
      '<div class="dp-actions">'+(x?'<button type="button" class="btn primary" data-dp="swap-apply" data-mid="'+m.id+'">'+(adding?tr('Додати в меню','Add to plan'):tr('Підтвердити заміну','Confirm swap'))+'</button>':'')+
      '<button type="button" class="btn" data-dp="swap-close" data-mid="'+m.id+'">'+tr('Залишити як є','Keep current meal')+'</button></div></div>';
  }
  const pantryModes={
    prefer:['Спершу з наявного','Use what I have first'],
    only:['Лише з наявного','Only what I have'],
    any:['Без обмежень за запасами','Ignore pantry when planning']
  };
  const pantryMode=()=>Object.hasOwn(pantryModes,draft().pantryMode)?draft().pantryMode:'prefer';
  const onlyHome=()=>pantryMode()==='only';
  const planningStock=()=>pantryMode()==='any'?[]:draft().pantry;
  // Check actual ingredients, including edited recipes. Keep saved meals and diary readable.
  const stockAllows=(p,parts)=>!onlyHome()||!!p&&(parts?Object.keys(parts):partsOf(p)).every(pantryHas);
  const stockedRows=list=>!onlyHome()||list.every(r=>stockAllows(get(r.id),r.parts));
  // One catalogue for setup and the plan. Keep familiar items first, then list the rest.
  const stockGroups=[
    ['М’ясо та птиця','Meat & poultry','coral','p01 p02 p03 p05 p07 p34 p04','protein'],
    ['Риба','Fish','blue','p09 p11 p12 p15 p14 p23 p24 p42 p10 p13 p29 p38 p43 p44 p45 p46'],
    ['Яйця та молочні','Eggs & dairy','gold','p18 d02 p20 d05 p21 d01 d03 f13 d08 p19 p39 p41 f03 f23 f24 f25 f26 f27 f28 f29 dpgouda dpedam dpcheddar dpparm dpcream d13','dairy'],
    ['Крупи та гарніри','Grains & sides','sand','c01 c02 c04 c10 c11 c05 c03 c08 c09 c07 rice buck potato','carb'],
    ['Бобові та тофу','Legumes & tofu','plum','vp07 vp08 vp09 vp13 vp11 vp14 vp10 vp12 c17 c18 c19 c24'],
    ['Овочі','Vegetables','leaf','v01 v02 v08 v03 v04 v05 v09 v12 v20 f30','veg'],
    ['Фрукти','Fruit','rose','r01 r02 r03 r04 r05 r06 r33','fruit'],
    ['Олії та горіхи','Oils & nuts','lime','f02 f01 f04 f05 f06 f09','fat'],
    ['Хліб','Bread','amber','c13 c25 c26 dpwhitebread dpbaguette c14 c15 c27 c33'],
    ['Смаколики','Treats','pink','s01 s02 s06 s08 s18 s24','sweet'],
    ['Напої','Drinks','aqua','dpcoffee dptea d19 s51 s52 s53 s54 s55 s56 s57 s58 s59 s60 s61'],
    ['Соуси й інше','Sauces & more','indigo','dpketchup dpmustard dpsoysauce vinegar sweetener f22']
  ];
  const stockIcons=[
    '<path d="m10 21-5 5c-3-1-4 3-1 4 1 3 5 2 4-1l5-5" fill="#fff1d0"/><path d="M23 3c-6-1-16 7-14 14l6 6c7 2 16-9 14-14-1-3-3-5-6-6Z" fill="#ef8061"/><path d="M14 13q2-5 7-5" stroke="#fff0c9"/>',
    '<path d="M9 16 2 10v12l7-6c5 10 16 9 22 0C25 7 14 6 9 16Z" fill="#56b7ea"/><path d="M19 10q-4 6 0 12M13 10l3-5 6 4" fill="#4685d8"/><circle cx="24" cy="15" r="1"/>',
    '<path d="M17 9l4-6h6l3 6v18H17Z" fill="#fff9e7"/><path d="M17 9h13v9H17Z" fill="#7ec1f8"/><path d="M22 3v6"/><path d="M3 21C3 15 8 7 12 7s9 8 9 14c0 11-18 11-18 0Z" fill="#fff9e7"/><circle cx="12" cy="21" r="5" fill="#ffb325" stroke="none"/>',
    '<path d="M5 18C5 6 26 4 27 18Z" fill="#fff2ce"/><path d="m18 11 6-9m-1 10 7-7"/><path d="M2 17h28Q26 32 16 29 6 32 2 17Z" fill="#eb9961"/><path d="M6 21h20" stroke="#fff1cc"/>',
    '<path d="M9 4C1 6 0 20 10 20c8 0 1-7 6-11 2-4-3-7-7-5Z" fill="#e19aba"/><path d="M22 11c-6 1-2 9-9 11-5 4 2 10 9 7 9-3 10-20 0-18Z" fill="#ba87e1"/><path d="M20 22q3-1 4-5" stroke="#fff2d5"/>',
    '<path d="M21 11q-5-6-1-10 5 2 4 7 2-6 7-5 0 5-6 7 4 0 6 3-4 4-10-2Z" fill="#60bd70"/><path d="M4 29C0 25 10 10 15 8c6-2 11 3 10 9-1 5-18 15-21 12Z" fill="#ff9a43"/><path d="m11 13 4 4m-8 3 3 3m6-1 2 2"/>',
    '<path d="M16 10C2 2 1 19 8 27q3 4 8 1 5 3 9-1c7-8 5-24-9-17Z" fill="#f56976"/><path d="M16 10q0-6-3-8"/><path d="M17 7q2-7 10-5-2 7-10 5Z" fill="#7bc879"/><path d="M9 14q-2 2-1 5" stroke="#fff5de"/>',
    '<path d="M6 3h8v7q4 2 4 6v13H2V16q0-4 4-6Z" fill="#ffc752"/><path d="M5 2h10v4H5Z" fill="#9ab846"/><path d="M3 15h14v8H3Z" fill="#fff3c8"/><path d="M20 28c-6-4 0-13 8-14 3 9 0 17-8 14Z" fill="#d98f52"/><path d="m21 25 4-6"/>',
    '<path d="M7 26C-2 25 2 12 9 8 20 1 34 12 29 23q-2 3-6 3Z" fill="#edac55"/><path d="M9 9q5 2 5 7m1-9q5 2 6 7m1-6q4 2 5 6" stroke="#fff0b0"/>',
    '<path d="M6 16h20l-3 13H9Z" fill="#b892ec"/><path d="m13 20 1 6m5-6-1 6"/><path d="M6 18c-4-3-1-7 2-8 0-9 16-9 16 0 6 1 6 11-3 8q-5 4-10 0Z" fill="#ffd0dd"/><circle cx="16" cy="5" r="3" fill="#ed597a"/>',
    '<path d="m16 16 6-13h7"/><path d="M5 9h21l-3 20H8Z" fill="#d3f4ff"/><path d="M6 15q4-3 10 0t9 0l-2 14H8Z" fill="#68b8fa"/><path d="m10 18 1 7" stroke="white"/>',
    '<path d="M11 11V6h10v5l5 6v12H6V17Z" fill="#f08556"/><path d="M10 3h12v5H10Z" fill="#8cc772"/><path d="M6 17h20v9H6Z" fill="#fff0bf"/><path d="M13 22q0-4 7-3-1 6-7 3Z" fill="#60bf77"/>'
  ];
  const stockIcon=i=>'<svg width="34" height="34" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="#473832" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">'+stockIcons[i]+'</svg>';
  const frMark=checked=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(checked?'m5 12 5 5 9-10':'M5 12h14M12 5v14')+'"/></svg>';
  const stockSelectable=p=>p&&!p.recipe&&available(p)&&!p.excludes?.some(tag=>state.settings.activePresets?.includes(tag));
  const selectedStock=()=>draft().pantry.map(ingredient).filter(stockSelectable);
  const modeField=()=>'<label class="f stock-mode">'+tr('Як підбирати страви?','How should meals be chosen?')+
    '<select data-stock-mode>'+Object.entries(pantryModes).map(([id,label])=>'<option value="'+id+'" '+(pantryMode()===id?'selected':'')+'>'+tr(...label)+'</option>').join('')+'</select></label>';
  const modeHint=()=>onlyHome()?tr('Використаємо тільки вибрані продукти в межах запасу. Якщо їх бракує, покажемо, що докупити.','Use only stocked quantities. If supplies run short, see what to buy.'):
    pantryMode()==='any'?tr('Запаси вплинуть лише на список покупок.','Inventory affects the shopping list only.'):
    tr('Спершу використаємо ваші продукти. Решту додамо до покупок.','First look for a balanced plan without purchases, then add other ingredients if needed.');
  const fridgeIcon='<svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36" fill="none" stroke="#123965" stroke-width="1.7" stroke-linecap="round"><rect x="1" y="1" width="34" height="34" rx="10" fill="#4078ed" stroke="none"/><path d="M12 30v1m12-1v1"/><rect x="9" y="5" width="18" height="25" rx="4" fill="#d9f7ff"/><path d="M9 15h18M13 9v2.5m0 7v5"/><circle cx="22" cy="10" r="2.5" fill="#ffb632" stroke="none"/></svg>';
  const mealSigns={
    b:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    l:'M2 11h20c-1 11-19 11-20 0Zm6 10h8M8 8c2-2-2-3 0-5m4 5c2-2-2-3 0-5m4 5c2-2-2-3 0-5',
    d:'M21 14A9.2 9.2 0 0 1 10 3a9.2 9.2 0 1 0 11 11ZM17 3v6m-3-3h6',
    sw:'M5 12h14l-2 9H7ZM5 12a3 3 0 0 1 1-6 6 6 0 0 1 12 0 3 3 0 0 1 1 6M10 15v3m4-3v3',
    snack:'M12 8c-10-5-11 8-4 13l4-1 4 1C23 16 22 3 12 8ZM12 8l-2-5m3 2q0-3 5-3-1 4-5 3Z'
  };
  const mealIcon=mid=>'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+(mealSigns[mid]||mealSigns.snack)+'"/></svg>';
  const quantityButton=(p,chip=false)=>'<button class="fr-qty" type="button" data-'+(chip?'chip-':'')+'qty="'+escape(p.i)+'" aria-label="'+escape(tr('Кількість · ','Amount · ')+name(p))+'">'+(Number.isFinite(capacity(p.i))?quantityText(p.i):tr('Кількість','Amount'))+'</button>';
  function editQuantity(button){
    const id=button.dataset.qty||button.dataset.chipQty,p=ingredient(id),d=draft();
    if(!p||!pantryHas(id))return;
    const modal=byId('stockQty'), form=modal.querySelector('form'), input=form.elements.amount;
    const piece=pieceWeight(id),factor=piece||1;
    modal.querySelector('h3').textContent=name(p);
    form.querySelector('[type=submit]').textContent=tr('Зберегти','Save');
    form.querySelector('[data-clear-qty]').textContent=tr('Вистачає на план','Enough for the plan');
    form.querySelector('[data-close-qty]').textContent=tr('Скасувати','Cancel');
    modal.querySelector('label').firstChild.textContent=tr('Є вдома, ','In stock, ')+quantityUnit(id)+(p.raw||p.dry?' · '+basis(p).trim():'');
    modal.querySelector('.hint').textContent=(piece?tr('Для розрахунку 1 шт. ≈ ','For planning, 1 item ≈ ')+piece+tr(' г. ',' g. '):'')+
      tr('Без кількості вважаємо, що продукту вистачить на весь план.','No amount means there is enough for the whole plan.');
    input.max=Math.floor(1000000/factor);
    input.value=Number.isFinite(capacity(id))?capacity(id)/factor:'';
    form.onsubmit=e=>{
      e.preventDefault();
      if(d!==draft()||!pantryHas(id)){modal.close();return;}
      if(input.value==='')delete d.amounts[id];else d.amounts[id]=Number(input.value)*factor;
      modal.close();stockChanged();
      const root=button.closest('#wizardStock,#dishPlanner,#dpShopping');
      const panel=button.closest('#wizardStock,.dp-home');
      if(panel){
        const attr=button.dataset.chipQty?'data-chip-qty':'data-qty';
        panel.refreshStock('['+attr+'="'+id+'"]');
      }else{
        rerender();
        root?.querySelector('[data-qty="'+id+'"]')?.focus({preventScroll:true});
      }
    };
    form.querySelector('[data-clear-qty]').onclick=()=>{input.value='';form.requestSubmit();};
    form.querySelector('[data-close-qty]').onclick=()=>modal.close();
    modal.showModal();input.select();
  }
  function periodBtns(wizard=false){
    const today=wizard?draft().days.every(d=>!idsOf(d).length)||state.activeDay===weekday():state.activeDay===weekday();
    return '<div class="fr-period" role="group" aria-label="'+tr('Період меню','Plan period')+'">'+
      [1,3,7].map(n=>'<button type="button" data-span="'+n+'" aria-pressed="'+(draft().period===n)+'">'+
        (n===1?(today?tr('Сьогодні','Today'):tr('1 день','1 day')):n===3?tr('3 дні','3 days'):tr('7 днів','7 days'))+'</button>').join('')+'</div>';
  }
  function stockHeader(){
    const count=selectedStock().length;
    const sub=tr(...pantryModes[pantryMode()]);
    const action=count?tr('Змінити','Edit'):tr('Додати','Add');
    return '<summary>'+fridgeIcon+'<span><strong>'+tr('Мій холодильник','My fridge')+(count?' · '+count:'')+'</strong>'+
      '<small data-stock-count>'+sub+'</small></span><span class="fr-edit"><span>'+action+'</span><span>'+tr('Згорнути','Collapse')+'</span></span></summary>';
  }
  function stockEditor(wiz){
    const excluded=draft().pantry.length-selectedStock().length;
    return stockHeader()+'<div class="fr-body">'+modeField()+'<p class="hint" data-stock-hint>'+modeHint()+'</p>'+
      (wiz?'<b>'+tr('Скласти меню на','Plan for')+'</b>'+periodBtns(true):'')+
      '<div class="fr-picker">'+
      '<label class="fr-search"><strong>'+tr('Що є вдома?','What do you have?')+'</strong><span>'+
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'+
      '<input type="search" autocomplete="off" placeholder="'+tr('Знайти продукт','Search ingredients')+'"></span></label>'+
      '<div class="fr-top"></div><div class="fr-tabs" role="group" aria-label="'+tr('Категорії','Categories')+'"></div>'+
      '<div data-stock-results></div></div>'+
      (excluded?'<p class="hint">'+tr('Поза підбором через обмеження — ','Filtered out by restrictions — ')+excluded+'</p>':'')+
      '<div class="fr-bottom"></div></div>';
  }
  function bindStock(root,wiz){
    const input=root.querySelector('input[type=search]'), results=root.querySelector('[data-stock-results]'),tabs=root.querySelector('.fr-tabs');
    const top=root.querySelector('.fr-top'),bottom=root.querySelector('.fr-bottom'), picker=root.querySelector('.fr-picker');
    const ui=editorView?.wiz===wiz?editorView:null;
    let category=ui?.category??-1;
    input.value=ui?.query||'';
    const catalogue=[...new Map([...Object.values(RECIPE_PANTRY),...PRODUCTS].map(p=>[p.i,p])).values()].filter(p=>stockSelectable(p)&&p.i!=='tomato'&&!SHOP_ONLY.has(p.i));
    const popular=[...new Set([...homeShort,'p20','d02','vp13','vp08','c10','r02','f04','f01'])].map(ingredient).filter(stockSelectable);
    // Assign specific items (e.g. cheese or seafood) before using the broad nutrient group.
    const groups=stockGroups.map(([uk,en,tone,ids,kind],i)=>({title:tr(uk,en),i,tone,kind,ps:ids.split(' ').map(ingredient).filter(stockSelectable)}));
    const assigned=new Set(groups.flatMap(g=>g.ps.map(p=>p.i)));
    for(const p of catalogue)if(!assigned.has(p.i))(groups.find(g=>g.kind===p.c)||groups.at(-1)).ps.push(p);
    const back=(up=false)=>'<button type="button" data-fr-back><span aria-hidden="true">'+(up?'↑':'‹')+'</span>'+tr('Категорії','Categories')+'</button>';
    function filter(){
      const q=foodSearchKey(input.value),selected=selectedStock(),count=selected.length;
      const home=!q&&category===-1, review=!q&&category===-2;
      const finishLabel=home?tr('Закрити','Close'):tr('Готово','Done');
      const group=!q&&category>=0?groups[category]:null;
      const shown=q?catalogue.map(p=>({p,rank:foodSearchRank(p,q,name(p))})).filter(x=>x.rank>=0)
        .sort((a,b)=>b.rank-a.rank||name(a.p).localeCompare(name(b.p))).map(x=>x.p):
        review?selected:group?group.ps:popular;
      const title=q?tr('Результати пошуку','Search results'):review?tr('Мої продукти','My ingredients'):
        group?group.title:tr('Часті продукти','Common ingredients');
      top.innerHTML=(home?'<b>'+tr('Категорії','Categories')+'</b>':back())+
        (review?'':'<button type="button" data-fr-review>'+tr('Вибрано','Selected')+' <strong aria-live="polite">'+count+'</strong><span aria-hidden="true">›</span></button>')+
        '<button type="button" class="fr-done" data-fr-close>'+finishLabel+'</button>';
      tabs.hidden=!home;
      tabs.innerHTML=home?groups.filter(g=>g.ps.length).map(g=>{
        const n=g.ps.filter(p=>pantryHas(p.i)).length;
        return '<button type="button" data-cat-stock="'+g.i+'" data-tone="'+g.tone+'">'+stockIcon(g.i)+'<span>'+g.title+'</span>'+
          (n?'<small aria-label="'+tr('Вибрано ','Selected ')+n+'">'+n+'</small>':'<i aria-hidden="true">›</i>')+'</button>';
      }).join(''):'';
      const hint=review?tr('Натисніть галочку, щоб прибрати продукт.','Tap a checkmark to remove an item.'):
        tr('Натисніть + біля кожного продукту. Кількість — за бажанням.','Tap + for each ingredient. Amounts are optional.');
      results.innerHTML='<div class="fr-title" tabindex="-1" data-tone="'+(group?.tone||'blue')+'">'+
        (group?stockIcon(group.i):'')+'<div><h4>'+title+'</h4><p>'+(!shown.length?(review?tr('Ще нічого не вибрано.','Nothing selected yet.'):tr('Збігів немає. Спробуйте іншу назву.','No results. Try another name.')):hint)+'</p></div></div>'+
        (shown.length?'<div class="dp-home-choices">'+shown.map(p=>{
          const has=pantryHas(p.i);
          return '<div class="fr-choice"><button type="button" class="dp-home-chip" '+
            (wiz?'':'data-dp="home-stock" data-food="'+escape(p.i)+'" ')+'data-stock-id="'+escape(p.i)+'" aria-pressed="'+has+'" '+
            'aria-label="'+escape((has?tr('Прибрати ','Remove '):tr('Додати ','Add '))+name(p))+'">'+
            '<span class="fr-check">'+frMark(has)+'</span><span>'+escape(name(p))+'</span></button>'+
            (has?quantityButton(p,true):'')+'</div>';
        }).join('')+'</div>':'');
      bottom.innerHTML=back(home)+'<button class="fr-done" type="button" data-fr-close>'+finishLabel+(count?' · '+count:'')+'</button>';
    }
    input.oninput=filter;
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
    filter();
    const refresh=(selector,query=input.value)=>{
      const anchor=root.querySelector(selector);
      const y=anchor?.getBoundingClientRect().top;
      editorView={wiz,query,category};
      try{if(wiz)wizardStock(true);else {stockOpen=true;rerender();}}finally{editorView=null;}
      const panel=wiz?root:byId('dishPlanner').querySelector('.dp-home');
      if(!panel)return;
      const next=panel.querySelector(selector);
      (next||panel.querySelector('[data-fr-back]')||panel.querySelector('input'))?.focus({preventScroll:true});
      if(next&&anchor&&y>=0&&y<innerHeight)window.scrollBy({top:next.getBoundingClientRect().top-y,behavior:'instant'});
    };
    root.refreshStock=refresh;
    root.onchange=e=>{
      if(!e.target.matches('[data-stock-mode]'))return;
      e.stopPropagation();
      draft().pantryMode=e.target.value;stockChanged();
      byId('formAlert').textContent='';
      refresh('select');
    };
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      e.stopPropagation();
      const a=b.dataset;
      // Only the category grid closes the fridge. Both Done buttons return one level up.
      const finish=a.frClose!==undefined;
      if(finish&&!tabs.hidden){
        root.open=false;root.querySelector('summary').focus({preventScroll:true});
        root.scrollIntoView({block:'start',behavior:'instant'});return;
      }
      const toCategories=finish||a.frBack!==undefined;
      if(a.catStock!==undefined||toCategories||a.frReview!==undefined){
        const previous=category;
        category=toCategories?-1:a.frReview!==undefined?-2:Number(a.catStock);
        input.value='';filter();
        const target=toCategories
          ?tabs.querySelector('[data-cat-stock="'+previous+'"]')||tabs.querySelector('button')||top.querySelector('button')
          :results.querySelector('.fr-title');
        target.focus({preventScroll:true});
        picker.scrollIntoView({block:'start',behavior:'instant'});return;
      }
      if(a.chipQty){editQuantity(b);return;}
      if(a.span){draft().period=Number(a.span);refresh('[data-span="'+a.span+'"]');return;}
      const id=a.stockId;
      if(!id||!stockSelectable(ingredient(id)))return;
      toggleStock(id,!pantryHas(id));
      byId('formAlert').textContent='';
      refresh('[data-stock-id="'+id+'"]');
    };
  }
  function wizardStock(show){
    const root=byId('wizardStock');
    if(!root)return;
    root.hidden=!show;if(!show)return;
    root.innerHTML=stockEditor(true);bindStock(root,true);
  }

  function validateStock(){
    if(!onlyHome()||draft().pantry.map(ingredient).some(stockSelectable))return true;
    const root=byId('wizardStock');root.open=true;
    byId('formAlert').textContent=tr('Виберіть продукти для режиму «Лише з наявного» або змініть режим.','Select ingredients for stock-only planning or change mode.');
    root.querySelector('[data-stock-hint]').textContent=byId('formAlert').textContent;
    root.querySelector('[data-stock-mode]').focus();return false;
  }
  function toggleStock(id,checked){
    const stock=new Set(draft().pantry);
    if(checked)stock.add(id);else stock.delete(id);
    delete draft().amounts[id];
    draft().pantry=[...stock];
    stockChanged();
  }
  let offer=null, editorView=null;
  function stockChanged(){
    offer=null;swap=null;topUp=null;completion=null;notice='';
    draft().stockChanged=true;undo=null;
  }
  // The app stores a seven-slot Monday–Sunday template, not a rolling calendar.
  function scope(n=draft().period){
    return n===7?[0,1,2,3,4,5,6]:Array.from({length:n},(_,offset)=>(state.activeDay+offset)%7);
  }
  function rangeLabel(indices){
    const days=tr(['Пн','Вт','Ср','Чт','Пт','Сб','Нд'],['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
    return indices.length===7?tr('Пн – Нд','Mon – Sun'):indices.map(i=>days[i]).join(' · ');
  }
  function stockHtml(){
    const d=draft(), chosen=scope();
    const list=buyRows(),short=toBuy(), count=list.length;
    const status=d.stockChanged?tr('Запаси змінено. Оновіть потрібні дні.','Supplies changed. Refresh selected days.'):
      d.pantry.length&&count?tr('У плані з запасів ','From pantry ')+(count-short.length)+' / '+count+
        (short.length?tr(' · докупити ',' · buy ')+short.length:tr(' · без покупок',' · no shopping')):'';
    return '<section class="fr-panel"><details class="dp-home" '+(stockOpen?'open':'')+'>'+stockEditor(false)+'</details>'+
      '<div class="fr-run">'+periodBtns()+'<button class="btn primary" type="button" data-dp="build" aria-label="'+tr('Оновити раціон','Refresh plan')+'">'+tr('Оновити','Refresh')+'</button></div>'+
      (chosen.length===3?'<div class="fr-help">'+tr('Дні в шаблоні тижня · ','Weekly slots · ')+rangeLabel(chosen)+'</div>':'')+
      (status?'<div class="fr-help" role="status">'+escape(status)+'</div>':'')+'</section>';
  }

  function planKey(t){
    return JSON.stringify([draft().days,draft().eaten,draft().pantry,draft().amounts,draft().pantryMode,draft().period,
      draft().simpleShopping,draft().autoTreat,draft().favorites,draft().avoid,draft().recipes,state.activeDay,state.settings,state.profile.diet,t.kcal,t.prot,t.fat,t.carb]);
  }
  function makeOffer(t){
    const d=draft(), indices=scope(), original=d.days, previous=d.pantryMode, supplies=d.pantry;
    const key=planKey(t);
    try{
      // Try a short shopping list before widening the search. Always price it against real supplies.
      const trial=extras=>{
        d.days=original;
        d.pantryMode=extras?'only':'prefer';
        if(extras)d.pantry=[...new Set([...supplies,...extras.filter(id=>stockSelectable(get(id))&&!avoided(id)&&inBudget(get(id)))])];
        const {days}=buildDays(indices,true,t);
        d.pantry=supplies;
        const status=indices.map(i=>dayStatus(days[i],i,t).level);
        return {key,days,indices,buy:toBuy(),ready:status.filter(x=>x==='green').length,
          incomplete:status.filter(x=>x==='red').length};
      };
      let best=trial(['d02','p20','c04','f04','r01','f02','c01','p01','v01','v02','p09','c02','vp13','vp07']);
      if(best.ready<indices.length){
        const other=trial(null);
        if(other.incomplete<best.incomplete||other.incomplete===best.incomplete&&
          (other.ready>best.ready||other.ready===best.ready&&other.buy.length<best.buy.length))best=other;
      }
      offer=best;
    }finally{d.days=original;d.pantryMode=previous;d.pantry=supplies;}
  }
  function offerHtml(t){
    if(!offer||offer.key!==planKey(t)){offer=null;return '';}
    const {buy,indices,incomplete,ready}=offer;
    return '<section class="fr-offer" role="region" aria-label="'+tr('Пропозиція','Suggestion')+'"><b>'+
      tr('Варіант із покупками · ','Option with shopping · ')+rangeLabel(indices)+'</b>'+
      '<p>'+tr('Збалансовані дні — ','Balanced days — ')+ready+' / '+indices.length+
      (incomplete?tr('. Ще неповних — ','. Still incomplete — ')+incomplete:ready<indices.length?tr('. Інші дні варто перевірити.','. Review remaining days.'):'')+'</p>'+
      (buy.length?'<b>'+tr('Докупити для всього плану','To buy for the entire plan')+'</b><ul>'+buy.map(([p,g])=>'<li>'+escape(name(p))+' · '+escape(buyPortion(p,g))+'</li>').join('')+'</ul>':'<p>'+tr('Докуповувати нічого не потрібно.','No purchases needed.')+'</p>')+
      '<p class="hint">'+(incomplete?tr('Цей варіант неповний. Перегляньте запаси та обмеження.','This option is incomplete. Review your supplies and restrictions.'):
        tr('Замінюємо страви у вибрані дні й вмикаємо «Спершу з наявного». З’їдене, зафіксовані порції, напої, смаколики та запаси збережемо.',
          'Replaces meals on selected days and switches to “Use what I have first”. Eaten meals, fixed portions, drinks, treats and supplies stay.'))+'</p>'+
      '<div class="dp-actions">'+(!incomplete?'<button type="button" class="btn primary" data-dp="accept-offer">'+tr('Застосувати меню','Apply menu')+'</button>':'')+
      '<button type="button" class="btn" data-dp="close-offer">'+tr('Закрити','Close')+'</button></div></section>';
  }
  function stockWarning(day,incomplete){
    if(!onlyHome())return '';
    const buy=toBuy(), indices=scope(), t=calcTargets();
    const ready=indices.filter(i=>dayStatus(draft().days[i],i,t).level==='green').length;
    if(!incomplete&&!buy.length&&ready===indices.length)return '';
    return '<div class="notice dp-stock-warning">'+tr('Лише з наявного. Збалансовані дні — ','Stock only. Balanced days — ')+ready+' / '+indices.length+'. '+
      (buy.length?tr('Для збережених страв не вистачає продуктів.','Some saved meals exceed your supplies.'):
       tr('Перевірте запаси та обмеження або перегляньте варіант із покупками.','Review inventory and restrictions or preview an option with shopping.'))+
      '<div class="dp-actions"><button type="button" class="btn" data-dp="edit-stock">'+tr('Змінити запаси','Edit pantry')+'</button>'+
      '<button type="button" class="btn" data-dp="offer">'+tr('Що докупити?','What to buy?')+'</button></div></div>';
  }

  function buildDays(indices,replace,t){
    const d=draft(), original=d.days;
    d.days=original.map((day,i)=>!replace||!indices.includes(i)?copy(day):
      Object.fromEntries(Object.entries(day).map(([mid,list])=>[mid,
        isDone(i,mid)||mid==='sw'?copy(list):copy(list.filter(r=>r.lock||get(r.id)?.ml))])));
    try{
      const mode=weekMode(),anchors=[],seen=new Set();
      const width=mode==='rot2'?2:mode==='rot3'?3:0;
      const ready=d.days.map((day,i)=>({day,i})).filter(({day})=>mandatory().every(m=>rows(day,m.id).length)&&idsOf(day).every(r=>item(r)))
        .sort((a,b)=>(b.i===state.activeDay)-(a.i===state.activeDay)||a.i-b.i);
      for(const {day,i} of ready){
        seen.add(dayKey(day));
        if(width&&!anchors[i%width]&&indices.includes(i))anchors[i%width]=day;
      }
      let incomplete=0;
      for(const idx of indices){
        const planned=d.days[idx];
        if(idsOf(planned).some(r=>!item(r))){incomplete++;continue;}
        const goal=planTargets(planned,idx,t);
        const fill=()=>indices.length===1?autoFill(planned,idx,goal):fillWeekDay(planned,idx,goal,mode,anchors,seen);
        let result=fill();
        try{
        if(result.stopped&&onlyHome()){
          relaxMeals=true;
          const retry=fill(), filled=x=>getPlan().filter(m=>rows(x.day,m.id).length).length;
          if(!retry.stopped||filled(retry)>filled(result))result=retry;
          if(result.stopped){
            result.day=shareMainPlate(result.day,idx,goal);
            if(getPlan().every(m=>m.id==='sw'||rows(result.day,m.id).length||isDone(idx,m.id)))result.stopped=false;
          }
        }
        if(!result.stopped)result.day=tuneServings(result.day,planned,idx,goal);
        for(let n=0;n<4&&!result.stopped&&mandatory().every(m=>rows(result.day,m.id).length||isDone(idx,m.id))&&total(result.day).k<0.94*goal.kcal;n++){
          const [own,fresh]=topUpOptions(result.day,idx,goal,true), x=own||fresh;
          if(!x)break;
          result.day={...result.day};
          for(const e of x.entries)result.day[e.mid]=[...rows(result.day,e.mid),e.row];
        }
        if(!result.stopped&&goal.kcal>2800&&total(result.day).k<.94*goal.kcal)
          result.day=tuneServings(result.day,planned,idx,goal);
        if(!result.stopped)result.day=addVegetables(result.day,idx,goal);
        }finally{relaxMeals=false;}
        d.days[idx]=result.day;
        if(!result.stopped&&mandatory().every(m=>rows(result.day,m.id).length)){
          seen.add(dayKey(result.day));anchors[idx]=result.day;
        }
        if(result.stopped)incomplete++;
      }
      // Allocate optional treats only after reserving ingredients for every main meal.
      for(const idx of indices)d.days[idx]=withTreat(d.days[idx],idx,t);
      return {days:d.days,incomplete,distinct:seen.size};
    }catch(err){d.days=original;throw err;}
  }
  function refreshPeriod(dp){
    const d=draft(),t=calcTargets(),replan=dp!=='week';
    const indices=dp==='build'||dp==='accept-offer'?scope():scope(7);
    const accept=dp==='accept-offer';
    if(accept&&(!offer||offer.key!==planKey(t)||offer.incomplete))return;
    if(!accept&&onlyHome()&&!selectedStock().length){
      notice=tr('Спочатку позначте продукти в холодильнику.','Mark ingredients in the fridge first.');
      stockOpen=true;render();byId('dishPlanner').querySelector('[data-stock-mode]')?.focus();return;
    }
    if(replan&&!accept&&indices.some(i=>idsOf(d.days[i]).length)&&
      !confirm(tr('Оновити меню · ','Refresh meals · ')+rangeLabel(indices)+'? '+
        tr('Збережемо з’їдене, зафіксовані порції, напої та смаколики. Решту страв буде замінено.',
        'Eaten meals, fixed servings, drinks and treats stay. Other dishes will be replaced.')))return;
    const old={draft:d,days:d.days,basis:d.basis,period:d.period,pantryMode:d.pantryMode,stockChanged:d.stockChanged};
    const result=accept?{days:offer.days,incomplete:0}:buildDays(indices,replan,t);
    if(!accept&&onlyHome()&&exceedsInventory(result.days,old.days)){
      d.days=old.days;notice=tr('Збережено попередній план. Перевірте запаси.','Previous plan retained. Check your stock.');render();return;
    }
    d.days=result.days;
    if(accept)d.pantryMode='prefer';
    d.period=indices.length;d.stockChanged=false;
    if(replan&&indices.length===7)d.basis=basisOf(t);
    if(accept||JSON.stringify(old.days)!==JSON.stringify(d.days))undo=old;
    const expected={rot2:2,rot3:3,vary:7}[weekMode()];
    notice=result.incomplete?tr('Не всі прийоми заповнено. Днів для перевірки — ','Some meals are unfilled. Days to review — ')+result.incomplete:
      replan?tr('Меню оновлено · ','Meals updated · ')+rangeLabel(indices):tr('Тиждень доповнено без зміни обраних страв.','Week filled without changing selected dishes.');
    if(indices.length===7&&expected&&result.distinct<expected)notice+=' '+tr('Різних меню: ','Distinct menus: ')+result.distinct+' / '+expected+'.';
    offer=null;stockOpen=false;muted='';topUp=null;completion=null;swap=null;rerender();
    if(replan)byId('dishPlanner').scrollIntoView({block:'start'});
  }
  const openMeals=new Set(),openFoods=new Set();
  const modalKey=(di,day,t,mid)=>JSON.stringify([topUpKey(di,day,t),mid]);
  function completionHtml(day,m,di,t){
    if(!canEdit()||mealStatus(day,m,di,t)!=='partial')return '';
    const options=completionOptions(day,m,di,t);
    if(!options.length)return '';
    const key=modalKey(di,day,t,m.id), visible=completion?.key===key&&completion.draft===draft();
    const opt=visible?options[completion.n%options.length]:null;
    const label=escape(window.nutriLanguage==='en'?(window.NUTRI_EN?.[m.name]||m.name):m.name);
    return '<div class="dp-completion"><button type="button" class="btn" data-dp="complete" data-mid="'+m.id+'" aria-expanded="'+visible+'">'+
      tr('Доповнити прийом','Complete this meal')+'</button>'+
      (opt?'<p class="hint">'+label+' · '+tr('Ваші порції залишаться без змін.','Your portions will stay unchanged.')+'</p><ul>'+
        opt.entries.map(r=>'<li>'+escape(name(get(r.id)))+' · '+portionExact(get(r.id),r.g)+'</li>').join('')+'</ul>'+
        '<p class="hint">'+tr('Додасть близько ','Adds about ')+Math.round(opt.gain.k)+tr(' ккал.',' kcal.')+'</p><div class="dp-actions">'+
        '<button type="button" class="btn primary" data-dp="complete-apply" data-mid="'+m.id+'">'+tr('Додати запропоноване','Add suggested foods')+'</button>'+
        (options.length>1?'<button type="button" class="btn" data-dp="complete-next" data-mid="'+m.id+'">'+tr('Інший варіант','Another option')+'</button>':'')+'</div>':'')+'</div>';
  }
  /* Головна цифра завжди повна денна норма. Резерв смаколику — це частина норми, яку ще можна з'їсти. */
  function energyHtml(tot,full,t,day,di){
    const loc=window.nutriLanguage==='en'?'en':'uk', n=x=>Math.round(x).toLocaleString(loc);
    const left=full.kcal-tot.k, pct=Math.max(0,Math.min(100,Math.round(tot.k/full.kcal*100)));
    const line=t.reserve&&left>0?(left<=t.reserve*1.25?tr('Ще ≈','About ')+n(left)+tr(' ккал залишено на смаколик',' kcal is left for a treat'):
        tr('До денної норми залишилось ','Left to the daily target: ')+n(left)+tr(' ккал, з них ≈',' kcal, about ')+n(t.reserve)+tr(' залишено на смаколик',' of it for a treat')):
      left>=0?tr('До денної норми залишилось ','Left to the daily target: ')+n(left)+tr(' ккал',' kcal'):
      tr('Вище денної норми на ','Above the daily target by ')+n(-left)+tr(' ккал',' kcal');
    return '<div class="dp-energy"><span>'+tr('Заплановано','Planned')+'</span><strong>'+n(tot.k)+' / '+n(full.kcal)+tr(' ккал',' kcal')+'</strong>'+
      '<span class="dp-energy-bar" role="img" aria-label="'+pct+'%"><i style="width:'+pct+'%"></i></span><span>'+line+'</span></div>';
  }
  function setTaste(id,kind){
    const d=draft(), on=!d[kind].includes(id);
    d[kind]=on?[id,...d[kind]].slice(0,kind==='avoid'?120:100):d[kind].filter(i=>i!==id);
    if(on){
      const opposite=kind==='avoid'?'favorites':'avoid';
      d[opposite]=d[opposite].filter(i=>i!==id);
    }
    // «Подобається» спільне з режимом «Для клієнта».
    if(typeof setFavorites==='function')setFavorites(d.favorites);
    d.skipped=d.skipped.filter(i=>i!==id);
    swap=null;topUp=null;completion=null;
  }
  // Прийоми тижня, де стоїть страва, яку можна замінити (не з'їдено й не зафіксовано).
  function avoidPlaces(id){
    const out=[];
    draft().days.forEach((day,di)=>{for(const m of getPlan())if(m.id!=='sw'&&!isDone(di,m.id)&&rows(day,m.id).some(r=>r.id===id&&!r.lock))out.push({di,m});});
    return out;
  }
  function avoidOfferHtml(){
    if(!canEdit()||avoidOffer?.store!==draft()||!avoided(avoidOffer.id)||!avoidPlaces(avoidOffer.id).length)return '';
    const p=get(avoidOffer.id);
    return '<div class="dp-actions"><button type="button" class="btn primary" data-dp="avoid-replace" data-food="'+escape(avoidOffer.id)+'">'+
      tr('Замінити «','Replace “')+escape(p?name(p):avoidOffer.id)+tr('» в усіх днях','” in all days')+'</button></div>';
  }
  function replaceAvoided(id){
    const t=calcTargets(), source=copy(draft().days);let changed=0, left=0;
    for(const {di,m} of avoidPlaces(id)){
      const day=draft().days[di], goal=planTargets(day,di,t);
      const fixed=rows(day,m.id).filter(r=>r.lock);
      const opt=swapOptions(day,m,di,goal).find(x=>!x.entries.some(r=>r.id===id)&&x.entries.every(r=>item(r)&&limitAllows(get(r.id),di,{...day,[m.id]:fixed})));
      if(opt){draft().days[di]={...day,[m.id]:[...fixed,...opt.entries]};changed++;}else left++;
    }
    if(changed)undo={draft:draft(),days:source};
    avoidOffer=null;
    notice=changed?tr('Замінено в прийомах: ','Replaced in meals: ')+changed+(left?tr('. Не знайшли заміни: ','. No replacement found: ')+left:'')+'.':
      tr('Не знайшли відповідної заміни. Змініть прийом вручну через «Замінити».','No suitable replacement. Use “Swap” on the meal.');
  }
  function planOptions(){
    const skipped=draft().avoid.map(get).filter(Boolean);
    return '<p class="hint">'+tr('Зірочка дає перевагу страві. «Не пропонувати» прибирає її з автопідбору. Для алергій використовуйте виключення в анкеті.',
      'Stars give a dish priority. Hidden dishes stay out of automatic suggestions. For allergies, use the exclusions in your profile.')+'</p>'+
      (skipped.length?'<div class="dp-controls">'+skipped.map(p=>'<button class="btn" type="button" data-dp="restore" data-food="'+escape(p.i)+'">'+tr('Повернути · ','Restore · ')+escape(name(p))+'</button>').join('')+'</div>':'')+
      '<button type="button" class="btn primary" data-dp="replan">'+tr('Оновити тиждень за вподобаннями','Refresh week using preferences')+'</button>';
  }
  function batchNote(day,di){
    if(!canEdit()||weekMode()!=='batch'||di>=6||!rows(day,'d').length||state.settings.cold)return '';
    const tomorrow=draft().days[di+1];
    if(!rows(tomorrow,'l').length||isDone(di+1,'l')||isDone(di,'d'))return '';
    const portion=rs=>JSON.stringify(rs.map(({id,g,parts,yieldG})=>[id,g,parts,yieldG]));
    if(portion(rows(day,'d'))!==portion(rows(tomorrow,'l')))return '';
    return '<p class="dp-batch-note">'+tr('Приготуйте дві порції. Другу залиште на обід завтра й охолодіть одразу після приготування.','Cook two servings. Refrigerate the second promptly for lunch tomorrow.')+'</p>';
  }
  function render(){
    const modes=byId('dpModes'), box=byId('dishPlanner');
    if(!modes||!box)return;
    if(!bound){bind();bound=true;}
    const enabled=activeMode(), professional=!enabled, reason=enabled?planBlock():'';
    const stateChanged=current&&(current.draft!==draft()||current.di!==state.activeDay);
    if(stateChanged&&byId('dpChooseDialog').open)byId('dpChooseDialog').close();
    document.body.dataset.mealPlanner=professional?'pro':draft().mode;
    modes.hidden=isClient()||state.ui.locked;
    byId('dpModesBox').hidden=modes.hidden;
    const can=canEdit();
    const refresh=byId('refreshDishes');
    if(refresh){
      refresh.hidden=!can;
      refresh.textContent=tr('Оновити тиждень за вподобаннями','Refresh week using preferences');
    }
    box.hidden=professional;
    byId('dpShopping').hidden=professional;
    byId('sWeekMode').closest('label').hidden=enabled;
    byId('weekModeHint').hidden=enabled;
    modes.querySelectorAll('[data-dp-mode]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.dpMode===draft().mode));
      b.textContent=tr(...titles[b.dataset.dpMode]);
    });
    const legacyNote=byId('dpLegacyNote');if(legacyNote)legacyNote.hidden=true;
    if(professional)return;
    const di=state.activeDay, day=draft().days[di]||{}, full=calcTargets(), t=planTargets(day,di,full);
    if(reason){box.innerHTML='<p class="notice">'+escape(reason)+'</p>';byId('dpShopping').innerHTML='';return;}
    if(!renderedDay||renderedDay.di!==di||renderedDay.draft!==draft()){
      if(renderedDay){notice='';completion=null;swap=null;avoidOffer=null;}
      openMeals.clear();openFoods.clear();renderedDay={di,draft:draft()};
    }
    const picked=idsOf(day), tot=total(day);
    if(can&&!draft().basis)draft().basis=basisOf(full);
    if(can&&draft().basis.sw==null)draft().basis={...draft().basis,sw:treatShare()};
    const drift=can?targetDrift(full):null, today=can&&picked.length?dayStatus(day,di,full):null;
    const signature=proposalSignature(di,day,t);
    pending=!can||muted===signature?[]:suggestions(day,di,t);
    const rejected=picked.filter(r=>!item(r)).length;
    const actualNow=actual(di), incomplete=getPlan().some(m=>mealStatus(day,m,di,t)!=='ready');
    const weekEmpty=draft().days.some(d=>getPlan().some(m=>m.id!=='sw'&&!rows(d,m.id).length));
    const availableUndo=undo?.draft===draft()&&(undo.days||undo.di===di);
    box.innerHTML=(can?stockHtml():'')+'<section class="dp-day-intro"><h3>'+tr('Мій раціон','My meals')+' · '+escape(new Intl.DateTimeFormat(window.nutriLanguage==='en'?'en':'uk',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(slotDay(di)*86400000)))+'</h3>'+
      (drift?'<div class="notice dp-retarget">'+(drift.norm?'<p><b>'+tr('Норма змінилася','Targets changed')+'</b>: '+drift.from.kcal+' → '+drift.to.kcal+tr(' ккал, білок ',' kcal, protein ')+drift.from.prot+' → '+drift.to.prot+tr(' г. Меню складене під попередню норму.',' g. The menu was built for the previous targets.')+'</p>':'')+
        (drift.treat?'<p><b>'+tr('Частка смаколику змінилася','Treat share changed')+'</b>: '+Math.round((drift.from.sw||0)*100)+'% → '+Math.round(drift.to.sw*100)+tr('%. Порції основних прийомів ще під попередню частку.','%. Main meal servings still follow the previous share.')+'</p>':'')+
        '<p class="hint">'+tr('Перерахунок змінить порції ще не з’їдених прийомів. Щоденник, зафіксовані порції, напої й смаколик не зміняться.','Recalculating changes servings of meals not yet eaten. The diary, fixed servings, drinks and treats stay as they are.')+'</p>'+
        '<div class="dp-actions"><button type="button" class="btn primary" data-dp="retarget">'+tr('Перерахувати порції','Recalculate servings')+'</button><button type="button" class="btn" data-dp="retarget-keep">'+tr('Залишити як є','Keep as is')+'</button></div></div>':'')+
      energyHtml(tot,full,t,day,di)+(can?stockWarning(day,incomplete)+offerHtml(full):'')+
      (today?statusHtml(today.level,today.issues.join('; ')):'')+
      (today&&today.level!=='green'&&['vegan','vegetarian'].includes(state.profile.diet)&&!state.settings.powder&&tot.p<0.9*t.prot?
        '<p class="hint">'+tr('Рослинного білка з цих страв не вистачає до норми. Можна дозволити гороховий протеїн у «Нормах і налаштуваннях», і він з’явиться в перекусах.','Plant dishes do not reach the protein target. You can allow pea protein in “Targets and settings” to add it to snacks.')+'</p>':'')+
      omegaHtml()+
      '<details class="dp-more dp-full-totals"><summary><span class="dp-head-macros">'+tr('Білки ','Protein ')+Math.round(tot.p)+tr(' г · Жири ',' g · Fat ')+Math.round(tot.f)+tr(' г · Вуглеводи ',' g · Carbs ')+Math.round(tot.cb)+tr(' г',' g')+'</span></summary>'+nutrientHtml(tot,t)+'</details>'+
      '<p class="hint" role="status">'+escape(notice)+'</p>'+avoidOfferHtml()+
      (can&&incomplete||availableUndo&&can&&!undo.mid?'<div class="dp-actions">'+(can&&incomplete?'<button type="button" class="btn primary" data-dp="fill">'+tr('Заповнити й доповнити прийоми','Fill and complete meals')+'</button>':'')+
       (availableUndo&&can&&!undo.mid?'<button type="button" class="btn" data-dp="undo">'+tr('Скасувати зміну','Undo change')+'</button>':'')+'</div>':'')+'</section>'+
      (rejected?'<p class="notice">'+tr('Деякі позиції більше не відповідають обмеженням. Вони не враховані в підсумку та покупках.','Some items no longer match your restrictions. They are excluded from totals and shopping.')+'</p>':'')+
      (isIssued()&&!picked.length?'<div class="dp-card dp-empty-day">'+tr('На цей день меню ще не складено.','There is no plan for this day yet.')+'</div>':
      '<div class="dp-meals">'+getPlan().filter(m=>m.id!=='sw'||rows(day,m.id).length||can).map(m=>{
        const rs=rows(day,m.id), editable=can&&!isDone(di,m.id);
        const title=escape(window.nutriLanguage==='en'?(window.NUTRI_EN?.[m.name]||m.name):m.name);
        const heading='<header class="dp-meal-title"><h4>'+mealIcon(m.id)+title+'</h4>'+
          (rs.length?'<span class="dp-meal-kcal">'+Math.round(mealEnergy(day,m.id).k)+tr(' ккал',' kcal')+'</span>':'')+'</header>';
        const treat=m.id==='sw'&&editable, preview=treat&&!rs.length?treatChoices(day,di,full)[0]:null;
        const actions='<div class="dp-actions dp-meal-actions">'+
          (preview?'<button class="btn" type="button" data-dp="treat-add" data-mid="sw" data-id="'+preview.entries[0].id+'" data-g="'+preview.entries[0].g+'">'+tr('Додати','Add')+'</button>':'')+
          (rs.some(r=>item(r))?'<button class="btn" type="button" data-dp="done" data-mid="'+m.id+'" aria-pressed="'+isDone(di,m.id)+'">'+(isDone(di,m.id)?tr('✓ З’їдено','✓ Eaten'):tr('З’їдено','Mark eaten'))+'</button>':'')+
          ((rs.length||preview)&&maySwap(di,day,m.id)?'<button class="btn dp-swap-trigger" type="button" data-dp="swap" data-mid="'+m.id+'" aria-expanded="'+(swap?.mid===m.id&&swap.store===draft()&&swap.key===swapKey(di,day,t,m.id))+'">'+tr('⇄ Замінити','⇄ Swap')+'</button>':'')+
           (editable?'<button class="btn" type="button" data-dp="pick" data-mid="'+m.id+'">'+(preview?tr('Вручну','Manual'):tr('+ Додати','+ Add'))+'</button>':'')+
          (editable&&rs.length?'<button class="btn dp-ellipsis" type="button" data-dp="actions" data-mid="'+m.id+'" aria-label="'+tr('Керування порціями: ','Manage servings: ')+title+'" aria-expanded="'+openMeals.has(m.id)+'" aria-controls="dp-controls-'+m.id+'">⋯</button>':'')+'</div>';
        const menu=rs.map((r,n)=>{
          const x=item(r),p=get(r.id),key=m.id+':'+n;
          return '<div class="dp-row"><details class="dp-food-info" data-dp-row-key="'+key+'" '+(openFoods.has(key)?'open':'')+'><summary><span>'+
            escape(p?name(p):tr('Недоступна позиція','Unavailable item'))+'</span> '+menuPortion(p,r.g)+'</summary>'+
            (x?'<p class="hint">'+gramsHtml(p,r.g)+' · '+fmtN(x.tot.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(x.tot.p)+tr(' г · Ж ',' g · F ')+fmtN(x.tot.f)+tr(' г · В ',' g · C ')+fmtN(x.tot.cb)+tr(' г',' g')+'</p>':'<p class="hint">'+tr('Не враховано. Замініть або видаліть.','Not counted. Replace or remove.')+'</p>')+
            (x?.recipe?recipeHtml(x.recipe,r.g,x.p):'')+'</details></div>';
        }).join('');
        const controls=editable&&rs.length?'<div class="dp-edit-meal" id="dp-controls-'+m.id+'" '+(openMeals.has(m.id)?'':'hidden')+'>'+
          rs.map((r,n)=>{
            const p=get(r.id), x=item(r), attr=' data-mid="'+m.id+'" data-index="'+n+'" ';
            return '<div><b>'+escape(p?name(p):tr('Недоступна позиція','Unavailable item'))+'</b><div class="dp-controls">'+
              '<label>'+tr('Порція','Serving')+' <input aria-label="'+escape(tr('Порція: ','Serving: ')+(p?name(p):''))+'" type="number" inputmode="numeric" min="1" max="1500" data-dp="grams"'+attr+'value="'+r.g+'" '+(!x||r.lock?'disabled':'')+'> '+unit(p)+'</label>'+
              '<label><input type="checkbox" data-dp="lock"'+attr+(r.lock?'checked':'')+'> '+tr('Зафіксувати','Keep fixed')+'</label>'+
              '<button class="btn" type="button" data-dp="pick"'+attr+(r.lock?'disabled':'')+'>'+tr('Замінити','Replace')+'</button>'+
              (p&&m.id!=='sw'?'<button class="btn" type="button" data-dp="favorites"'+attr+'aria-pressed="'+!!liked(r.id)+'">'+(liked(r.id)?tr('★ Улюблене','★ Favourite'):tr('☆ Подобається','☆ Like'))+'</button>'+
               '<button class="btn" type="button" data-dp="avoid"'+attr+'aria-pressed="'+!!avoided(r.id)+'">'+(avoided(r.id)?tr('Знову пропонувати','Suggest again'):tr('Не пропонувати','Do not suggest'))+'</button>':'')+
              '<button class="btn" type="button" data-dp="remove" '+attr+(r.lock?'disabled':'')+'>'+tr('Видалити','Remove')+'</button></div></div>';
          }).join('')+'</div>':'';
        const note=availableUndo&&can&&undo.mid===m.id&&undo.di===di?'<p class="dp-card-note" aria-live="polite">'+escape(cardNote)+' · <button type="button" class="dp-link" data-dp="undo">'+tr('Скасувати','Undo')+'</button></p>':'';
        return '<section class="dp-card" data-dp-card="'+m.id+'">'+heading+note+(m.id==='d'?batchNote(day,di):'')+'<div class="dp-meal-items">'+(menu||(treat?treatPreview(preview,day,full):'<p class="hint">'+tr('Нічого не додано','Nothing added')+'</p>'))+'</div>'+
          (treat?'<label class="dp-treat-auto"><input type="checkbox" data-dp="auto-treat" data-mid="sw" '+(draft().autoTreat?'checked':'')+'> '+tr('Додавати автоматично','Add automatically')+'</label>':'')+
          (editable||rs.some(r=>item(r))?actions:'')+swapHtml(day,m,di,t)+controls+
          (editable?completionHtml(day,m,di,t):'')+'</section>';
      }).join('')+'</div>')+
       '<section class="dp-tools">'+'<p class="hint" data-dp-actual>'+tr('З’їдено: ','Eaten: ')+(actualNow.count?Math.round(actualNow.k)+tr(' ккал · Б ',' kcal · P ')+Math.round(actualNow.p)+tr(' · Ж ',' · F ')+Math.round(actualNow.f)+tr(' · В ',' · C ')+Math.round(actualNow.cb):'—')+'</p>'+
       '<div class="dp-actions">'+(can&&(weekEmpty||draft().mode==='auto')?'<button type="button" class="btn" data-dp="week">'+tr('Скласти меню на весь тиждень','Plan the whole week')+'</button>':'')+
       '<button type="button" class="btn" data-dp="extra">'+tr('+ Поза планом','+ Off-plan food')+'</button></div>'+
       (can?'<details class="dp-more dp-menu-options" '+(menuOptionsOpen?'open':'')+'><summary>'+tr('Налаштування меню','Menu options')+'</summary><label class="f">'+tr('Як вам зручніше харчуватися?','How would you like to plan your meals?')+
       '<select data-dp="week-mode">'+Object.entries(weekModes).map(([k,l])=>'<option value="'+k+'"'+(k===weekMode()?' selected':'')+'>'+tr(l[0],l[1])+'</option>').join('')+
       '</select><span class="hint">'+tr(...weekModes[weekMode()].slice(2))+'</span></label><label class="dp-simple"><input type="checkbox" data-dp="simple" '+(draft().simpleShopping?'checked':'')+'> '+tr('Прості покупки','Simple shopping')+'</label>'+planOptions()+'</details>':'')+'</section>'+
       (log().extras.some(x=>x.di===di)?'<section class="dp-card"><h4>'+tr('Поза планом','Off-plan food')+'</h4><ul>'+
         log().extras.map((r,i)=>r.di!==di?'':'<li>'+escape(get(r.id)?name(get(r.id)):r.id)+' · '+r.g+' '+unit(get(r.id))+' <button type="button" class="btn" data-dp="extra-remove" data-index="'+i+'">'+tr('Видалити','Remove')+'</button></li>').join('')+'</ul></section>':'')+
       (can?'<section class="dp-card dp-balance"><h4>'+tr('Баланс дня','Daily balance')+'</h4>'+
       topUpHtml(di,day,t,tot)+
      (!tot.k?'<p class="hint">'+tr('Додайте першу страву, щоб побачити баланс.','Add your first dish to see the balance.')+'</p>':
       pending.length?'<h4>'+tr('Що можна змінити','Suggested changes')+'</h4><p class="hint">'+tr('Обирайте один варіант за раз. Це прогноз, а не зміна меню.','Choose one option at a time. This is a preview, not a change to your menu.')+'</p>'+
        '<ol class="dp-suggestions">'+pending.map((x,i)=>'<li><b>'+escape(x.label)+'</b> <span class="hint">· '+escape(getPlan().find(m=>m.id===x.mid).name)+'</span>'+
          '<p>'+tr('Після зміни: ','After the change: ')+fmtN(x.after.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(x.after.p)+tr(' г · Ж ',' g · F ')+fmtN(x.after.f)+tr(' г · В ',' g · C ')+fmtN(x.after.cb)+tr(' г',' g')+'</p>'+
          cartBadge(x.cart)+'<button type="button" class="btn" data-dp="apply" data-index="'+i+'">'+tr('Застосувати','Apply')+'</button></li>').join('')+'</ol><button type="button" class="btn" data-dp="dismiss">'+tr('Залишити як є','Leave as is')+'</button>':
        '<p class="hint">'+(!readyToBalance(day,t)?tr('Спершу складіть основні прийоми. Добір невеликих доповнень з’явиться, коли основна частина меню готова.','Plan the main meals first. Small add-ons appear once most of the day is planned.'):muted===signature?tr('Меню залишено без змін.','Menu left unchanged.'):balanceStatus({...tot,c:tot.cb},t).cls==='ok'?tr('Нічого вирівнювати не потрібно.','No adjustment needed.'):tr('Немає доречного невеликого виправлення. Перегляньте порції або доповніть порожні прийоми.','No suitable small adjustment. Review portions or fill empty meals.'))+'</p>')+'</section>':'')+
       '<details class="dp-more"><summary>'+tr('Тиждень · план / факт','Week · plan / actual')+'</summary>'+weeklyIntakeHtml()+'</details>';
    box.querySelectorAll('.dp-food-info').forEach(el=>el.addEventListener('toggle',()=>{if(el.isConnected){const key=el.dataset.dpRowKey;el.open?openFoods.add(key):openFoods.delete(key);}}));
    document.body.classList.toggle('dp-sheet-open',!!box.querySelector('.dp-sheet'));
    if(can)bindStock(box.querySelector('.dp-home'),false);
    box.querySelector('.dp-home')?.addEventListener('toggle',e=>{if(e.target.isConnected)stockOpen=e.target.open;});
    box.querySelector('.dp-menu-options')?.addEventListener('toggle',e=>{if(e.target.isConnected)menuOptionsOpen=e.target.open;});
    const list=buyRows(), buy=toBuy(), week=can&&draft().days.some(d=>idsOf(d).length)?weekStatus(full):null;
    const pantry=draft().pantry.map(ingredient).filter(Boolean);
    byId('dpShopping').innerHTML='<h3>'+tr('Покупки для плану зі страв','Dish-plan shopping')+'</h3>'+
      '<p class="hint">'+tr('Потрібно купити: ','To buy: ')+buy.length+' / '+list.length+tr(' позицій плану',' planned items')+'</p>'+
      (list.length?'<ul class="dp-shopping">'+list.map(({p,g,ids,from,need,stocked})=>'<li><label><input type="checkbox" data-dp-stock="'+escape(p.i)+'" data-dp-stock-ids="'+escape(ids.join(' '))+'" data-dp-stock-from="'+escape(from.join(' '))+'"'+(!need?' checked':'')+
        '> <span>'+escape(name(p))+'</span></label><b>'+buyPortion(p,g)+(stocked&&need?'<small class="fr-need">'+tr('Докупити ','Buy ')+buyPortion(p,need)+'</small>':'')+'</b></li>').join('')+'</ul>'+
        '<button class="btn" type="button" data-dp-copy '+(buy.length?'':'disabled')+'>'+tr('Скопіювати, що купити','Copy items to buy')+'</button>':
        '<p class="hint">'+tr('Список з’явиться, коли ви додасте страви.','Add dishes to populate the list.')+'</p>')+
      '<details class="dp-pantry" '+(pantryOpen?'open':'')+'><summary>'+tr('Що є вдома','What I have at home')+' · '+pantry.length+'</summary>'+
        '<p class="hint">'+tr('Позначка означає, що продукту вистачить на весь план. Для часткового запасу вкажіть кількість нижче.','Check items you have enough of for the plan. Set partial quantities below.')+'</p>'+
        '<form class="dp-controls" id="dpStockForm"><label>'+tr('Знайти продукт','Find an ingredient')+' <input type="search" name="query"></label>'+
        '<label>'+tr('Є вдома','In stock')+' <select name="food" aria-label="'+tr('Продукт є вдома','Ingredient in stock')+'" required></select></label>'+
        '<button type="submit" class="btn">'+tr('Додати','Add')+'</button></form>'+
        '<ul class="dp-shopping">'+pantry.map(p=>'<li><span>'+escape(name(p))+'</span>'+quantityButton(p)+'<button class="btn" type="button" data-dp-stock-remove="'+escape(p.i)+'">'+tr('Прибрати','Remove')+'</button></li>').join('')+'</ul></details>'+
       '<div class="dp-actions"><button type="button" class="btn" data-dp-print '+(shareReason()?'disabled':'')+'>'+tr('PDF / друк','PDF / print')+'</button>'+
       '</div>'+
       (can?'<details class="dp-more dp-export"><summary>'+tr('Передача меню','Share the plan')+'</summary>'+(week?statusHtml(week.level,weekStatusText(week)):'')+(week&&week.level==='red'?'<p class="hint">'+escape(clientBlock())+'</p>':'')+'<button type="button" class="btn" data-dp-share '+(clientBlock()?'disabled':'')+'>'+tr('Створити клієнтське посилання','Create client link')+'</button></details>':'');
    const sb=byId('dpShopping'), sf=sb.querySelector('#dpStockForm');
    if(sf){
      const refresh=()=>{
        const q=sf.elements.query.value.trim().toLocaleLowerCase(), ls=sf.elements.food,value=ls.value;
        /* Однакові назви (продукт і складник рецептів) показуємо один раз. */
        const byName=new Map();
        for(const p of [...PRODUCTS,...Object.values(RECIPE_PANTRY)])
          if(stockSelectable(p)&&!SHOP_ONLY.has(p.i)&&!pantryHas(p.i)&&(!q||name(p).toLocaleLowerCase().includes(q))&&!byName.has(name(p)))byName.set(name(p),p);
        const options=[...byName.values()].sort((a,b)=>name(a).localeCompare(name(b)));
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
    if(mid!=='extra'&&(!canEdit()||isDone(state.activeDay,mid)||r?.lock||(!r&&rows(d,mid).length>=14)))return;
    const dialog=byId('dpChooseDialog'), form=byId('dpChoose');
    current={draft:draft(),di:state.activeDay,mid,n,old:r?.id};
    form.reset();form.elements.meal.value=mid;form.elements.query.value='';filterMode='popular';
    byId('dpChooseTitle').textContent=mid==='extra'?tr('Додати поза планом','Add off-plan food'):tr('Обрати страву або продукт','Choose dish or food');
    byId('dpSelected').textContent=r&&get(r.id)?name(get(r.id)):'';
    byId('dpNewRecipe').hidden=!canEdit()||mid==='extra';
    refreshOptions();
    if(r)form.elements.food.value=r.id;
    pickerQuantity(r?get(r.id):null,r?.g);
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
      draft().mode=b.dataset.dpMode;notice='';syncFormFromState();renderAll();
    });
    const box=byId('dishPlanner');
    byId('refreshDishes')?.addEventListener('click',()=>box.querySelector('[data-dp=replan]')?.click());
    box.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!swap)return;
      const mid=swap.mid;swap=null;render();box.querySelector('[data-dp=swap][data-mid="'+mid+'"]')?.focus();
    });
    box.addEventListener('click',e=>{
      const span=e.target.closest('[data-span]');
      if(span&&canEdit()){
        draft().period=Number(span.dataset.span);offer=null;rerender();
        box.querySelector('[data-span="'+span.dataset.span+'"]')?.focus({preventScroll:true});return;
      }
      const b=e.target.closest('button[data-dp]');if(!b||!activeMode()||planBlock())return;
      const {dp,mid}=b.dataset, n=+(b.dataset.index??-1), di=state.activeDay, day=draft().days[di]||{};
      if(dp==='extra'){openPicker('extra',-1);return;}
      if(dp==='extra-remove'){if(log().extras[n]?.di===di){log().extras.splice(n,1);rerender();}return;}
      if(dp==='done'&&mealIds().includes(mid)){
        const d=log(), key=di+':'+mid, values=rows(day,mid).map(item);
        if(d.eaten[key])delete d.eaten[key];
        else if(values.length&&values.every(Boolean))d.eaten[key]=values.reduce((a,x)=>sum(a,x.tot),zero());
        undo=null;topUp=null;rerender();return;
      }
      if(!canEdit())return;
      if(dp==='favorites'||dp==='avoid'||dp==='restore'){
        const id=dp==='restore'?b.dataset.food:rows(day,mid)[n]?.id;
        if(!id||!get(id))return;
        setTaste(id,dp==='favorites'?dp:'avoid');
        notice=tr('Вподобання збережено. Поточні страви залишилися без змін.','Preference saved. Your existing meals are unchanged.');
        // Після «Не пропонувати» одразу пропонуємо замінити цю страву в днях, де вона ще стоїть.
        const left=dp==='avoid'&&avoided(id)?avoidPlaces(id).length:0;
        avoidOffer=left?{store:draft(),id}:null;
        if(left)notice=tr('Страву більше не пропонуватимемо. Прийомів, де вона ще стоїть: ','This dish will not be suggested again. Meals that still include it: ')+left+'.';
        rerender();
        box.querySelector(dp==='restore'?'[data-dp=replan]':'[data-dp="'+dp+'"][data-mid="'+mid+'"][data-index="'+n+'"]')?.focus();
        return;
      }
      if(dp==='treat-add'){
        if(mid!=='sw'||rows(day,mid).length)return;
        const option=treatChoices(day,di,calcTargets())[0], row=option?.entries[0];
        if(!row||row.id!==b.dataset.id||row.g!==Number(b.dataset.g)){render();return;}
        editDay({...day,sw:option.entries},tr('Смаколик додано','Treat added'),'sw');
        box.querySelector('[data-dp=swap][data-mid=sw]')?.focus({preventScroll:true});return;
      }
      if(dp==='edit-stock'){
        const panel=box.querySelector('.dp-home');panel.open=true;
        panel.querySelector('select').focus({preventScroll:true});panel.scrollIntoView({block:'start'});return;
      }
      if(['swap','swap-preview','swap-apply','swap-close','swap-dismiss'].includes(dp)){
        if(!mealIds().includes(mid)||!maySwap(di,day,mid))return;
        const t=planTargets(day,di,calcTargets()),m=getPlan().find(x=>x.id===mid),key=swapKey(di,day,t,mid);
        const valid=swap?.store===draft()&&swap.mid===mid&&swap.key===key;
        if(dp==='swap-apply'){
          const opt=valid&&swap.options[swap.selected];if(!opt)return;
          const fixed=rows(day,mid).filter(r=>r.lock);
          if(mid==='sw'&&!treatChoices(day,di,calcTargets(),swap.only).some(x=>x.entries[0].id===opt.entries[0].id&&x.entries[0].g===opt.entries[0].g))return;
          if(!opt.entries.every(r=>item(r)&&limitAllows(get(r.id),di,{...day,[mid]:fixed})))return;
          const prior=draft().skipped;
          const removed=rows(day,mid).filter(r=>!r.lock&&get(r.id)?.recipe&&!opt.entries.some(x=>x.id===r.id)).map(r=>r.id);
          draft().skipped=[...new Set([...removed,...prior])].slice(0,8);
          swap=null;editDay({...day,[mid]:[...fixed,...opt.entries]},!rows(day,mid).length?tr('Смаколик додано','Treat added'):mealLabel(m)+tr(' замінено',' swapped'),mid);
          undo.skipped=prior;
          box.querySelector('[data-dp=swap][data-mid="'+mid+'"]')?.focus();return;
        }
        if(dp==='swap-close'||dp==='swap-dismiss'||(dp==='swap'&&valid))swap=null;
        else if(dp==='swap')swap={store:draft(),mid,key,only:onlyHome(),selected:-1,options:swapOptions(day,m,di,t,onlyHome())};
        else if(valid&&swap.options[n])swap.selected=n;else return;
        render();
        (dp==='swap-preview'?box.querySelector('[data-dp=swap-preview][data-index="'+n+'"]'):
          swap&&onlyHome()?box.querySelector('.dp-sheet-close'):swap?box.querySelector('[data-dp=swap-home][data-mid="'+mid+'"]'):box.querySelector('[data-dp=swap][data-mid="'+mid+'"]'))?.focus();
        return;
      }
      if(dp==='retarget'||dp==='retarget-keep'){
        const t=calcTargets();
        if(dp==='retarget'&&targetDrift(t)){
          const source=copy(draft().days);
          draft().days=retargetDays(t);
          if(onlyHome()&&exceedsInventory(draft().days,source)){
            draft().days=source;notice=tr('Збережено попередні порції. Перевірте запаси.','Servings retained. Check stock.');render();return;
          }
          const changed=JSON.stringify(source)!==JSON.stringify(draft().days);
          if(changed)undo={draft:draft(),days:source,basis:draft().basis};
          const off=draft().days.filter((d,i)=>idsOf(d).length&&dayStatus(d,i,t).level!=='green').length;
          notice=(changed?tr('Порції перераховано під ','Servings recalculated for ')+Math.round(t.kcal)+tr(' ккал. З’їдені прийоми й зафіксовані порції не змінено.',' kcal. Eaten meals and fixed servings were not changed.'):tr('Немає порцій, які можна перерахувати.','No servings can be recalculated.'))+
            (off?tr(' Днів, які варто перевірити: ',' Days to review: ')+off+'.':'');
        }
        draft().basis=basisOf(t);topUp=null;completion=null;rerender();return;
      }
      if(dp==='actions'){
        const opened=!openMeals.has(mid);opened?openMeals.add(mid):openMeals.delete(mid);
        b.setAttribute('aria-expanded',String(opened));byId('dp-controls-'+mid).hidden=!opened;return;
      }
      if(['complete','complete-next','complete-apply'].includes(dp)){
        const t=planTargets(day,di,calcTargets()),m=getPlan().find(x=>x.id===mid), key=modalKey(di,day,t,mid), options=completionOptions(day,m,di,t);
        if(!options.length)return;
        const same=completion?.key===key&&completion.draft===draft();
        if(dp==='complete-apply'){
          if(!same)return;
          const opt=options[completion.n%options.length];
          completion=null;editDay({...day,[mid]:[...rows(day,mid),...opt.entries]},
            tr('Прийом доповнено. Ваші порції не змінено.','Meal completed. Your portions were not changed.'));return;
        }
        completion=dp==='complete'&&same?null:{draft:draft(),key,n:dp==='complete-next'&&same?completion.n+1:0};
        render();box.querySelector('[data-dp=complete][data-mid="'+mid+'"]')?.focus();return;
      }
      if(dp==='pick'){openPicker(mid,n);return;}
      if(dp==='topup'){
        const t=planTargets(day,di,calcTargets()),key=topUpKey(di,day,t);
        topUp=topUp?.store===draft()&&topUp.key===key?null:{store:draft(),key,options:topUpOptions(day,di,t)};
        render();box.querySelector('[data-dp=topup]')?.focus();return;
      }
      if(dp==='topup-apply'&&topUp?.store===draft()&&topUp.key===topUpKey(di,day,planTargets(day,di,calcTargets()))){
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
        const result=autoFill(day,di,planTargets(day,di,calcTargets()));
        result.day=withTreat(result.day,di,calcTargets());
        const msg=result.stopped?tr('Деякі заплановані прийоми залишились порожніми: не вистачає енергії або сумісних страв.','Some meals stay empty: insufficient energy room or compatible dishes.'):
          JSON.stringify(result.day)===JSON.stringify(day)?tr('Не знайдено доречного доповнення.','No suitable addition found.'):tr('Меню доповнено. Уже внесені порції не змінено.','Empty meals filled. Your choices are unchanged.');
        if(JSON.stringify(result.day)!==JSON.stringify(day))editDay(result.day,msg);
        else {notice=msg;render();}
      }
      if(dp==='avoid-replace'){replaceAvoided(b.dataset.food);rerender();box.querySelector('[data-dp=undo]')?.focus();return;}
      if(['build','replan','week','accept-offer'].includes(dp)){refreshPeriod(dp);return;}
      if(dp==='offer'){
        b.disabled=true;b.textContent=tr('Підбираємо…','Planning…');
        requestAnimationFrame(()=>setTimeout(()=>{
          if(!b.isConnected)return;
          makeOffer(calcTargets());render();box.querySelector('.fr-offer')?.scrollIntoView({block:'start'});
        },0));
        return;
      }
      if(dp==='close-offer'){offer=null;render();return;}
      if(dp==='undo'&&undo?.draft===draft()&&(undo.days||undo.di===di)){
        if(undo.days)draft().days=undo.days;else draft().days[di]=undo.day;
        if(undo.skipped)draft().skipped=undo.skipped;
        if(undo.basis)draft().basis=undo.basis;
        if(undo.period){draft().period=undo.period;draft().pantryMode=undo.pantryMode;draft().stockChanged=undo.stockChanged;}
        offer=null;
        undo=null;notice='';muted='';rerender();
      }
      if(dp==='remove'&&rows(day,mid)[n]&&!rows(day,mid)[n].lock)editDay({...day,[mid]:rows(day,mid).filter((_,i)=>i!==n)});
      if(dp==='apply'&&pending[n]){
        const {mid,n:index,entries}=pending[n], list=rows(day,mid);
        if(isDone(di,mid)||(index>=0&&list[index]?.lock))return;
        editDay({...day,[mid]:index<0?[...list,...entries]:[...list.slice(0,index),...entries,...list.slice(index+1)]},tr('Зміну застосовано.','Suggestion applied.'));
      }
      if(dp==='dismiss'){const t=planTargets(day,di,calcTargets());muted=proposalSignature(di,day,t);render();}

    });
    box.addEventListener('change',e=>{
      const mode=e.target.closest('select[data-dp=week-mode]');
      if(mode&&canEdit()&&!planBlock()&&Object.hasOwn(weekModes,mode.value)){
        state.settings.weekMode=mode.value;menuOptionsOpen=true;rerender();
        box.querySelector('[data-dp=week-mode]')?.focus();return;
      }
      const b=e.target.closest('input[data-dp]');if(!b||!canEdit()||planBlock()||isDone(state.activeDay,b.dataset.mid))return;
      if(b.dataset.dp==='auto-treat'){
        draft().autoTreat=b.checked;offer=null;
        const di=state.activeDay, day=draft().days[di], updated=withTreat(day,di,calcTargets());
        if(day!==updated)editDay(updated,tr('Смаколик додано','Treat added'),'sw');
        else rerender();
        box.querySelector('[data-dp=auto-treat]')?.focus({preventScroll:true});return;
      }
      if(b.dataset.dp==='swap-home'){
        const di=state.activeDay, day=draft().days[di], mid=b.dataset.mid,m=getPlan().find(x=>x.id===mid);
        if(!m||!maySwap(di,day,mid))return;
        const t=planTargets(day,di,calcTargets());
        swap={store:draft(),mid,key:swapKey(di,day,t,mid),only:b.checked,selected:-1,options:swapOptions(day,m,di,t,b.checked)};
        render();box.querySelector('[data-dp=swap-home][data-mid="'+mid+'"]')?.focus();return;
      }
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
    matches.addEventListener('click',e=>{
      const fav=e.target.closest('[data-dp-favorite]');
      if(fav){const id=fav.dataset.dpFavorite;
        setTaste(id,'favorites');
        refreshOptions();saveLocal();return;}
      selectMatch(e.target.closest('[data-dp-match]'));
    });
    byId('dpSearchFilters').addEventListener('click',e=>{
      const b=e.target.closest('[data-filter]');if(b){filterMode=b.dataset.filter;refreshOptions();}
    });
    byId('dpNewRecipe').onclick=()=>{
      if(!canEdit()||planBlock())return;
      byId('dpChooseDialog').close();
      byId('dpRecipeForm').reset();byId('dpRecipeError').textContent='';editor=[['','']];redrawEditor();
      byId('dpRecipeDialog').showModal();
    };
    form.elements.query.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();selectMatch(matches.querySelector('[data-dp-match]'));}
    });
    form.elements.food.addEventListener('change',()=>{
      const p=get(form.elements.food.value);
      pickerQuantity(p);
      byId('dpSelected').textContent=p?tr('Обрано: ','Selected: ')+name(p):'';
      matches.querySelectorAll('[data-dp-match]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dpMatch===p?.i)));
      const label=byId('dpGramLabel');if(label)label.textContent=p?unit(p)+basis(p):tr('г','g');
    });
    form.elements.measure.addEventListener('change',()=>{
      const p=get(form.elements.food.value),val=Number(form.elements.grams.value);
      const scale=form.elements.measure.value==='unit'?(houseUnit(p)?.g||1):1;
      // Preserve exact mass when changing units. If a mass is not a quarter-unit, stay in mass mode.
      const g=Number.isFinite(val)&&val>0?Math.round(val*(current?.scale||1)):null;
      if(g&&scale!==1&&(Math.abs(g/scale*4-Math.round(g/scale*4))>0.002||
        ((p.i==='p18'||p.i==='dp-eggs-whole')&&g%scale!==0)))form.elements.measure.value='mass';
      setPickerGram(p,g);
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(!current||current.draft!==draft()||state.activeDay!==current.di||!activeMode()||planBlock())return;
      const {di,mid,n,old}=current, day=draft().days[di], list=rows(day,mid);
      const p=get(form.elements.food.value), g=Math.round(Number(form.elements.grams.value)*(current.scale||1));
      if(!available(p)||!isGram(g))return;
      const row={id:p.i,g,lock:false};
      if(mid==='extra'){
        if(log().extras.length>=500)return;
        log().extras.push({di,id:p.i,g});draft().recent=[p.i,...draft().recent.filter(id=>id!==p.i)].slice(0,24);
        byId('dpChooseDialog').close();rerender();return;
      }
      if(!canEdit()||isDone(di,mid)||!limitAllows(p,di,day,old)||(n>=0&&(list[n]?.lock||list[n]?.id!==old))||(n<0&&list.length>=14))return;
      draft().recent=[p.i,...draft().recent.filter(id=>id!==p.i)].slice(0,24);
      byId('dpChooseDialog').close();editDay({...day,[mid]:n<0?[...list,row]:[...list.slice(0,n),row,...list.slice(n+1)]});
    });
    function markStock(id,checked){
      const ids=[].concat(id).filter(ingredient);
      if(!ids.length||!activeMode()||planBlock())return;
      for(const x of ids)toggleStock(x,checked);swap=null;rerender();
    }
    const shop=byId('dpShopping');
    shop.addEventListener('submit',e=>{
      if(e.target.id!=='dpStockForm')return;
      e.preventDefault();pantryOpen=true;markStock(e.target.elements.food.value,true);
      shop.querySelector('#dpStockForm [name=query]')?.focus();
    });
    shop.addEventListener('change',e=>{
      if(!e.target.matches('[data-dp-stock]'))return;
      /* Рядок може поєднувати варений і сирий продукт: позначаємо обидва. */
      const el=e.target;
      markStock(el.checked?el.dataset.dpStockIds.split(' '):[...new Set([el.dataset.dpStock,...el.dataset.dpStockFrom.split(' ')])],el.checked);
      [...shop.querySelectorAll('[data-dp-stock]')].find(x=>x.dataset.dpStock===e.target.dataset.dpStock)?.focus();
    });
    shop.addEventListener('click',async e=>{
      if(!activeMode()||planBlock())return;
      if(e.target.closest('[data-dp-print]')&&!shareReason()){buildDishPrint();window.print();return;}
      const sharing=e.target.closest('[data-dp-share]');
      if(sharing&&canEdit()&&!clientBlock()){await shareDish(sharing);return;}
      const amount=e.target.closest('[data-qty]');
      if(amount){editQuantity(amount);return;}
      const rem=e.target.closest('[data-dp-stock-remove]');
      if(rem){pantryOpen=true;markStock(rem.dataset.dpStockRemove,false);return;}
      const b=e.target.closest('[data-dp-copy]'), list=toBuy();
      if(!b||!list.length)return;
      try{
        await navigator.clipboard.writeText(list.map(([p,g])=>name(p)+' — '+buyPortion(p,g)).join('\n'));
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
      e.preventDefault();if(!canEdit()||planBlock())return;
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
  function shareReason(){
    return planBlock()||(!draft().days.some(d=>idsOf(d).length)?tr('Спершу додайте страви.','Add dishes first.'):
      draft().days.some(d=>idsOf(d).some(r=>!item(r)))?tr('Замініть недоступні страви перед друком або передачею.','Replace unavailable dishes before printing or sharing.'):'');
  }
  /* Клієнтське посилання створюємо лише для меню без червоних днів. */
  function clientBlock(){
    const r=shareReason();if(r)return r;
    return weekStatus().level==='red'?tr('Клієнтське посилання вимкнено: меню неповне. Заповніть або виправте дні з червоною позначкою.','Client link is off: the menu is incomplete. Fill or fix the days marked red.'):'';
  }
  async function shareDish(b){
    if(clientBlock())return;
    const t=calcTargets(), id=newId(), used=new Set(), recipes=new Set();
    const days=draft().days.map(d=>Object.fromEntries(getPlan().map(m=>[m.id,rows(d,m.id).map(r=>{
      const x=item(r);used.add(r.id);if(r.id.startsWith('dr-'))recipes.add(r.id);
      if(x.recipe)for(const k of Object.keys(x.recipe.parts))used.add(k);
      return {...copy(r),lock:true};
    })])));
    const complete=days.filter(d=>mandatory().every(m=>d[m.id]?.length)).length;
    const week=weekStatus(t), issues=weekIssues(week);
    const detail=(complete<7?tr('Заповнено основні прийоми в ','Main meals filled on ')+complete+tr(' з 7 днів. Порожні прийоми залишаться порожніми. ',' of 7 days. Empty meals will stay empty. '):'')+
      (week.level!=='green'?tr('Стан меню: ','Menu status: ')+tr(...statusNames[week.level]).toLocaleLowerCase()+'.\n'+issues+'\n\n':'');
    if(!confirm(detail+tr('Створити клієнтське посилання? Його власник побачить меню, норми, виключення та нотатку, але не анкету, щоденник чи прогрес.',
      'Create a client link? Anyone with it can see the plan, targets, exclusions and note, not the profile, diary or progress.')))return;
    const payload={v:7,m:'c',id,p:clientShareProfile(),s:clientShareSettings(),n:state.note||'',
      issued:{kcal:t.kcal,prot:t.prot,fat:t.fat,carb:t.carb,fib:t.fib,dir:t.pace.dir,realRate:t.realRate},
      dp:{days,recipes:draft().recipes.filter(p=>recipes.has(p.i))},c:PRODUCTS.filter(p=>p.custom&&used.has(p.i))};
    try{
      if(!/^https?:$/.test(location.protocol))throw new Error(tr('Для посилання відкрийте сайт через вебсервер.','Open the app on a web server to share.'));
      const url=await packStateToUrl(true,payload);
      if(url.length>199900)throw new Error(tr('Посилання завелике. Скористайтеся PDF.','The link is too large. Use PDF.'));
      try{await navigator.clipboard.writeText(url);b.textContent=tr('Посилання скопійовано','Link copied');}
      catch{prompt(tr('Скопіюйте посилання:','Copy this link:'),url);}
    }catch(e){alert(e.message);}
  }
  function buildDishPrint(){
    const heading='<h1>'+tr('Мій раціон','My meal plan')+'</h1>';
    const note=state.note?'<p class="pnote">'+escape(state.note)+'</p>':'';
    const w=weekStatus(), warn=w.level==='red'?'<p class="pnote">'+tr('Меню неповне: ','Incomplete menu: ')+escape(weekIssues(w).replace(/\n/g,' · '))+'</p>':'';
    const lines=draft().days.map((d,di)=>{
      const tot=total(d);
      if(!idsOf(d).length)return '';
      return '<section class="day"><div class="dh"><h2>'+escape(DAY_NAMES[di])+'</h2><span>'+
        fmtN(tot.k)+tr(' ккал · Б ',' kcal · P ')+fmtN(tot.p)+tr(' · Ж ',' · F ')+fmtN(tot.f)+tr(' · В ',' · C ')+fmtN(tot.cb)+'</span></div><table><tbody>'+
        getPlan().flatMap(m=>rows(d,m.id).map(r=>{
          const p=get(r.id);
          return '<tr><td class="meal">'+escape(m.name)+'</td><td>'+escape(name(p))+'</td><td>'+portionExact(p,r.g)+'</td></tr>';
        })).join('')+'</tbody></table></section>';
    }).join('');
    byId('printView').innerHTML=heading+note+warn+lines+'<h3>'+tr('Продукти на тиждень','Weekly ingredients')+'</h3><ul>'+
      buyRows().map(({p,g})=>'<li>'+escape(name(p))+' · '+buyPortion(p,g)+'</li>').join('')+'</ul>'+
      (draft().pantry.length?'<h3>'+tr('Докупити для плану','To buy for the plan')+'</h3>'+
        (toBuy().length?'<ul>'+toBuy().map(([p,g])=>'<li>'+escape(name(p))+' · '+buyPortion(p,g)+'</li>').join('')+'</ul>':
          '<p>'+tr('Докуповувати нічого не потрібно.','No purchases needed.')+'</p>'):'');
  }
  if(typeof window!=='undefined')window.dishSlotDay=di=>activeMode()?slotDay(di):null;
  function snapDay(di){
    return getPlan().map(m=>({id:m.id,items:rows(draft().days[di],m.id).map(r=>{
      const value=item(r);
      if(!value)throw new Error('Перевірте склад страв у меню.');
      return snapFood(value.p,name(value.p),r.g,value.tot,100/r.g);
    })})).filter(m=>m.items.length);
  }
  return {snapDay,sanitize,render,activeMode,initialize,wizardStock,validateStock,diary,inactiveMeals,transferInactive,setMode:mode=>{draft().mode=mode;}};
})();
