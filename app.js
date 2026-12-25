/* ============ СТРУКТУРА ПРИЙОМІВ ЇЖІ ============ */
/* share — частка добової калорійності; comps — категорія + частка калорій прийому */
const MEAL_PLANS = {
  3:[ {id:'b', name:'Сніданок', share:0.30},
      {id:'l', name:'Обід',     share:0.40},
      {id:'d', name:'Вечеря',   share:0.30} ],
  4:[ {id:'b', name:'Сніданок', share:0.25},
      {id:'s1',name:'Перекус',  share:0.10},
      {id:'l', name:'Обід',     share:0.35},
      {id:'d', name:'Вечеря',   share:0.30} ],
  5:[ {id:'b', name:'Сніданок', share:0.25},
      {id:'s1',name:'Перекус 1',share:0.10},
      {id:'l', name:'Обід',     share:0.30},
      {id:'s2',name:'Перекус 2',share:0.10},
      {id:'d', name:'Вечеря',   share:0.25} ]
};
const MEAL_COMPS = {
  b: [ {cat:'carb',  sh:0.40}, {cat:'protein',sh:0.35}, {cat:'fat',sh:0.10}, {cat:'fruit',sh:0.15} ],
  s1:[ {cat:'snackProtein',sh:0.55}, {cat:'fruit',sh:0.30}, {cat:'fat',sh:0.15} ],
  s2:[ {cat:'snackProtein',sh:0.60}, {cat:'fruit',sh:0.40} ],
  l: [ {cat:'protein',sh:0.35},{cat:'carb',   sh:0.35}, {cat:'veg',sh:0.13}, {cat:'fat',sh:0.17} ],
  d: [ {cat:'protein',sh:0.35},{cat:'carb',   sh:0.28}, {cat:'veg',sh:0.22}, {cat:'fat',sh:0.15} ],
  sw:[ {cat:'sweet', sh:1} ]
};
/* план прийомів з урахуванням смаколика: його частка "відкушується"
   пропорційно від усіх основних прийомів (гнучка дієта 80/20) */
function getPlan(){
  const base = MEAL_PLANS[state.settings.meals];
  const s = (state.settings.sweetPct||0)/100;
  if(!s) return base;
  return base.map(m=>({...m, share:m.share*(1-s)}))
             .concat([{id:'sw', name:'Смаколик', share:s}]);
}
/* межі грамів на порцію (реалістичні розміри порцій) */
let PORTION_SCALE = 1;   /* росте для висококалорійних програм */
/* Стеля порції росте разом із калорійністю програми лише там, де це природно:
   більше каші, м'яса, гарніру. Огірків на 3000 ккал не їдять удвічі більше,
   ніж на 1600 — овочі, фрукти, жири та смаколики не масштабуємо. */
const SCALABLE = {carb:1, protein:1, dish:1, dairy:1};
function gramBounds(p){
  const [lo,hi] = rawBounds(p);
  const scalable = !!SCALABLE[p.dish ? 'dish' : p.c];
  const sc = scalable ? PORTION_SCALE : 1;
  if(state.settings.foodVolume==='compact' && !p.dish && (p.c==='veg' || (p.c==='fruit' && p.k<150)))
    return [Math.max(40,Math.round(lo*0.7)), Math.min(180,Math.round(hi*0.72))];
  const cap = p.ml ? 750 : (scalable && PORTION_SCALE > 1.8 ? 650 : 500);
  return [lo, Math.min(cap, Math.round(hi*sc))];  /* абсолютна стеля порції */
}
function rawBounds(p){
  if(p.gb) return p.gb;                              /* ручне уточнення */
  if(p.ml) return p.k>=60 ? [100,350] : [150,600];    /* напої */
  if(p.dish) return p.k<100 ? [150,450] : [80,350];  /* супи vs другі страви */
  switch(p.c){
    case 'veg':   return p.season ? [5,40] : [80,280];
    case 'fruit': return p.k>150 ? [15,60] : [80,350];   /* сухофрукти — малі порції */
    case 'dairy': return p.add ? [15,80] : (p.k>=100 ? [40,200] : [80,400]);
    case 'fat':   return p.k>=400 ? [7,60]              /* олії, горіхи, насіння */
                       : p.k>=200 ? [15,80]             /* тверді сири, бринза */
                       : [25,150];                      /* авокадо, оливки */
    case 'protein':return [50,300];
    case 'sweet': return p.k>=400 ? [15,100] : [30,250];
    case 'carb':  return p.k>=250 ? [20,150] : [60,400]; /* сухі крупи vs варене/хліб */
    default:      return [10,500];
  }
}

/* ============ ВИКЛЮЧЕННЯ: НАБОРИ ПРЕСЕТІВ ============ */
const PRESETS = Object.fromEntries(['fish','vegetarian','lactose','gluten','egg','soy','nuts'].map(tag =>
  [tag,PRODUCTS.filter(p=>p.excludes?.includes(tag)).map(p=>p.i)]));

/* Пресети, ручні виключення та точкові повернення зберігаються окремо.
   Інакше перетини наборів (наприклад, «вегетаріанське» містить увесь набір
   «без риби») роблять неможливим коректне вимкнення одного фільтра. */
function hasExclusionState(){
  const s=state.settings||{};
  return Array.isArray(s.activePresets) && Array.isArray(s.manualExcluded) && Array.isArray(s.includedOverrides);
}
function syncExcludedSettings(){
  const s=state.settings;
  const ex=new Set(s.manualExcluded||[]);
  for(const name of s.activePresets||[]) for(const id of PRESETS[name]||[]) ex.add(id);
  for(const id of s.includedOverrides||[]) ex.delete(id);
  s.excluded=[...ex]; /* сумісність зі старими файлами та клієнтськими посиланнями */
  return ex;
}
let EXCLUSION_CACHE = {sig:'', set:null};
function exclusionSignature(){
  const s=state.settings||{};
  return JSON.stringify([s.activePresets||[],s.manualExcluded||[],s.includedOverrides||[],s.excluded||[]]);
}
function clearExclusionCache(){ EXCLUSION_CACHE = {sig:'', set:null}; }
function migrateExclusionState(){
  const s=state.settings;
  if(hasExclusionState()){ syncExcludedSettings(); return; }

  const legacy=new Set(s.excluded||[]), claimed=new Set(), active=[];
  const candidates=Object.entries(PRESETS).map(([name,ids])=>({
    name, ids, matched:ids.filter(id=>legacy.has(id))
  })).filter(x=>x.matched.length/x.ids.length>=0.5)
    .sort((a,b)=>b.matched.length-a.matched.length);

  /* Найбільший відповідний набір забираємо першим. Так повністю ввімкнене
     «вегетаріанське» не перетворюється ще й на зайвий активний «без риби». */
  for(const x of candidates){
    const novel=x.matched.filter(id=>!claimed.has(id));
    if(novel.length<Math.max(2,Math.ceil(x.ids.length*0.15))) continue;
    active.push(x.name);
    for(const id of x.matched) claimed.add(id);
  }
  const presetUnion=new Set(active.flatMap(name=>PRESETS[name]||[]));
  s.activePresets=active;
  s.manualExcluded=[...legacy].filter(id=>!presetUnion.has(id));
  s.includedOverrides=[...presetUnion].filter(id=>!legacy.has(id));
  syncExcludedSettings();
  clearExclusionCache();
}
function excludedSet(){
  if(!hasExclusionState()) return new Set(state.settings.excluded||[]);
  const sig = exclusionSignature();
  if(EXCLUSION_CACHE.set && EXCLUSION_CACHE.sig===sig) return EXCLUSION_CACHE.set;
  const set = syncExcludedSettings();
  EXCLUSION_CACHE = {sig:exclusionSignature(), set};
  return set;
}
function setPresetState(name,on){
  migrateExclusionState();
  clearExclusionCache();
  const active=new Set(state.settings.activePresets);
  on ? active.add(name) : active.delete(name);
  state.settings.activePresets=[...active];
  const covered=new Set(state.settings.activePresets.flatMap(key=>PRESETS[key]||[]));
  state.settings.includedOverrides=(state.settings.includedOverrides||[])
    .filter(id=>covered.has(id) && !(on && (PRESETS[name]||[]).includes(id)));
  return syncExcludedSettings();
}
function setManualExclusion(ids,on){
  migrateExclusionState();
  clearExclusionCache();
  const manual=new Set(state.settings.manualExcluded), restored=new Set(state.settings.includedOverrides);
  const covered=new Set(state.settings.activePresets.flatMap(key=>PRESETS[key]||[]));
  for(const id of ids){
    if(on){ manual.add(id); restored.delete(id); }
    else { manual.delete(id); covered.has(id) ? restored.add(id) : restored.delete(id); }
  }
  state.settings.manualExcluded=[...manual];
  state.settings.includedOverrides=[...restored];
  return syncExcludedSettings();
}

/* ============ СТАН ============ */
const DAY_NAMES = ['Понеділок','Вівторок','Середа','Четвер','П’ятниця','Субота','Неділя'];
const DAY_SHORT = ['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
const WEEK_MODES = {
  rot3 : {n:'Збалансоване меню · 3 дні', h:'Рекомендовано: три меню чергуються, тому раціон не набридає, а покупки й приготування залишаються простими.'},
  rot2 : {n:'Просте меню · 2 дні',       h:'Два меню чергуються весь тиждень. Мінімум різних продуктів, найпростіші закупівля та приготування.'},
  vary : {n:'Різноманітне меню · 7 днів',h:'Сім різних днів і ширше чергування продуктів. Потребує більше закупівель і приготування.'},
  batch: {n:'Готую на 2 порції',         h:'Вечеря повторюється як обід наступного дня — готуєте раз, їсте двічі.'}
};
const DEFAULT_STATE = () => ({
  profile:{ name:'', sex:'f', age:30, ageRestricted:false, height:168, weight:70, waist:null, muscular:false,
            lifestyle:0.08, training:0.10, goal:'loss', diet:'omnivore',
            health:{pregnancy:false,kidney:false,eatingDisorder:false,bariatric:false,diabetes:false,glp1:false} },
  settings:{ lossRate:0.35, gainRate:0.2, proteinPerKg:1.8, fatPct:27,
             meals:4, sweetPct:10, excluded:[], activePresets:[], manualExcluded:[], includedOverrides:[],
             strict:false,powder:false,ingredients:true,budget:false,quick:false,cold:false,offset:0,correction:null,favorites:[],weekMode:'rot3', foodVolume:'normal', sodiumContext:'standard', customTdee:null, times:[] },
  ui:{ mode:'pro', locked:false },
  note:'',          /* нотатка спеціаліста для клієнта */
  done:{},          /* відмічені прийоми: "день:прийом" -> true */
  issued:null,planId:newId(),week:monday(),eaten:{},percent:{},extras:[],pantry:[],activeDay:0,
  days:[],          /* days[7] = [ meal -> [ {prodId, customG|null} ] ] */
  weights:[],       /* [{d:'2026-08-19', w:70.5, waist:82|null}] */
  checkins:[]       /* [{d:'2026-08-25', adherence:90, hunger:3, energy:3, performance:3}] */
});
let state;

const TRAINING_PROMO_COPY = {
  loss:{
    title:'Збережіть м’язи під час дефіциту калорій',
    text:'Раціон створює дефіцит, а правильно підібрані силові допомагають зберігати м’язову масу. Після звернення Ігор підбере програму під ваш вік, досвід, обладнання та обмеження.'
  },
  maintain:{
    title:'Доповніть збалансований раціон системними тренуваннями',
    text:'Поєднайте розрахований раціон із персональною програмою. Після звернення Ігор врахує ваш вік, досвід, доступне обладнання та бажану частоту тренувань.'
  },
  gain:{
    title:'Перетворіть профіцит калорій на м’язовий прогрес',
    text:'Профіцит працює найкраще разом із послідовним силовим стимулом. Після звернення Ігор сформує програму з прогресією навантаження під ваш рівень і можливості.'
  }
};

/* ---- автозбереження у браузері ---- */
const STORAGE_KEY = 'nutri_konstruktor_v1';
const STORAGE_PREF_KEY = 'nutri_konstruktor_persist_v2';
let saveTimer = null;
let importedFromLink = false;
let localPersistenceEnabled = false;
let wizard=null;
function showStorageStatus(message, error=false){
  const box = byId('storageStatus');
  if(!box) return;
  box.textContent = message;
  box.className = 'notice'+(error?' critical':'');
  box.style.display = message ? '' : 'none';
}
function localSnapshot(){
  return {
    v:2, issued:state.issued,planId:state.planId,week:state.week,eaten:state.eaten,percent:state.percent,extras:state.extras,pantry:state.pantry,profile:state.profile, settings:state.settings, days:state.days,
    weights:state.weights, checkins:state.checkins, ui:state.ui, note:state.note,
    done:state.done, activeDay:state.activeDay,
    customProducts:PRODUCTS.filter(p=>p.custom),
    ...(state.dishDraft ? {dishDraft:state.dishDraft} : {})
  };
}
function persistLocalSnapshot(announce=false){
  try{
    if(!announce){
      const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
      if(localStorage.getItem(STORAGE_PREF_KEY)!=='1'||!disk||disk.planId && disk.planId!==state.planId){
        localPersistenceEnabled=false;
        storageLabel();
        showStorageStatus(say('Локальну копію змінили в іншій вкладці. Автозбереження зупинене.','Another tab changed the local copy. Autosave paused.'),true);
        return false;
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(localSnapshot()));
    if(announce) showStorageStatus('Локальну копію оновлено на цьому пристрої.');
    return true;
  }catch(e){
    localPersistenceEnabled=false;
    storageLabel();
    showStorageStatus('Не вдалося зберегти локальну копію. Експортуйте програму у JSON-файл.', true);
    return false;
  }
}
function saveLocal(){
  clearTimeout(saveTimer);
  if(wizard || preview || importedFromLink || !localPersistenceEnabled) return;
  saveTimer = setTimeout(()=>persistLocalSnapshot(false), 250);
}
function saveLocalNow(){
  clearTimeout(saveTimer);
  try{ localStorage.setItem(STORAGE_PREF_KEY,'1'); }
  catch(e){
    showStorageStatus('Браузер не дозволив увімкнути локальне збереження.',true);
    return false;
  }
  importedFromLink = false;
  localPersistenceEnabled = true;
  if(persistLocalSnapshot(true)) return true;
  localPersistenceEnabled = false;
  try{ localStorage.removeItem(STORAGE_PREF_KEY); }catch(e){}
  return false;
}
function forgetLocal(){
  clearTimeout(saveTimer);
  try{
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_PREF_KEY);
    importedFromLink = true;
    localPersistenceEnabled = false;
    storageLabel();showStorageStatus('Локальну копію видалено. Поточні дані залишаться лише до закриття сторінки.');
    return true;
  }catch(e){
    showStorageStatus('Браузер не дозволив видалити локальну копію.', true);
    return false;
  }
}
function loadLocal(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return false;
    const optedIn = localStorage.getItem(STORAGE_PREF_KEY)==='1';
    applyPortableState(JSON.parse(raw));
    localPersistenceEnabled = optedIn;
    importedFromLink = !optedIn;
    if(!optedIn)
      showStorageStatus('Знайдено локальну копію зі старої версії. Вона відкрита без подальшого автозбереження; підтвердьте збереження кнопкою нижче.');
    return true;
  }catch(e){
    showStorageStatus('Збережена локальна копія пошкоджена й не була завантажена.', true);
    return false;
  }
}

const byId = id => document.getElementById(id);
const PRODUCT_BY_ID = new Map(PRODUCTS.map(p=>[p.i,p]));
const CUSTOM_CATS = new Set(Object.keys(CATS).filter(c=>c!=='snackProtein' && c!=='dish'));
function prodById(id){ return PRODUCT_BY_ID.get(String(id)); }
function escHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function plainText(s, limit=120){
  return String(s ?? '').replace(/<[^>]*>/g,' ').replace(/[<>]/g,'')
    .replace(/\s+/g,' ').trim().slice(0,limit);
}
function sanitizeTime(value){
  const text = plainText(value,24);
  const clock = text.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if(clock) return String(+clock[1]).padStart(2,'0')+':'+clock[2];
  if(/^\d{1,2}:\d{2}$/.test(text)) return '';
  return /^[\p{L}\p{N} .,:–—-]{1,24}$/u.test(text) ? text : '';
}
function sanitizeTimes(values){
  return Array.isArray(values) ? values.slice(0,6).map(v=>sanitizeTime(v)||null) : [];
}
function sanitizeCustomProduct(cp){
  if(!cp || typeof cp!=='object') return null;
  const id = /^u[A-Za-z0-9_-]{1,42}$/.test(String(cp.i||'')) ? String(cp.i) : 'u'+Date.now()+Math.floor(Math.random()*10000);
  const cat = CUSTOM_CATS.has(cp.c) ? cp.c : 'carb';
  const n = plainText(cp.n, 60);
  const k = Math.round(clampNum(plainText(cp.k, 20), 1, 950, 0)*10)/10;
  if(!n || !k) return null;
  const out = {
    i:id, c:cat, n, k,
    p:Math.round(clampNum(plainText(cp.p, 20), 0, 100, 0)*10)/10,
    f:Math.round(clampNum(plainText(cp.f, 20), 0, 100, 0)*10)/10,
    cb:Math.round(clampNum(plainText(cp.cb ?? cp.carb ?? 0, 20), 0, 100, 0)*10)/10,
    custom:1
  };
  if(cp.fb!=null && cp.fb!=='') out.fb = Math.round(clampNum(plainText(cp.fb, 20), 0, 100, 0)*10)/10;
  if(['omnivore','vegetarian','vegan'].includes(cp.diet)) out.diet = cp.diet;
  if(cp.dry) out.dry = 1;
  if(cp.raw) out.raw = 1;
  if(cp.ml) out.ml = 1;
  return out;
}
function addCustomProduct(cp){
  const clean = sanitizeCustomProduct(cp);
  if(!clean || prodById(clean.i)) return false;
  PRODUCTS.push(clean);
  PRODUCT_BY_ID.set(clean.i, clean);
  QUALITY_CACHE.delete(clean.i);
  return clean;
}
function removeCustomProducts(){
  for(let i=PRODUCTS.length-1;i>=0;i--) if(PRODUCTS[i].custom){
    PRODUCT_BY_ID.delete(PRODUCTS[i].i);
    QUALITY_CACHE.delete(PRODUCTS[i].i);
    PRODUCTS.splice(i,1);
  }
}
const clampNum = (v, lo, hi, fb) => {
  const n = +String(v ?? '').replace(',', '.');
  return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
};
function importProfile(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) return;
  for(const key of ['name','sex','age','height','weight','waist','muscular','lifestyle','training','goal','diet','blank'])
    if(Object.prototype.hasOwnProperty.call(raw,key)) state.profile[key]=raw[key];
  if(raw.health && typeof raw.health==='object' && !Array.isArray(raw.health))
    for(const key of Object.keys(state.profile.health))
      state.profile.health[key] = raw.health[key]===true;
}
function importSettings(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) return;
  if(raw.lossRate==null && raw.deficit!=null) state.settings.lossRate=null;
  if(raw.gainRate==null && raw.surplus!=null) state.settings.gainRate=null;
  if(!['activePresets','manualExcluded','includedOverrides'].every(key=>Array.isArray(raw[key]))) state.settings.activePresets=null;
  for(const key of ['lossRate','gainRate','deficit','surplus','proteinPerKg','fatPct','meals','sweetPct',
    'strict','powder','budget','quick','cold','ingredients','offset','correction','favorites','excluded','activePresets','manualExcluded','includedOverrides','weekMode','foodVolume','sodiumContext','customTdee','times'])
    if(Object.prototype.hasOwnProperty.call(raw,key)) state.settings[key]=raw[key];
}
function sanitizeDone(raw){
  const out={};
  if(raw && typeof raw==='object' && !Array.isArray(raw))
    for(const [key,value] of Object.entries(raw))
      if(/^\d:[0-5]$/.test(key) && value) out[key]=1;
  return out;
}
function sanitizeDays(raw){
  if(raw==null || (Array.isArray(raw) && raw.length===0)) return [];
  const plan=getPlan();
  if(!Array.isArray(raw) || raw.length!==7) throw new Error('Очікується меню на сім днів.');
  return raw.map(day=>{
    if(!Array.isArray(day) || day.length!==plan.length) throw new Error('Кількість прийомів не відповідає налаштуванням.');
    return day.map((meal,mi)=>{
      const {id}=plan[mi];
      if(!Array.isArray(meal) || meal.length!==MEAL_COMPS[id].length ||
        meal.some(c=>!isRecord(c) || c.mealId!==id || typeof c.prodId!=='string' || !/^[A-Za-z0-9_-]{1,48}$/.test(c.prodId)))
        throw new Error('Є пошкоджений прийом їжі.');
      return meal.map(c=>({
        mealId:id, prodId:c.prodId, locked:c.locked===true,
        customG:c.customG==null?null:Math.round(clampNum(c.customG,0,900,0)),
        ...(Number.isFinite(c.heldG) && c.heldG>=0 && c.heldG<=900 && typeof c.heldKey==='string' && c.heldKey.length<200
          ? {heldG:c.heldG, heldKey:c.heldKey} : {})
      }));
    });
  });
}
function isRecord(value){
  return value!==null && typeof value==='object' && !Array.isArray(value);
}
/* ============ СПІЛЬНІ ВПОДОБАННЯ ============ */
/* «Подобається» і «Не пропонувати» — один список для режимів «Для себе» і «Для клієнта».
   Зберігаються в state.settings.favorites і state.dishDraft.favorites/avoid; тут вони тримаються однаковими. */
const TASTE_LIMIT=100;
function setFavorites(ids){
  const list=[...new Set(ids)].slice(0,TASTE_LIMIT);
  state.settings.favorites=list;
  if(state.dishDraft)state.dishDraft.favorites=[...list];
}
function mergeTastes(){
  const d=state.dishDraft, avoid=new Set(d?.avoid||[]);
  setFavorites([...(d?.favorites||[]),...(state.settings.favorites||[])].filter(id=>!avoid.has(id)));
}
function applyPortableState(data,{compact=false,fromLink=false}={}){
  const profile=compact ? data?.p : data?.profile;
  const settings=compact ? data?.s : data?.settings;
  const version=data?.v;
  if(!isRecord(profile) || !Object.keys(profile).some(key=>['name','sex','age','height','weight','goal'].includes(key)) || !isRecord(settings) ||
    (compact ? (![4,5,6,7].includes(version) || !['c','p'].includes(data.m)) : (version!=null && ![1,2].includes(version))))
    throw new Error('Непідтримуваний формат програми харчування.');
  const clientLink=compact && data.m==='c';
  const legacyClientLink=clientLink && version===4;
  const dishLink=clientLink&&version===7;
  if(compact&&version===7&&(!dishLink||!isRecord(data.dp)||!Array.isArray(data.dp.days)||data.dp.days.length!==7))throw new Error('Непідтримуване меню зі страв.');
  if(clientLink && !legacyClientLink && (!Array.isArray(settings.excluded) || settings.excluded.length>500 ||
    settings.excluded.some(id=>typeof id!=='string' || !/^[A-Za-z0-9_-]{1,48}$/.test(id))))
    throw new Error('У клієнтському посиланні відсутній список виключень.');

  if(compact && version===6 && !clientLink)throw new Error('Невідомий тип програми.');
  const previous=state;
  state=DEFAULT_STATE();
  let customProducts;
  let restored;
  try{
    importProfile(profile);
    importSettings(settings);
    if(clientLink && !legacyClientLink){
      state.settings.activePresets=[];
      state.settings.manualExcluded=settings.excluded;
      state.settings.includedOverrides=[];
    }
    state.note=plainText(compact ? data.n : data.note,500);
    if(!compact){
      state.weights=Array.isArray(data.weights) ? data.weights.slice(0,2000) : [];
      state.checkins=Array.isArray(data.checkins) ? data.checkins.slice(0,500) : [];
      state.done=sanitizeDone(data.done);
      state.activeDay=Math.round(clampNum(data.activeDay,0,6,0));
      if(isRecord(data.ui)){
        state.ui.locked=data.ui.locked===true && data.ui.mode==='client';
        state.ui.mode=data.ui.mode==='client'?'client':'pro';
        state.ui.swapsDisabled=data.ui.swapsDisabled===true;
        state.ui.personal=data.ui.personal===true&&!state.ui.locked;
      }
    }else if(clientLink){
      state.ui={mode:'client',locked:true,swapsDisabled:legacyClientLink};
    }
    if((clientLink&&version>=6) || (!compact&&state.ui.locked&&data.issued)){
      const x=data.issued;
      if(!x || !['kcal','prot','fat','carb','fib','realRate','dir'].every(k=>Number.isFinite(x[k])) ||
        x.kcal<1200 || x.kcal>8500 || x.prot<=0 || x.fat<=0 || x.carb<0 || x.fib<0 ||
        Math.abs(x.kcal-4*x.prot-9*x.fat-4*x.carb)>4 || ![-1,0,1].includes(x.dir) || x.realRate<0 || x.realRate>3)
        throw new Error('Перевірте норми програми.');
      state.issued={kcal:x.kcal,prot:x.prot,fat:x.fat,carb:x.carb,fib:x.fib,realRate:x.realRate,dir:x.dir};
    }
    sanitizeProfile();
    migrateSettings();
    const rawDays=compact ? data.d : data.days;
    state.days=sanitizeDays(rawDays);
    if(!compact && typeof dishPlanner!=='undefined')state.dishDraft=dishPlanner.sanitize(data.dishDraft??{mode:'pro'});
    if(compact && !clientLink && typeof dishPlanner!=='undefined')state.dishDraft=dishPlanner.sanitize({mode:'pro'});
    if(dishLink)state.dishDraft=dishPlanner.sanitize({mode:'dishes',issued:true,days:data.dp.days,recipes:data.dp.recipes});
    mergeTastes();
    if(!compact)restoreDiary(data);
    else if(clientLink){state.activeDay=weekday(); if(/^[a-zA-Z0-9_-]{1,80}$/.test(data.id||'')) state.planId=data.id;}
    if(clientLink && version===6 && state.days.flat(2).some(c=>!(c.customG>0)))
      throw new Error('Відсутня порція.');
    if(clientLink && ((!dishLink&&!state.days.length) || medicalSafety().blocked))
      throw new Error('Структура меню не відповідає налаштуванням програми.');

    const rawProducts=compact ? data.c : data.customProducts;
    const products=new Map(PRODUCTS.filter(p=>!p.custom).map(p=>[p.i,p]));
    customProducts=[];
    if(Array.isArray(rawProducts)) for(const entry of rawProducts.slice(0,250)){
      const product=sanitizeCustomProduct(entry);
      if(!product || products.has(product.i)) continue;
      customProducts.push(product);
      products.set(product.i,product);
    }
    if(clientLink&&!dishLink) for(const day of state.days) for(const [mi,meal] of day.entries()){
      const templates=MEAL_COMPS[getPlan()[mi].id];
      for(const [ci,component] of meal.entries()){
        const product=products.get(component.prodId);
        if(product && productFitsSlot(product,templates[ci].cat)) continue;
        throw new Error('Оновіть клієнтське посилання: меню містить недоступний продукт.');
      }
    }
    if(!compact && data.week===state.week && Array.isArray(data.extras)){
      state.extras=data.extras.slice(0,500).filter(x=>isRecord(x)&&Number.isInteger(x.di)&&x.di>=0&&x.di<7&&
        products.has(x.id)&&Number.isInteger(x.g)&&x.g>=1&&x.g<=3000).map(({di,id,g})=>({di,id,g}));
    }
    restored=state;
  }finally{
    state=previous;
    clearExclusionCache();
  }
  removeCustomProducts();
  for(const product of customProducts){
    PRODUCTS.push(product);
    PRODUCT_BY_ID.set(product.i,product);
  }
  Object.assign(state,restored);
  fixExcludedInDays();
  importedFromLink=fromLink;
  return true;
}
const BASIC_FIELDS=['age','height','weight'];
function sanitizeProfile(){
  const pr = state.profile;
  pr.name = plainText(pr.name,60);
  pr.sex = pr.sex==='m' ? 'm' : 'f';
  pr.age=typeof pr.age==='number' || (typeof pr.age==='string' && pr.age.trim()) ? Number(pr.age) : null;
  if(!Number.isInteger(pr.age) || pr.age<0) pr.age=null;
  pr.ageRestricted=pr.age!==null && pr.age<18;
  pr.height = Math.round(clampNum(pr.height, 120, 220, 168));
  pr.weight = Math.round(clampNum(pr.weight, 35, 250, 70)*10)/10;
  pr.waist = pr.waist == null || pr.waist==='' ? null : Math.round(clampNum(pr.waist, 50, 200, 0)*10)/10;
  if(pr.waist===0) pr.waist = null;
  pr.muscular = pr.muscular===true;
  pr.lifestyle = clampNum(pr.lifestyle,0,0.33,0.08);
  pr.training = clampNum(pr.training,0,0.22,0.10);
  if(!['loss','maintain','gain'].includes(pr.goal)) pr.goal='loss';
  if(!['omnivore','vegetarian','vegan'].includes(pr.diet)) pr.diet = 'omnivore';
  const health = pr.health && typeof pr.health==='object' && !Array.isArray(pr.health) ? pr.health : {};
  pr.health = Object.fromEntries(['pregnancy','kidney','eatingDisorder','bariatric','diabetes','glp1'].map(key=>[key,health[key]===true]));
  /* Поля нової анкети, які людина ще не заповнила: показуємо їх порожніми, і меню не складається. */
  pr.blank = Array.isArray(pr.blank) ? [...new Set(pr.blank.filter(k=>BASIC_FIELDS.includes(k)))] : [];
  if(!pr.blank.length) delete pr.blank;
  return pr;
}
function dietAllows(p){
  const diet = state.profile.diet || 'omnivore';
  if(diet==='omnivore') return true;
  if(p.custom) return p.diet===diet || (diet==='vegetarian' && p.diet==='vegan');
  if(diet==='vegetarian') return !PRESETS.vegetarian.includes(p.i);
  if((p.c==='dairy' && !p.vegan) || p.excludes?.some(tag=>['lactose','vegetarian','nonVegan'].includes(tag))) return false;
  if(p.dish || p.c==='protein' || p.c==='sweet') return !!p.vegan;
  return true;
}
const activeExcludedSet = () => excludedSet();
function categoryMatches(p, cat){
  if(cat==='snackProtein')
    return !!(p.roles && p.roles.includes(cat)) || (p.c==='dairy' && p.p>=7) || (p.c==='protein' && !!p.brk);
  if(cat==='protein') return p.c==='protein' || !!(p.roles && p.roles.includes(cat));
  return p.c===cat || !!(p.roles && p.roles.includes(cat));
}
/* Автогенератор зберігає окремий практичний пул для перекусів, тоді як
   ручний вибір дає однаковий повний список у кожному білковому слоті.
   Людина може свідомо повторювати продукт або поставити його в будь-який
   прийом їжі; дієта та явні виключення однаково залишаються чинними. */
function manualCategoryMatches(p, cat){
  if(cat==='protein' || cat==='snackProtein')
    return categoryMatches(p,'protein') || categoryMatches(p,'snackProtein') || (p.c==='dairy' && !p.add);
  return categoryMatches(p,cat);
}
const POOL_FALLBACK = {sweet:['fruit'], snackProtein:['protein']};
function productFitsSlot(product,cat){
  return foodAllowed(product,activeExcludedSet()) && dietAllows(product) &&
    (manualCategoryMatches(product,cat) || (POOL_FALLBACK[cat]||[]).some(fallback=>categoryMatches(product,fallback)));
}
const pool = (cat, brkOnly) => {
  const ex = activeExcludedSet();
  const base = c => PRODUCTS.filter(p=>categoryMatches(p,c) && !p.season && !p.dish && !p.manualOnly
    && (!p.veganOnly || state.profile.diet==='vegan') && (p.i!=='vp12'||state.settings.powder) && foodAllowed(p,ex) && dietAllows(p));
  let arr = base(cat);
  if(!arr.length) for(const fc of (POOL_FALLBACK[cat]||[])){ arr = base(fc); if(arr.length) break; }
  if(brkOnly){ const b = arr.filter(p=>p.brk); if(b.length>=3) arr = b; }
  return arr;
};
const rnd = arr => arr[Math.floor(Math.random()*arr.length)];
/* автоменю: основні продукти випадають частіше, «іноді» — зрідка (один виклик Math.random) */
const STAPLE_WEIGHT = p => p.core ? 3 : p.rare ? 0.2 : 1;
function staplePick(arr){
  const total = arr.reduce((s,p)=>s+STAPLE_WEIGHT(p),0);
  let x = Math.random()*total;
  for(const p of arr){ x -= STAPLE_WEIGHT(p); if(x<0) return p; }
  return arr[arr.length-1];
}
/* список для випадаючого меню: без приправ, страви — окремою групою */
function selectList(cat, keepId){
  const direct=PRODUCTS.filter(p=>productFitsSlot(p,cat) && (!p.season || p.i===keepId)
    && (manualCategoryMatches(p,cat) || p.i===keepId));
  return direct.length ? direct : pool(cat);
}
const HEALTH_LABELS = {
  pregnancy:'вагітність або грудне вигодовування',
  kidney:'захворювання нирок',
  eatingDisorder:'Розлад харчової поведінки (РХП) зараз або в анамнезі',
  bariatric:'баріатрична операція',
  diabetes:'діабет або цукрознижувальна терапія',
  glp1:'препарати GLP-1'
};
function medicalSafety(){
  const h = state.profile.health || {};
  const active = Object.keys(HEALTH_LABELS).filter(k=>!!h[k]);
  const labels = active.map(k=>HEALTH_LABELS[k]);
  if(state.profile.age===null || state.profile.age>90) labels.unshift('потрібно вказати вік від 18 до 90 років');
  else if(state.profile.age<18) labels.unshift('вік до 18 років');
  if(state.profile.goal==='loss' && bmiOf(state.profile)<18.5) labels.unshift('ІМТ нижче 18,5 при цілі схуднення');
  return {blocked:labels.length>0, active, labels};
}
function menuPoolReport(){
  const seen = new Set(), empty = [], limited = [];
  for(const meal of getPlan()) for(const tpl of (MEAL_COMPS[meal.id]||[])){
    if(seen.has(tpl.cat)) continue;
    seen.add(tpl.cat);
    const n = pool(tpl.cat, meal.id==='b').length;
    const label = (CATS[tpl.cat]||{name:tpl.cat}).name;
    if(!n) empty.push(label);
    else if(n<3) limited.push({label,n});
  }
  return {empty, limited};
}
function generationBlockReason(){
  if(state.profile.blank?.length) return say('Укажіть вік, зріст і вагу в анкеті.','Enter age, height and weight in the profile.');
  const med = medicalSafety();
  if(med.blocked) return `Автоматичне складання призупинено: ${med.labels.join(', ')}. Потрібне індивідуальне погодження з лікарем або профільним дієтологом.`;
  if(planBlock())return planBlock();
  const pools = menuPoolReport();
  if(pools.empty.length) return `Неможливо скласти меню без порушення виключень. Немає дозволених продуктів у категоріях: ${pools.empty.join(', ')}.`;
  return '';
}
function fixExcludedInDays(){
  for(const [di,day] of state.days.entries()) for(const [mi,meal] of day.entries()) meal.forEach((c,ci)=>{
    const current = prodById(c.prodId);
    const tpl = MEAL_COMPS[c.mealId] && MEAL_COMPS[c.mealId][ci];
    if(tpl && (!current || !productFitsSlot(current,tpl.cat))){
      delete state.done[di+':'+mi];delete state.eaten[di+':'+mi];delete state.percent[di+':'+mi];
      const ps = pool(tpl.cat, c.mealId==='b').filter(p=>p.i!==c.prodId);
      if(ps.length){ delete c.heldG;delete c.heldKey;c.prodId = rnd(mealCandidates(ps,c.mealId,meal,ci)).i; c.customG = null; c.locked=false; }
    }
  });
}

/* ============ РОЗРАХУНКИ ============ */
/* Коефіцієнт активності = база 1.25 (сидячий базис з урахуванням термічного ефекту їжі)
   + нелінійно відкалібрований внесок побутового руху (0..0.50) + внесок тренувань (0..0.34).
   Діапазон: 1.25–2.10, щоб не завищувати сидячий профіль і водночас коректніше
   враховувати високий NEAT (12–16+ тис. кроків) та регулярні силові навантаження. */
function mapCurve(x, pts){
  if(x <= pts[0][0]) return pts[0][1];
  for(let i=1; i<pts.length; i++){
    const [x0,y0] = pts[i-1], [x1,y1] = pts[i];
    if(x <= x1) return y0 + (x - x0) / (x1 - x0) * (y1 - y0);
  }
  return pts[pts.length-1][1];
}
function activityFactor(pr){
  const lifeRaw = pr.lifestyle!=null ? +pr.lifestyle : 0.08;
  const trRaw   = pr.training!=null  ? +pr.training  : 0.10;
  const life = mapCurve(lifeRaw, [[0,0],[0.08,0.10],[0.17,0.22],[0.26,0.36],[0.33,0.50]]);
  const tr   = mapCurve(trRaw,   [[0,0],[0.05,0.07],[0.10,0.15],[0.16,0.24],[0.22,0.34]]);
  return Math.min(2.10, Math.round((1.25 + life + tr)*1000)/1000);
}
const KCAL_PER_KG = 7700;   /* енергоємність 1 кг жирової тканини */

function bmiOf(pr){ const h=(pr.height||168)/100; return pr.weight/(h*h); }
function bmiLabel(b, pr){
  if(pr && pr.muscular && b>=25) return 'може бути завищений через м’язи';
  return b<18.5?'нижче референсу' : b<25?'у референсі'
       : b<30?'вище референсу' : 'значно вище референсу';
}
/* Співвідношення талії до зросту: <0,5 — нижчий ризик, 0,5–0,59 —
   підвищений, >=0,6 — високий. Показник корисний і за високої м’язової маси. */
function waistRisk(pr){
  const w = +pr.waist||0; if(!w) return null;
  const ratio = w/Math.max(1,+pr.height||168);
  if(ratio >= 0.6) return {lvl:2, ratio, txt:'висока центральна концентрація жиру'};
  if(ratio >= 0.5) return {lvl:1, ratio, txt:'співвідношення вище рекомендованого'};
  return {lvl:0, ratio, txt:'співвідношення нижче 0,5'};
}
/* Розрахункова вага для норм білка та жирів.
   Для атлетичної статури беремо половину перевищення над вагою за ІМТ 25:
   це визнає більшу безжирову масу, але не множить білок на всю фактичну вагу. */
function calcWeight(pr){
  const h=(pr.height||168)/100, ref=25*h*h;
  const share = pr.muscular ? 0.50 : 0.25;
  return pr.weight>ref ? ref + share*(pr.weight-ref) : pr.weight;
}
/* Темп зміни ваги -> добовий дефіцит/профіцит у відсотках від витрат. */
function paceInfo(pr, s, tdee){
  if(pr.goal==='loss'){
    const requested = s.lossRate!=null ? +s.lossRate : 0.5;
    const rate = Math.min(requested, Math.max(0.2, pr.weight*0.01));
    const rawPct = rate*KCAL_PER_KG/7/Math.max(1,tdee)*100;
    return {dir:-1, requested, rate, rateCapped:rate<requested-0.001,
      pct:Math.min(25, rawPct), deficitCapped:rawPct>25};
  }
  if(pr.goal==='gain'){
    const r = s.gainRate!=null ? +s.gainRate : 0.25;
    return {dir:1, rate:r, pct:Math.min(22, r*KCAL_PER_KG/7/Math.max(1,tdee)*100)};
  }
  return {dir:0, rate:0, pct:0};
}
function calculationAge(age){ return age===null ? 30 : Math.max(18,Math.min(90,age)); }
function calcTargets(){
  const pr = sanitizeProfile(), s = state.settings;
  const bmrBase = 10*pr.weight + 6.25*pr.height - 5*calculationAge(pr.age) + (pr.sex==='m' ? 5 : -161);
  const bmr = pr.muscular ? bmrBase * 1.08 : bmrBase;
  const estTdee = bmr * activityFactor(pr);
  const tdeeCalibrated = s.customTdee != null && s.customTdee >= 1000 && s.customTdee <= 6500;
  const tdee = tdeeCalibrated ? s.customTdee : estTdee;
  const pace = paceInfo(pr, s, tdee);
  let kcal = tdee*(1 + pace.dir*pace.pct/100)+(s.offset||0);
  const minK = pr.sex==='m' ? 1500 : 1200;
  const clamped = pr.goal==='loss' && kcal < minK;
  if(clamped) kcal = minK;

  const cw = calcWeight(pr);                 /* розрахункова вага */
  const adjusted = cw < pr.weight - 0.5;
  let prot = Math.round(s.proteinPerKg * cw);
  const protMax = Math.max(1, Math.floor(kcal*0.35/4));
  const proteinCapped = prot > protMax;
  if(proteinCapped) prot = protMax;

  /* Нижня межа жирів: менше — і страждають статеві гормони та засвоєння
     жиророзчинних вітамінів. 0,6 г/кг розрахункової ваги, але не менше 40 г. */
  const fatMin = Math.max(40, Math.round(0.6*cw));
  let fat = Math.round(kcal*s.fatPct/100/9);
  const fatLifted = fat < fatMin;
  if(fatLifted) fat = fatMin;

  let carb = Math.round((kcal - prot*4 - fat*9)/4);
  /* Якщо вуглеводів майже не лишилось — зрізаємо надлишок білка (до 1,2 г/кг),
     а не жири: жири вже на нижній безпечній межі. */
  const carbMin = Math.max(50, Math.round(kcal*0.10/4));
  let protTrimmed = false;
  if(carb < carbMin){
    const cut = Math.min(carbMin-carb, Math.max(0, prot - Math.round(1.2*cw)));
    if(cut>0){ prot -= cut; protTrimmed = true; carb = Math.round((kcal - prot*4 - fat*9)/4); }
  }
  if(carb<0) carb = 0;

  /* Клітковина: 14 г на 1000 ккал (ADA), робочий коридор 25–38 г. */
  const fib = Math.min(38, Math.max(25, Math.round(kcal/1000*14)));
  const conflict = (pace.dir!==0 && (Math.round(kcal)-Math.round(tdee))*pace.dir<=0)
    || kcal<minK || kcal<tdee*0.75-0.01 || kcal>tdee*1.22+0.01 || Math.abs(prot*4+fat*9+carb*4-kcal)>4;
  const realRate = !conflict && pace.dir ? Math.abs(tdee-kcal)*7/KCAL_PER_KG : 0;

  const result={ bmr:Math.round(bmr), bmrBase:Math.round(bmrBase), tdee:Math.round(tdee), estTdee:Math.round(estTdee), tdeeCalibrated, kcal:Math.round(kcal),
           prot, fat, carb, fib, clamped, belowBmr:kcal<bmr, fatLifted, fatMin, protTrimmed, proteinCapped, protMax,
           calcW:cw, adjusted, bmi:bmiOf(pr), pace, realRate, conflict, minK };
  if(state.ui.locked&&state.issued){
    Object.assign(result,state.issued,{conflict:false,belowBmr:false,clamped:false});
    result.pace={dir:state.issued.dir,rate:state.issued.realRate};
  }
  return result;
}
/* міграція налаштувань зі старих збережень (v9: deficit/surplus у відсотках) */
function migrateSettings(){
  const pr=state.profile, s=state.settings;
  const bmrBase = 10*pr.weight + 6.25*pr.height - 5*calculationAge(pr.age) + (pr.sex==='m'?5:-161);
  const bmr = pr.muscular ? bmrBase * 1.08 : bmrBase;
  const tdee = bmr*activityFactor(pr);
  if(s.lossRate==null)
    s.lossRate = Math.round((s.deficit!=null?s.deficit:17)/100*tdee*7/KCAL_PER_KG*10)/10;
  if(s.gainRate==null)
    s.gainRate = Math.round((s.surplus!=null?s.surplus:12)/100*tdee*7/KCAL_PER_KG*20)/20;
  s.lossRate = Math.min(1, Math.max(0.2, +s.lossRate||0.35));
  s.gainRate = Math.min(0.4, Math.max(0.1, +s.gainRate||0.2));
  s.meals = [3,4,5].includes(+s.meals) ? +s.meals : 4;
  s.sweetPct = Math.round(clampNum(s.sweetPct,0,20,10)/5)*5;
  s.proteinPerKg = Math.round(clampNum(s.proteinPerKg,1.2,2.4,1.8)*10)/10;
  s.fatPct = Math.round(clampNum(s.fatPct,20,35,27));
  for(const k of ['strict','powder','budget','quick','cold'])s[k]=s[k]===true;
  s.ingredients=s.ingredients!==false;
  s.favorites=Array.isArray(s.favorites)?s.favorites.filter(x=>typeof x==='string'&&/^[a-z0-9_-]{1,48}$/i.test(x)).slice(0,100):[];
  s.offset=Math.round(clampNum(s.offset, -600,600,0));
  const log=s.correction;
  s.correction=log && Number.isFinite(isoDay(log.date)) && Number.isFinite(isoDay(log.last)) &&
    [log.previous,log.from,log.to].every(Number.isFinite) ? {date:String(log.date),last:String(log.last),previous:clampNum(log.previous,-600,600,0),from:log.from,to:log.to}:null;
  if(!Object.prototype.hasOwnProperty.call(WEEK_MODES,s.weekMode)) s.weekMode = 'rot3';
  if(!['normal','compact'].includes(s.foodVolume)) s.foodVolume = 'normal';
  if(!['standard','highSweat'].includes(s.sodiumContext)) s.sodiumContext = 'standard';
  const rawCt = Number(String(s.customTdee ?? '').replace(',','.').trim());
  s.customTdee = (s.customTdee==null || s.customTdee==='' || !Number.isFinite(rawCt) || rawCt<1000)
    ? null
    : Math.round(Math.min(6500, rawCt)/10)*10;
  s.times = sanitizeTimes(s.times);
  const safeIds = values => Array.isArray(values)
    ? [...new Set(values.filter(v=>typeof v==='string' && /^[A-Za-z0-9_-]{1,48}$/.test(v)))].slice(0,500) : [];
  s.excluded = safeIds(s.excluded);
  if(hasExclusionState()){
    s.manualExcluded = safeIds(s.manualExcluded);
    s.includedOverrides = safeIds(s.includedOverrides);
    s.activePresets = [...new Set(s.activePresets.filter(key=>Object.prototype.hasOwnProperty.call(PRESETS,key)))];
  }
  migrateExclusionState();
  if(pr.muscular==null) pr.muscular = false;
  if(!['omnivore','vegetarian','vegan'].includes(pr.diet)) pr.diet = 'omnivore';
  if(!state.ui) state.ui = {mode:'pro', locked:false};
  state.ui.mode = state.ui.mode==='client'?'client':'pro';
  state.ui.locked = state.ui.locked===true;
  state.note = plainText(state.note,500);
  state.done = sanitizeDone(state.done);
  state.weights = normalizeWeightEntries(state.weights).map(e=>({d:e.d,w:e.w,waist:e.waist}));
  state.checkins = normalizeCheckins(state.checkins).map(e=>({d:e.d,adherence:e.adherence,
    hunger:e.hunger,energy:e.energy,performance:e.performance}));
}

/* Побутові міри. iw=1 означає неподільну одиницю: яйце, скибка, невеликий
   виріб. Решту мір округлюємо до половини — це зручно для ложок і великих
   десертів, які реально можна поділити. */
function niceUnitCount(n){
  const halves = Math.round(n*2), whole = Math.floor(halves/2);
  if(halves%2) return whole ? `${whole}½` : '½';
  return String(whole);
}
function unitApprox(p, g, whole){
  if(!p.u) return '';
  const integer = whole || p.iw;
  const n = integer ? Math.round(g/p.u) : Math.round(g/p.u*2)/2;
  if(n < (integer?1:0.5)) return '';
  /* Для вручну введеної ваги не показуємо оманливе "≈ 1 шт.", якщо вона
     далеко від ваги цілої одиниці. Автопорції нижче завжди узгоджені. */
  if(p.iw && !whole && Math.abs(g-n*p.u) > p.u*0.22) return '';
  return `≈ ${niceUnitCount(n)} ${p.un}`;
}
function portionUnit(p){
  return p.ml ? 'мл' : p.dry ? 'г сух.' : p.raw ? 'г сир.' : 'г';
}
function snapUnitGrams(p, g, lo, hi){
  if(!p.u) return g;
  const step = p.iw ? 1 : 0.5;
  let best = null, dist = Infinity;
  for(let n=step; n<=hi/p.u+step/2; n+=step){
    const grams = Math.round(n*p.u);
    if(grams<lo || grams>hi) continue;
    const d = Math.abs(grams-g);
    if(d<dist){ best=grams; dist=d; }
  }
  return best==null ? Math.min(hi,Math.max(lo,Math.round(g))) : best;
}
function inputGramStep(p){
  return p.u ? Math.max(1,Math.round(p.u*(p.iw?1:0.5))) : 5;
}
/* вага для списку покупок: кілограми + побутова міра, де вона є */
function shopAmount(p, g){
  const base = p.ml
    ? (g>=1000 ? (g/1000).toFixed(1).replace('.',',')+' л' : Math.round(g)+' мл')
    : (g>=1000 ? (g/1000).toFixed(1).replace('.',',')+' кг' : Math.round(g)+' г');
  const u = unitApprox(p, g, true);
  return u ? `${base} <span class="un">(${u.replace('≈ ','')})</span>` : base;
}
/* орієнтовний час прийомів */
function defaultTimes(){
  const t = {3:['8:00','13:00','18:30'],
             4:['8:00','11:00','14:00','18:30'],
             5:['8:00','11:00','14:00','16:30','19:00']}[state.settings.meals] || [];
  return (state.settings.sweetPct||0) > 0 ? t.concat(['будь-коли']) : t;
}
function mealTimes(){
  const def = defaultTimes(), own = state.settings.times || [];
  return def.map((x,i)=> own[i] || x);
}

/* Рідина. 30–35 мл/кг — це ЗАГАЛЬНА добова потреба, куди входить і вода з їжі
   (приблизно чверть), і всі напої. «Випити» треба менше — і чай, кава, компот,
   юшка теж рахуються. */
function waterCalc(w){
  const totalLo = w*30/1000, totalHi = w*35/1000;
  const food = (totalLo+totalHi)/2 * 0.22;     /* ~22% надходить із їжею */
  return {totalLo, totalHi, food, drinkLo: totalLo-food, drinkHi: totalHi-food};
}
const L = x => x.toFixed(1).replace('.', window.nutriLanguage==='en'?'.':',');
function waterHtml(w){
  const q = waterCalc(w);
  return `💧 <b>Випивати ${L(q.drinkLo)}–${L(q.drinkHi)} л рідини на день</b> — сюди входять вода, чай, ` +
    `кава, компот, юшка.<br><span style="color:var(--muted)">Загальна потреба ${L(q.totalLo)}–${L(q.totalHi)} л ` +
    `(30–35 мл/кг), ще ≈${L(q.food)} л організм отримує з їжі. У спеку та після тренувань — більше.</span>`;
}

/* ============ РОЗПОДІЛ ГРАМІВ ПІД КАЛОРІЇ ТА БЖВ ============
   Грами підбираються так, щоб день збігався з ціллю одночасно за калоріями,
   білками, жирами й вуглеводами (а не лише за калорійністю).
   Метод: координатний спуск — для кожного компонента точно рахуємо оптимальні
   грами при фіксованих інших, і так кілька проходів. Ручні грами не чіпаємо. */
const OPT_W = {k:32, p:2.6, f:2.6, c:2.0, fb:0.3};  /* ваги цілей дня */
const OPT_WM = 0.9;    /* тримати калорійність кожного прийому близько до частки */
const OPT_LAM = 0.10;  /* тяжіння до стартових грамів — зберігає структуру прийому */

function optimizeDay(meals, t){
  const protShare = t.prot*4/Math.max(1,t.kcal);
  const W0 = (state.profile.diet==='vegan' || protShare < 0.18 || protShare > 0.23) ? {...OPT_W,p:3.6} : OPT_W;
  const W = state.settings.foodVolume==='compact' ? {...W0,fb:0.12} : W0;
  const T = {k:Math.max(1,t.kcal), p:Math.max(1,t.prot), f:Math.max(1,t.fat),
             c:Math.max(1,t.carb), fb:Math.max(1,t.fib)};
  const all = meals.flatMap(m=>m.items);
  const free = all.filter(it=>!it.fixed && !it.unitLocked);
  if(!free.length) return;

  /* поточні суми дня */
  let K=0,P=0,F=0,C=0,FB=0;
  for(const it of all){ const q=it.g/100;
    K+=it.p.k*q; P+=it.p.p*q; F+=it.p.f*q; C+=it.p.cb*q; FB+=(it.p.fb||0)*q; }
  /* поточні суми прийомів */
  const MK = meals.map(m=>m.items.reduce((a,it)=>a+it.g*it.p.k/100,0));

  for(let sweep=0; sweep<24; sweep++){
    let moved = 0;
    for(let mi=0; mi<meals.length; mi++){
      const m = meals[mi], mt = Math.max(1, m.mealKcal);
      for(const it of m.items){
        if(it.fixed || it.unitLocked) continue;
        const a = {k:it.p.k/100, p:it.p.p/100, f:it.p.f/100, c:it.p.cb/100, fb:(it.p.fb||0)/100};
        /* суми без цього компонента */
        const eK=K-it.g*a.k, eP=P-it.g*a.p, eF=F-it.g*a.f, eC=C-it.g*a.c, eFB=FB-it.g*a.fb;
        const eM=MK[mi]-it.g*a.k;
        let num = W.k*a.k*(T.k-eK)/(T.k*T.k)
                + W.p*a.p*(T.p-eP)/(T.p*T.p)
                + W.f*a.f*(T.f-eF)/(T.f*T.f)
                + W.c*a.c*(T.c-eC)/(T.c*T.c)
                + W.fb*a.fb*(T.fb-eFB)/(T.fb*T.fb)
                + OPT_WM*a.k*(mt-eM)/(mt*mt)
                + OPT_LAM/it.g0;
        let den = W.k*a.k*a.k/(T.k*T.k)
                + W.p*a.p*a.p/(T.p*T.p)
                + W.f*a.f*a.f/(T.f*T.f)
                + W.c*a.c*a.c/(T.c*T.c)
                + W.fb*a.fb*a.fb/(T.fb*T.fb)
                + OPT_WM*a.k*a.k/(mt*mt)
                + OPT_LAM/(it.g0*it.g0);
        if(!(den>0)) continue;
        let g = num/den;
        if(!isFinite(g)) continue;
        g = Math.min(it.hi, Math.max(it.lo, g));
        const d = g-it.g;
        if(Math.abs(d)>0.01){
          moved = 1;
          K+=d*a.k; P+=d*a.p; F+=d*a.f; C+=d*a.c; FB+=d*a.fb; MK[mi]+=d*a.k;
          it.g = g;
        }
      }
    }
    if(!moved) break;
  }
}

/* наскільки день влучив у цілі (менше — краще) */
function dayScore(tot, t){
  const rel = (got,want,w) => { const d=(got-Math.max(1,want))/Math.max(1,want); return w*d*d; };
  const protShare = t.prot*4/Math.max(1,t.kcal);
  const proteinWeight = (state.profile.diet==='vegan' || protShare < 0.18 || protShare > 0.23) ? 3.6 : 2.6;
  /* клітковина: недобір карається сильно, перебір — майже ні */
  const dfb = (tot.fb - t.fib)/Math.max(1,t.fib);
  const fibPenalty = state.settings.foodVolume==='compact' ? (dfb<0 ? 0.35 : 0.08) : (dfb<0 ? 1.2 : 0.12);
  const limits = qualityLimits(t);
  const dna = Math.max(0, ((+tot.na||0) - limits.na)/limits.na);
  const dsf = Math.max(0, ((+tot.sf||0) - limits.sf)/limits.sf);
  const dsug = Math.max(0, ((+tot.sug||0) - limits.sug)/limits.sug);
  const carbWeight = t.carb*4/Math.max(1,t.kcal) > 0.50 ? 2.4 : 1.6;
  return rel(tot.k,t.kcal,22) + rel(tot.p,t.prot,proteinWeight) + rel(tot.f,t.fat,2.6) + rel(tot.c,t.carb,carbWeight)
       + fibPenalty*dfb*dfb + 0.40*dna*dna + 0.45*dsf*dsf + 0.30*dsug*dsug;
}

/* побудова дня з набору компонентів (без звернення до state) */
/* Частки компонентів усередині прийому підлаштовуються під цільовий розподіл БЖВ.
   Базова структура природно дає ~30% білка / 27% жирів / 43% вуглеводів від калорій;
   якщо ціль інша (напр., набір маси — більше вуглеводів), частки масштабуються. */
const BASE_SPLIT = {p:0.30, f:0.27, c:0.43};
function adaptShares(mealId, t){
  const base = MEAL_COMPS[mealId] || [];
  if(!base.length) return base;
  const K = Math.max(1, t.kcal);
  const clamp = x => Math.min(1.9, Math.max(0.45, x));
  const fP = clamp((t.prot*4/K)/BASE_SPLIT.p);
  const fF = clamp((t.fat*9/K)/BASE_SPLIT.f);
  const fC = clamp((t.carb*4/K)/BASE_SPLIT.c);
  const compact = state.settings.foodVolume==='compact' ? 0.72 : 1;
  const w = {protein:fP, snackProtein:fP, dairy:(fP+fC)/2, fat:fF, carb:fC,
             fruit:(fC+1)/2*compact, veg:compact, sweet:1};
  const raw = base.map(x=>x.sh*(w[x.cat]||1));
  const sum = raw.reduce((a,b)=>a+b,0) || 1;
  return base.map((x,i)=>({cat:x.cat, sh:raw[i]/sum}));
}

/* Під час заміни heldG зберігає грами решти дня або всіх інших продуктів.
   Ключ прив'язує утримання до
   поточних цілей — після зміни анкети чи налаштувань день знову рахується цілком. */
function holdKey(t){
  return [t.kcal,t.prot,t.fat,t.carb,t.fib].map(x=>Math.round(+x||0)).join('/')+'|'
    +getPlan().map(m=>m.id+':'+m.share).join(',')+'|'+(state.settings.foodVolume||'')+'|'+(state.profile.diet||'');
}
function clearDayHolds(di){
  for(const meal of state.days[di]||[]) for(const c of meal||[]){ delete c.heldG; delete c.heldKey; }
}
function holdOtherMeals(di, mi, onlySlot=null){
  const day = calcDay(di), key = holdKey(day.targets);
  day.meals.forEach((meal,i)=>{
    for(const it of meal.items){
      const c = it.mc;
      if(!c || c.customG!=null) continue;
      if(i===mi && (onlySlot===null || onlySlot===it.ci)){ delete c.heldG; delete c.heldKey; }
      else { c.heldG = it.g; c.heldKey = key; }
    }
  });
}

function buildDay(dayComps, t){
  PORTION_SCALE = Math.min(2.3, Math.max(1, t.kcal/2000));
  const plan = getPlan();
  const key = holdKey(t);
  const meals = plan.map((m,mi)=>{
    const mealKcal = t.kcal*m.share;
    const comps = dayComps[mi] || [];
    const adapted = adaptShares(m.id, t);
    const items = comps.flatMap((mc,idx)=>{
      const tpl = adapted[idx] || (MEAL_COMPS[mc.mealId] && MEAL_COMPS[mc.mealId][idx]) || {cat:'carb', sh:1};
      const current = prodById(mc.prodId);
      if(mc.mealId!==m.id || !current || !productFitsSlot(current,tpl.cat)) return [];
      const p=current;
      const [lo,hi] = gramBounds(p);
      const held = mc.customG==null && Number.isFinite(mc.heldG) && mc.heldKey===key;
      const fixed = mc.customG!=null || held;
      let g = mc.customG!=null ? mc.customG
            : held ? Math.min(hi, Math.max(lo, mc.heldG))
                   : Math.min(hi, Math.max(lo, mealKcal*tpl.sh/p.k*100));
      return [{ mc, ci:idx, tpl, p, lo, hi, fixed, g0:Math.max(1,g), g }];
    });
    return { def:m, mealKcal, items };
  });

  optimizeDay(meals, t);

  /* Фіксуємо кухонно зручні порції, потім ще раз оптимізуємо решту продуктів,
     щоб цілі дня не постраждали від округлення яєць, скибок або ложок. */
  let hasUnitLocks = false;
  for(const m of meals) for(const it of m.items){
    if(it.fixed || !it.p.u) continue;
    it.g = snapUnitGrams(it.p,it.g,it.lo,it.hi);
    it.unitLocked = true;
    hasUnitLocks = true;
  }
  if(hasUnitLocks) optimizeDay(meals,t);

  /* округлення: дрібні калорійні продукти — до 1 г, решта — до 5 г */
  for(const m of meals) for(const it of m.items){
    if(it.fixed || it.unitLocked) continue;
    const step = it.p.k>=300 ? 1 : 5;
    it.g = Math.min(it.hi, Math.max(it.lo, Math.round(it.g/step)*step));
  }
  for(const m of meals){
    m.tot = m.items.reduce((a,it)=>{ const q=it.g/100, quality=qualityNutrients(it.p);
      a.k+=it.p.k*q; a.p+=it.p.p*q; a.f+=it.p.f*q; a.c+=it.p.cb*q; a.fb+=(it.p.fb||0)*q;
      a.na+=quality.na*q; a.sf+=quality.sf*q; a.sug+=quality.sug*q; return a;
    },{k:0,p:0,f:0,c:0,fb:0,na:0,sf:0,sug:0});
  }
  const qualityCoverage={rows:0, na:0, sf:0, sug:0};
  for(const meal of meals) for(const item of meal.items){
    if(item.g<=0) continue;
    qualityCoverage.rows++;
    for(const key of ['na','sf','sug']) if(item.p[key]==null) qualityCoverage[key]++;
  }
  const tot = meals.reduce((a,m)=>{a.k+=m.tot.k;a.p+=m.tot.p;a.f+=m.tot.f;a.c+=m.tot.c;a.fb+=m.tot.fb;
      a.na+=m.tot.na;a.sf+=m.tot.sf;a.sug+=m.tot.sug;return a},
    {k:0,p:0,f:0,c:0,fb:0,na:0,sf:0,sug:0});
  return { targets:t, meals, tot, qualityCoverage };
}

/* повний розрахунок дня: повертає структуру для рендеру */
function calcDay(dayIdx){
  const day=state.days[dayIdx]||[];
  return buildDay(day,calcTargets()); // Consumption snapshots never enter the plan optimizer.
}

/* ============ ГЕНЕРАЦІЯ МЕНЮ ============ */
const ECONOMY=new Set('p01 p18 p20 p21 p37 p09 c01 c02 c04 c07 c08 c11 c13 c17 c19 c24 c30 d01 d03 vp07 vp09 vp10 f02 f19 f21 v01 v03 v08 v09 v17 v37 r01 r02 r03 s01 s07'.split(' '));
const COLD_LUNCH=new Set('p15 p18 p20 p21 p35 p36 p38 d02 d03 vp07 vp08 vp09 vp11 vp13 c13 c14 c15 c25 c26 c33 c32 f01 f04 f05 f07 f13 f14 f19 f21 f28 f29 v01 v02 v03 v07 v08 v09 v10 v17 v27 v35 v39 v40'.split(' '));
function inSeason(p,month=new Date().getMonth()+1){
  const range=p.cuisine?.months;
  if(!range)return true;
  const [a,b]=range;
  return a<=b?month>=a&&month<=b:month>=a||month<=b;
}
// Pair the main ingredients. Fruit can be a separate side for a savory breakfast.
function culinaryFit(p,id,others=[]){
  const c=p.cuisine;
  if(!c)return true;
  if(!c.meals.includes(id)||!inSeason(p))return false;
  if(['l','d'].includes(id) && ['f08','f32','f11'].includes(p.i))return false;
  if(id==='b' && p.c==='carb' && !p.brk && c.group!=='bread')return false;
  if(id==='b'||id==='s1'||id==='s2'){
    if(p.c==='fat' && c.group!=='seed' && !['f13','f28','f30'].includes(p.i))return false;
    for(const other of others){
      const o=other?.cuisine;
      if(!o||o.group==='fruit'||c.group==='fruit')continue;
      if((c.group==='cereal'||c.group==='creamy') && o.taste==='savory' ||
         (o.group==='cereal'||o.group==='creamy') && c.taste==='savory')return false;
      if((p.i==='f08'&&o.taste==='savory')||(other.i==='f08'&&c.taste==='savory'))return false;
    }
  }
  return !others.some(x=>x?.i===p.i||FOOD_ALIASES.get(p.i)?.includes(x?.i));
}
function mealCandidates(ps,id,meal=[],skip=-1){
  const others=meal.filter((_,i)=>i!==skip).map(c=>prodById(c.prodId));
  const fit=ps.filter(p=>culinaryFit(p,id,others));
  if(fit.length)return fit;
  const seasonal=ps.filter(p=>inSeason(p));
  return seasonal.length?seasonal:ps;
}
function newComp(mealId, tplIdx, prevProdId,meal=[]){
  const tpl = MEAL_COMPS[mealId][tplIdx];
  let ps = mealCandidates(pool(tpl.cat, mealId==='b'),mealId,meal);
  if(state.profile.diet==='vegan' && (tpl.cat==='protein' || tpl.cat==='snackProtein')){
    const dense=ps.filter(p=>p.i==='vp13'||p.i==='vp14');
    if(dense.length && Math.random()<0.48)ps=dense;
  }
  if(tpl.cat==='carb' && PORTION_SCALE>=1.65){
    const denseCarbs = ps.filter(p=>p.k>=200);
    if(denseCarbs.length>=3) ps = denseCarbs;
  }
  if(tpl.cat==='fat' && PORTION_SCALE>=1.65){
    const denseFats = ps.filter(p=>p.f>=40 && !p.gb);
    if(denseFats.length>=3) ps = denseFats;
  }
  /* у перекуси та сніданок не підставляємо олію/масло — лише горіхи, насіння тощо */
  if(tpl.cat==='fat' && mealId!=='l' && mealId!=='d'){
    const noOil = ps.filter(p=>!p.oil); if(noOil.length) ps = noOil;
  }
  /* «Не пропонувати» спільне з режимом «Для себе»: такий продукт автопідбір бере лише тоді, коли іншого немає. */
  const avoided=state.dishDraft?.avoid;
  if(avoided?.length){ const kept=ps.filter(p=>!avoided.includes(p.i)); if(kept.length) ps=kept; }
  const prefs=state.settings;
  if(prefs.budget || prefs.quick || prefs.cold || prefs.favorites.length){
    const prefer=fn=>{const subset=ps.filter(fn);if(subset.length)ps=subset;};
    if(prefs.budget)prefer(p=>ECONOMY.has(p.i));
    if(prefs.quick)prefer(p=>p.cuisine.minutes<=10);
    if(mealId==='l' && prefs.cold)prefer(p=>COLD_LUNCH.has(p.i));
    if(prefs.favorites.length&&Math.random()<0.6)prefer(p=>prefs.favorites.includes(p.i));
  }
  if(prevProdId && ps.length>1) ps = ps.filter(p=>p.i!==prevProdId);
  if(!ps.length) throw new Error('Немає дозволених продуктів для категорії '+tpl.cat);
  return { mealId, prodId: staplePick(ps).i, customG:null };
}
function randomMeal(id,prev){
  const meal=[];
  for(let ci=0;ci<MEAL_COMPS[id].length;ci++)
    meal.push(newComp(id,ci,prev?.[ci]?.prodId,meal));
  return meal;
}
function randomDay(prevDay){
  return getPlan().map((m,mi)=>randomMeal(m.id,prevDay?.[mi]));
}
function weeklyLimitedIds(day){
  return new Set(day.flat().map(c=>c.prodId).filter(id=>{
    const p = prodById(id);
    return p && p.maxPerWeek;
  }));
}
function exceedsWeeklyLimits(day, usage){
  if(!usage) return false;
  for(const id of weeklyLimitedIds(day)){
    const p = prodById(id);
    if((usage.get(id)||0) >= p.maxPerWeek) return true;
  }
  return false;
}
function addWeeklyUsage(day, usage){
  if(!usage) return;
  for(const id of weeklyLimitedIds(day)) usage.set(id, (usage.get(id)||0)+1);
}
function limitedReplacement(tpl, mealId, usage, currentId){
  return pool(tpl.cat, mealId==='b').filter(p=>{
    if(p.i===currentId) return false;
    return !p.maxPerWeek || (usage.get(p.i)||0) < p.maxPerWeek;
  });
}
function weeklyUsageExcluding(skipDayIdx){
  const usage = new Map();
  state.days.forEach((day, di)=>{
    if(di===skipDayIdx || !Array.isArray(day)) return;
    for(const meal of day) for(const comp of meal){
      const p = prodById(comp.prodId);
      if(p && p.maxPerWeek) usage.set(p.i, (usage.get(p.i)||0)+1);
    }
  });
  return usage;
}
function enforceWeeklyProductLimits(){
  const usage = new Map();
  for(const day of state.days){
    for(const meal of day) for(let ci=0; ci<meal.length; ci++){
      const comp = meal[ci], p = prodById(comp.prodId);
      if(!p || !p.maxPerWeek) continue;
      if((usage.get(p.i)||0) >= p.maxPerWeek){
        const tpl = MEAL_COMPS[comp.mealId] && MEAL_COMPS[comp.mealId][ci];
        const repl = tpl ? limitedReplacement(tpl, comp.mealId, usage, p.i) : [];
        if(repl.length){
          const next = rnd(mealCandidates(repl,comp.mealId,meal,ci));
          comp.prodId = next.i; comp.customG = null;
          if(next.maxPerWeek) usage.set(next.i, (usage.get(next.i)||0)+1);
        }
      }else{
        usage.set(p.i, (usage.get(p.i)||0)+1);
      }
    }
  }
}
/* генеруємо кілька варіантів дня і лишаємо той, що найкраще лягає в БЖВ */
function mealProteinPenalty(day, t){
  const coreMin = Math.min(30, Math.max(20, t.prot*0.18));
  const snackMin = Math.min(20, Math.max(12, t.prot*0.10));
  const missWeight = state.profile.diet==='vegan' ? 12 : 3.2;
  let score = 0;
  for(const meal of day.meals){
    const min = ['b','l','d'].includes(meal.def.id) ? coreMin
              : ['s1','s2'].includes(meal.def.id) ? snackMin : 0;
    if(min && meal.tot.p<min){
      const d=(min-meal.tot.p)/min; score += missWeight*d*d;
    }
    if(meal.tot.p>50){
      const d=(meal.tot.p-50)/50; score += 0.35*d*d;
    }
  }
  return score;
}
function genDay(dayIdx, prevDay, weeklyUsage=null){
  const t = calcTargets();
  PORTION_SCALE = Math.min(2.3, Math.max(1, t.kcal/2000));
  let best = null, bestScore = Infinity;
  const tries = state.profile.diet==='vegan' ? (t.kcal>=3300?210:110) : (t.kcal>=3300 ? 120 : 90);
  for(let i=0;i<tries;i++){
    const cand = randomDay(prevDay);
    if(exceedsWeeklyLimits(cand, weeklyUsage)) continue;
    const built = buildDay(cand, t);
    const dev=fitSimpleMaxDev(built,t);
    const sc = dayScore(built.tot, t) + mealProteinPenalty(built, t)
      + Math.max(0,dev-0.085)*1.5 + Math.max(0,1-built.tot.fb/t.fib)*0.015;
    if(sc < bestScore){ bestScore = sc; best = cand; }
    if(bestScore < 0.002) break;         /* достатньо точно — далі не шукаємо */
  }
  return best || randomDay(prevDay);
}
const cloneDay = day => day.map(meal=>meal.map(c=>({...c})));
/* Вечеря дня N повторюється як обід дня N+1: обід і вечеря мають однаковий
   набір категорій, тож ті самі продукти лише перераховуються під іншу частку. */
function applyBatch(){
  const plan = getPlan();
  const li = plan.findIndex(m=>m.id==='l'), di = plan.findIndex(m=>m.id==='d');
  if(li<0 || di<0) return;
  for(let d=0; d<6; d++)
    state.days[d+1][li] = state.days[d][di].map(c=>({prodId:c.prodId, mealId:'l', customG:null}));
}
/* Recheck actual days after weekly limits and batch copies. Improve only
   generated products, keeping linked meals and repeating templates intact. */
function refineGeneratedWeek(mode){
  const t=calcTargets();
  const quality=day=>Math.max(0,Math.abs(day.tot.k/t.kcal-1)-0.008)*2+Math.max(0,fitSimpleMaxDev(day,t)-0.085)*6
    +mealProteinPenalty(day,t)+Math.max(0,1-day.tot.fb/t.fib)*0.14;
  const templates=new Map();
  for(const [di,day] of state.days.entries()){
    const key=JSON.stringify(day);
    if(mode.startsWith('rot') && templates.has(key)){
      state.days[di]=cloneDay(templates.get(key));continue;
    }
    for(let pass=0;pass<2;pass++){
      const built=buildDay(day,t);
      if(fitSimpleMaxDev(built,t)<=0.095 && built.tot.fb>=t.fib && Math.abs(built.tot.k/t.kcal-1)<=0.018)break;
      let score=quality(built),best=null;
      for(const meal of day)for(const [ci,c] of meal.entries()){
        const id=c.mealId;
        if(c.locked||c.customG!=null||mode==='batch'&&(id==='l'||id==='d'))continue;
        const original=c.prodId, cat=MEAL_COMPS[id][ci].cat;
        for(const p of mealCandidates(pool(cat,id==='b'),id,meal,ci)){
          if(p.i===original||p.maxPerWeek||p.oil&&!['l','d'].includes(id)
            ||(id==='b'&&p.i==='c11')||meal.some(x=>x.prodId===p.i))continue;
          c.prodId=p.i;
          const trial=buildDay(day,t);
          c.prodId=original;
          const q=quality(trial);
          if(q+0.0001<score && (fitSimpleMaxDev(built,t)>0.095||fitSimpleMaxDev(trial,t)<=0.095)){
            score=q;best={c,prodId:p.i};
          }
        }
      }
      if(!best)break;
      best.c.prodId=best.prodId;
    }
    templates.set(key,day);
  }
}
function genWeek(){
  const t=calcTargets();
  let best,score=Infinity;
  for(let attempt=0;attempt<3;attempt++){
    generateTemplates();
    const totals=state.days.map(day=>buildDay(day,t).tot);
    const energy=weeklyEnergy(totals,t.kcal);
    if(energy.within)return;
    const cost=Math.abs(energy.pct)+totals.reduce((n,x)=>n+dayScore(x,t),0);
    if(cost<score){best=state.days;score=cost;}
  }
  state.days=best;
}
function generateTemplates(){
  const mode = state.settings.weekMode || 'rot3';
  if(mode==='rot2' || mode==='rot3'){
    const n = mode==='rot2' ? 2 : 3, base = [];
    for(let i=0;i<n;i++) base.push(genDay(i, i>0?base[i-1]:null));
    state.days = Array.from({length:7}, (_,d)=>cloneDay(base[d%n]));
    enforceWeeklyProductLimits();
    refineGeneratedWeek(mode);
    return;
  }
  state.days = [];
  const weeklyUsage = new Map();
  for(let d=0;d<7;d++){
    const day = genDay(d, d>0?state.days[d-1]:null, weeklyUsage);
    state.days.push(day);
    addWeeklyUsage(day, weeklyUsage);
  }
  if(mode==='batch') applyBatch();
  enforceWeeklyProductLimits();
  refineGeneratedWeek(mode);
}
function safeGenWeek(showMessage=true){
  const reason = generationBlockReason();
  if(reason){
    if(showMessage) alert(reason);
    return false;
  }
  genWeek();
  return true;
}
/* додає/прибирає слот "Смаколик" без втрати вручну зібраного меню */
function syncSweetSlot(){
  const want = (state.settings.sweetPct||0) > 0;
  for(const day of state.days){
    if(!Array.isArray(day)) continue;
    const last = day[day.length-1];
    const has = last && last[0] && last[0].mealId==='sw';
    if(!want && has){const key=state.days.indexOf(day)+":"+(day.length-1);delete state.done[key];delete state.eaten[key];delete state.percent[key];}
    if(want && !has && pool('sweet').length && !medicalSafety().blocked) day.push([newComp('sw',0,null)]);
    if(!want && has) day.pop();
  }
}
function dayStructureMatchesPlan(){
  const plan=getPlan();
  return state.days.length===7 && state.days.every(day=>
    day.length===plan.length && day.every((meal,mi)=>
      meal.length===MEAL_COMPS[plan[mi].id].length && meal.every(c=>c.mealId===plan[mi].id && /^[A-Za-z0-9_-]{1,48}$/.test(c.prodId))));
}
function ensureDays(){
  if(state.ui.locked) return;
  if(state.days.length===7) syncSweetSlot();
  if(!dayStructureMatchesPlan()) safeGenWeek(false);
}

const SIMPLE_FIT_IDS = {
  fat:['f02','f01','f03','f04','f21','f05','f07'],
  carb:['c01','c02','c04','c11','c25','c26','c13','c10','c17','c18','c19'],
  protein:['p01','p02','p18','p20','p21','p09','p10','vp07','vp09','vp08','vp10','vp11','vp12','c17','c18','c19','c24'],
  snackProtein:['p20','p21','d02','p18','vp11','vp07','vp09','vp08','vp10','vp12','c17','c18','c19','c24'],
  sweet:['s01','s07','s20','s21','s23']
};
const SIMPLE_FIT_CATS = new Set(['fat','carb','protein','snackProtein','sweet']);
function simpleFitCandidates(cat, keepId, mealId=null){
  /* продукти з групи «Іноді» кнопка вирівнювання сама не підставляє */
  const allowed = selectList(cat, keepId).filter(p=>!p.dish&&!p.season&&!p.manualOnly
    &&(!p.rare || p.i===keepId)
    &&(!p.veganOnly || state.profile.diet==='vegan' || p.i===keepId));
  const ids = SIMPLE_FIT_IDS[cat] || [];
  const picked = [];
  for(const id of ids){
    const p = allowed.find(x=>x.i===id);
    if(p && !picked.some(x=>x.i===p.i)) picked.push(p);
  }
  const current = allowed.find(p=>p.i===keepId);
  if(current && ids.includes(current.i) && !picked.some(p=>p.i===current.i)) picked.unshift(current);
  let out = picked;
  if(mealId==='b' && (cat==='carb' || cat==='protein')){
    const brk = out.filter(p=>p.brk || p.i===keepId);
    if(brk.length>=2) out = brk;
  }
  if(cat==='fat' && mealId && mealId!=='l' && mealId!=='d'){
    const noOil = out.filter(p=>!p.oil || p.i===keepId);
    if(noOil.length>=1) out = noOil;
  }
  return out.slice(0,6);
}
function simpleFitPortion(p, g, lo, hi){
  let x = Math.min(hi, Math.max(lo, g));
  if(p.u) return snapUnitGrams(p, x, lo, hi);
  const step = p.k>=300 ? 1 : 5;
  return Math.min(hi, Math.max(lo, Math.round(x/step)*step));
}
function simpleFitPortions(p, base, lo, hi, cat){
  const deltas = cat==='fat'
    ? [-39,-26,-20,-13,-10,-7,-5,0,5,7,10,13,20,26,39]
    : cat==='sweet'
      ? [-80,-60,-40,-25,-15,-10,-5,0,5,10,15,25,40]
      : [-100,-80,-60,-40,-25,-15,-10,0,10,15,25,40,60,80,100];
  const out = new Set([lo, hi]);
  for(const d of deltas) out.add(simpleFitPortion(p, base+d, lo, hi));
  return [...out].filter(g=>g>=lo&&g<=hi).sort((a,b)=>a-b);
}
function simpleFitScore(day, t){
  const rel = (got,want,w) => { const d=(got-Math.max(1,want))/Math.max(1,want); return w*d*d; };
  const tot = day.tot;
  const limits = qualityLimits(t);
  const over = (got,want,w) => { const d=Math.max(0,((+got||0)-want)/Math.max(1,want)); return w*d*d; };
  return rel(tot.k,t.kcal,3.4) + rel(tot.p,t.prot,2.8) + rel(tot.f,t.fat,2.8)
       + rel(tot.c,t.carb,2.0) + (tot.fb<t.fib*0.9 ? rel(tot.fb,t.fib,0.8) : 0)
       + over(tot.na,limits.na,0.35) + over(tot.sf,limits.sf,0.35) + over(tot.sug,limits.sug,0.25)
       + mealProteinPenalty(day,t);
}
function simpleFitDistance(day, t){
  const rows = [
    ['ккал', day.tot.k, t.kcal],
    ['Б', day.tot.p, t.prot],
    ['Ж', day.tot.f, t.fat],
    ['В', day.tot.c, t.carb]
  ];
  const worst = rows.map(([n,got,want])=>({n,d:Math.abs(devPct(got,want))}))
    .sort((a,b)=>b.d-a.d)[0];
  return worst ? `${worst.n} ${Math.round(worst.d)}%` : '0%';
}
function fitSimpleMaxDev(day, t){
  return Math.max(
    Math.abs(day.tot.k-t.kcal)/Math.max(1,t.kcal),
    Math.abs(day.tot.p-t.prot)/Math.max(1,t.prot),
    Math.abs(day.tot.f-t.fat)/Math.max(1,t.fat),
    Math.abs(day.tot.c-t.carb)/Math.max(1,t.carb)
  );
}
function fitSimpleDay(di=state.activeDay){
  const reason = generationBlockReason();
  if(reason) return {changed:false, reason};
  ensureDays();
  clearDayHolds(di);
  const t = calcTargets(), before = calcDay(di);
  const beforeScore = simpleFitScore(before,t), ops = [];
  /* спершу піднімаємо порції, менші за нижню межу продукту, до цієї межі на місці */
  const raised = new Set();
  for(let mi=0; mi<before.meals.length; mi++){
    if(eatenAt(di,mi)) continue;
    for(const it of before.meals[mi].items){
      const slotIdx = it.ci;
      const comp = state.days[di] && state.days[di][mi] && state.days[di][mi][slotIdx];
      if(!comp || comp.locked || !SIMPLE_FIT_CATS.has(it.tpl.cat)) continue;
      const [lo,hi] = gramBounds(it.p);
      if(!(it.g < lo - 0.5)) continue;
      const g = simpleFitPortion(it.p, lo, lo, hi);
      comp.customG = g;
      raised.add(mi+':'+slotIdx);
      ops.push({mi, ci:slotIdx, p:it.p, g, oldP:it.p, oldG:it.g, raised:true});
    }
  }
  if(!raised.size && beforeScore < 0.003 && fitSimpleMaxDev(before, t) <= 0.03 && mealProteinPenalty(before, t) === 0){
    return {changed:false, before, after:before, ops:[], beforeScore, afterScore:beforeScore};
  }
  for(let pass=0; pass<8; pass++){
    const current = calcDay(di);
    const curScore = simpleFitScore(current,t);
    if(curScore < 0.0025 && fitSimpleMaxDev(current, t) <= 0.03 && mealProteinPenalty(current, t) === 0) break;
    let best = {score:curScore, effScore:curScore};
    for(let mi=0; mi<current.meals.length; mi++){
      const mealId = current.meals[mi].def.id;
      for(let ci=0; ci<current.meals[mi].items.length; ci++){
        const it = current.meals[mi].items[ci], slotIdx = it.ci;
        const comp = state.days[di] && state.days[di][mi] && state.days[di][mi][slotIdx];
        if(!comp || comp.locked || eatenAt(di,mi) || !SIMPLE_FIT_CATS.has(it.tpl.cat)) continue;
        const cands = [it.p, ...simpleFitCandidates(it.tpl.cat, it.p.i, mealId).filter(p=>p.i!==it.p.i)];
        for(const p of cands){
          if(!withinLimit(p,it.p.i) || (p.i==='vp12' && !state.settings.powder))continue;
          /* основний продукт ніколи не міняємо на неосновний */
          if(it.p.core && !p.core && p.i!==it.p.i) continue;
          const [lo,hi] = gramBounds(p);
          const kcal = it.g*it.p.k/100;
          const base = p.i===it.p.i ? it.g : kcal/Math.max(1,p.k)*100;
          /* щойно піднятий до норми продукт людина обрала сама — міняємо його лише за великого виграшу */
          const swapPen = p.i===it.p.i ? 0
            : raised.has(mi+':'+slotIdx) ? 0.03 : 0.0025;
          for(const g of simpleFitPortions(p,base,lo,hi,it.tpl.cat)){
            if(p.i===it.p.i && Math.abs(g-it.g)<0.5) continue;
            const test = cloneDay(state.days[di]);
            test[mi][slotIdx] = {...test[mi][slotIdx], prodId:p.i, customG:g};
            const built = buildDay(test,t);
            const sc = simpleFitScore(built,t);
            if(sc < curScore - 0.00015 && sc + swapPen < best.effScore - 0.00015){
              best = {score:sc, effScore:sc+swapPen, mi, ci:slotIdx, p, g, oldP:it.p, oldG:it.g};
            }
          }
        }
      }
    }
    if(best.mi==null) break;
    state.days[di][best.mi][best.ci].prodId = best.p.i;
    state.days[di][best.mi][best.ci].customG = best.g;
    ops.push(best);
  }
  const after = calcDay(di), afterScore = simpleFitScore(after,t);
  return {changed:(raised.size>0 || afterScore < beforeScore - 0.00015) && ops.length>0, before, after, ops, beforeScore, afterScore};
}
function autoFitSimpleDay(){
  const res = fitSimpleDay(state.activeDay);
  if(res.reason){ alert(res.reason); return; }
  const bySlot = new Map();
  for(const op of res.ops){
    const key = op.mi+':'+op.ci;
    const prev = bySlot.get(key);
    bySlot.set(key, prev ? {...op, oldP:prev.oldP, oldG:prev.oldG} : op);
  }
  const effectiveOps = [...bySlot.values()].filter(op=>!(op.p.i===op.oldP.i && Math.abs(op.g-op.oldG)<0.5));
  if(!res.changed || !effectiveOps.length){
    state.ui.autoFitMsg = {day:state.activeDay,html:fitSimpleMaxDev(res.after,calcTargets())<=0.10
      ? say('Калорійність і БЖВ у межах 10% від цілі.','Energy and macros are within 10% of the target.')
      : say('Точніше вирівняти не вдалося. Спробуйте інший продукт або поверніть ручні порції до авторозрахунку кнопкою ↺.','No closer fit found. Try another food or reset locked portions with ↺.')};
  }else{
    const moves = effectiveOps.slice(0,4).map(op=>{
      const unit = portionUnit(op.p);
      const prefix = op.p.i===op.oldP.i ? '' : `${escHtml(op.oldP.n)} → `;
      const diff = op.p.i===op.oldP.i ? op.g-op.oldG : op.g;
      const signed = op.p.i===op.oldP.i && Math.abs(diff)>=0.5 ? ` (${diff>0?'+':'−'}${fmt(Math.abs(diff))} ${unit})` : '';
      return `${prefix}${escHtml(op.p.n)} ${fmt(op.g)} ${unit}${signed}`;
    }).join('; ');
    state.ui.autoFitMsg = {day:state.activeDay,
      html:`<b>${say('Порції скориговано.','Portions adjusted.')}</b> ${moves}. Найбільше відхилення: ${simpleFitDistance(res.before,calcTargets())} → ${simpleFitDistance(res.after,calcTargets())}.`};
  }
  renderDay(); renderShop();
}

const DAY_MS=86400000;
state=DEFAULT_STATE();
const say=(uk,en)=>window.nutriLanguage==='en'?en:uk;
function localDate(now=new Date()){
  return new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function weekday(){ return (new Date().getDay()+6)%7; }
function monday(){return isoDay(localDate())-weekday();}
function newId(){
  return typeof crypto!=='undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36);
}
function clearDayChecks(di){
  for(const key of Object.keys(state.done))if(key.startsWith(di+':')){delete state.done[key];delete state.eaten[key];delete state.percent[key];}
}
function resetMeals(){
  state.done={}; state.eaten={}; state.percent={}; state.extras=[]; state.week=monday(); state.pantry=[];
}
function rollWeek(){
  if(state.week!==monday()){resetMeals(); state.activeDay=weekday();}
}
function eatenAt(di,mi){return state.week===monday() && !!state.done[di+':'+mi];}
function markMeal(di,mi,on,percent=100){
  rollWeek();
  const key=di+':'+mi;
  if(!on){delete state.done[key];delete state.eaten[key];delete state.percent[key];return;}
  if(planBlock() || !state.days[di]?.[mi])return;
  if(!Number.isInteger(percent)||percent<1||percent>100)return;
  if(state.done[key]&&state.eaten[key]){state.percent[key]=percent;return;}
  const items=calcDay(di).meals[mi].items;
  if(!items.length || items.some(it=>it.g<=0))return;
  state.eaten[key]=items.map(it=>({mealId:it.mc.mealId,prodId:it.p.i,customG:it.g}));
  state.done[key]=1;state.percent[key]=percent;
}
function restoreDiary(data){
  state.planId=/^[a-zA-Z0-9_-]{1,80}$/.test(String(data.planId||''))?String(data.planId):newId();
  state.pantry=Array.isArray(data.pantry)?data.pantry.filter(x=>typeof x==='string' && /^[\w-]{1,45}$/.test(x)).slice(0,500):[];
  state.week=Number.isInteger(data.week)?data.week:monday();
  rollWeek();
  for(const key of Object.keys(state.done)){
    const [di,mi]=key.split(':').map(Number),raw=data.eaten?.[key],base=state.days[di]?.[mi];
    if(!base)continue;
    if(Array.isArray(raw)&&raw.length===base.length&&raw.every((r,i)=>r?.prodId===base[i].prodId && Number.isFinite(r.customG)&&r.customG>0&&r.customG<=900))
      state.eaten[key]=base.map((c,i)=>({...c,customG:raw[i].customG}));
    else delete state.done[key];
    if(state.done[key])state.percent[key]=Math.round(clampNum(data.percent?.[key]??100,1,100,100));
  }
}
function foodAllowed(p,ex){
  if(ex.has(p.i))return false;
  if(state.settings.strict && (p.custom || p.estimate || p.c==='sweet' || ['v18','v33','v36','c28','f22','vp11','p35','p36','p41','vp12','d13'].includes(p.i)))return false;
  if(!ex.size)return true;
  if(FOOD_ALIASES.get(p.i)?.some(id=>ex.has(id)))return false;
  if(p.i==='f22'&&ex.has('p18'))return false;
  const free=id=>!ex.has(id) && !FOOD_ALIASES.get(id)?.some(x=>ex.has(x));
  /* Страви з кількох продуктів у покупках розкладаються, тож виключений складник виключає і страву. */
  const whole=id=>free(id) && buyParts(id).every(([part])=>part===id||free(part));
  if(!whole(p.i))return false;
  return !p.recipe || Object.keys(p.recipe.parts).every(whole);
}
function withinLimit(p,current){
  if(!p.maxPerWeek || current===p.i)return true;
  let count=0;
  for(const day of state.days)for(const meal of day)for(const c of meal)
    if(c.prodId===p.i && ++count>=p.maxPerWeek)return false;
  return true;
}
function planBlock(t=calcTargets()){
  if(medicalSafety().blocked)return say('Розрахунок призупинено. Перевірте анкету та медичні обмеження.','Planning paused. Review the profile and health screening.');
  if(t.conflict&&t.minK&&t.kcal<=t.minK){
    const num=x=>String(Math.round(x)).replace(/(\d)(\d{3})$/,window.nutriLanguage==='en'?'$1,$2':'$1\u00a0$2');
    const need=num(t.tdee),min=num(t.minK);
    if(state.settings.offset<0&&t.tdee>t.minK&&t.pace.dir>=0)
      return say(`Поправка до плану опускає меню нижче ${min} ккал на день. Скасуйте її або зменште.`,`The plan adjustment takes the menu below ${min} kcal a day. Undo or reduce it.`);
    if(t.tdee>=t.minK&&t.pace.dir<0&&t.kcal>=t.tdee)
      return say(`Ваші витрати становлять близько ${need} ккал на день, а менше ніж ${min} ккал застосунок не планує. Для схуднення тут не лишається місця. Оберіть підтримку ваги або порадьтеся з лікарем чи дієтологом.`,
        `You use about ${need} kcal a day, and the app does not plan below ${min} kcal. That leaves no room for weight loss. Choose maintenance or talk to a doctor or dietitian.`);
    if(t.tdee<=t.minK)return say(`За цими даними ви витрачаєте близько ${need} ккал на день. Меню менше ніж на ${min} ккал застосунок не складає, бо в ньому важко вмістити всі потрібні поживні речовини. `,
        `By these numbers you use about ${need} kcal a day. The app does not build menus below ${min} kcal because it is hard to fit all the nutrients you need. `)+
      (t.tdeeCalibrated?say('Перевірте число в полі «Фактична підтримка». Якщо воно правильне, порадьтеся з лікарем або дієтологом.','Check the number in “Actual maintenance”. If it is right, talk to a doctor or dietitian.'):
        say('Перевірте вік, зріст, вагу й активність. Якщо все правильно, порадьтеся з лікарем або дієтологом.','Check age, height, weight and activity. If they are right, talk to a doctor or dietitian.'));
  }
  if(t.conflict)return say('Ціль суперечить розрахунковим витратам або межам плану. Перевірте підтримку й темп.','Energy target conflicts with the plan. Review maintenance and pace.');
  return '';
}
function devPct(got, target){ return target>0 ? (got-target)/target*100 : 0; }
function devText(d){ return `${d>0?'+':'−'}${Math.abs(d).toFixed(0)}%`; }

/* Стан нутрієнта для підказок і кілець. Клітковина — мінімум без верхньої межі;
   білок — мінімум, а вище цілі все гаразд до ~2,2 г/кг (далі користі для м’язів
   вже не додається, Morton 2018); жири — безпечний коридор: не нижче fatMin і 20%
   енергії, не вище 35% (IOM AMDR). Вуглеводи — симетрично навколо цілі. */
const PROT_HIGH_GKG = 2.2;
function nutrientState(kind, tot, t){
  const sym = (got,target)=>{ const d=devPct(got,target), a=Math.abs(d);
    return a>10 ? {cls:'bad',dir:d<0?'low':'high'} : a>5 ? {cls:'warn',dir:d<0?'low':'high'} : {cls:'ok'}; };
  const minOnly = (got,target)=>{ const d=devPct(got,target);
    return d<-10 ? {cls:'bad',dir:'low'} : d<-5 ? {cls:'warn',dir:'low'} : {cls:'ok'}; };
  if(kind==='carb') return sym(tot.c, t.carb);
  if(kind==='fiber') return minOnly(tot.fb, t.fib);
  if(kind==='protein'){
    const st = minOnly(tot.p, t.prot);
    if(st.cls!=='ok') return st;
    const max = PROT_HIGH_GKG*(t.calcW||0);
    return max>0 && tot.p>max ? {cls:'warn',dir:'high',ref:max} : {cls:'ok'};
  }
  if(kind==='fat'){
    const kcal = Math.max(0, tot.k||0);
    const floor = Math.max(t.fatMin||0, 0.20*kcal/9), ceil = 0.35*kcal/9;
    if(tot.f < floor*0.9) return {cls:'bad',dir:'low',ref:floor};
    if(tot.f < floor) return {cls:'warn',dir:'low',ref:floor};
    if(ceil>0 && tot.f > ceil*1.1) return {cls:'bad',dir:'high',ref:ceil};
    if(ceil>0 && tot.f > ceil) return {cls:'warn',dir:'high',ref:ceil};
    return {cls:'ok'};
  }
  return {cls:'ok'};
}

function balanceStatus(tot, t){
  const rank = {ok:0,warn:1,bad:2};
  const kd = devPct(tot.k, t.kcal), ka = Math.abs(kd);
  const rows = [{key:'k',n:'калорії', d:kd, cls: ka>10?'bad':ka>5?'warn':'ok'}];
  for(const [key,kind,n,got,target] of [
    ['p','protein','білок',tot.p,t.prot],['f','fat','жири',tot.f,t.fat],
    ['c','carb','вуглеводи',tot.c,t.carb],['fb','fiber','клітковина',tot.fb,t.fib]
  ]){
    const st = nutrientState(kind, tot, t);
    if(kind==='fiber' && st.cls!=='bad') continue;
    rows.push({key,n, cls:st.cls, d:devPct(got, st.ref || target)});
  }
  const worst = rows.reduce((a,b)=>rank[b.cls]>rank[a.cls] || (rank[b.cls]===rank[a.cls] && Math.abs(b.d)>Math.abs(a.d)) ? b : a);
  return worst;
}
function weeklyEnergy(totals,target){
  const mean=totals.reduce((n,x)=>n+x.k,0)/totals.length;
  const pct=devPct(mean,target);
  return {mean,pct,within:Math.abs(pct)<=2};
}
function reviewWeek(){
  const reason=planBlock();
  if(reason || !dayStructureMatchesPlan())return {reason:reason||say('Потрібно скласти повний тиждень.','Complete the week first.'),rows:[]};
  const usage=new Map();
  const rows=state.days.map((_,di)=>{
    const day=calcDay(di),t=day.targets;
    let error='';
    for(const m of day.meals){
      if(m.items.length!==MEAL_COMPS[m.def.id].length || m.tot.k<=0 || m.items.some(x=>!(x.g>0)))
        error=say('Перевірте склад та порції','Review ingredients and portions');
      for(const {p} of m.items)if(p.maxPerWeek){
        const n=(usage.get(p.i)||0)+1; usage.set(p.i,n);
        if(n>p.maxPerWeek)error=say('Тижневий ліміт','Weekly limit')+' · '+(window.nutriProductName?window.nutriProductName(p):p.n);
      }
    }
    const status=balanceStatus(day.tot,t);
    return {di,tot:day.tot,error,gap:{key:status.key,pct:status.d},warn:status.cls!=='ok',severity:status.cls};
  });
  const bad=rows.find(r=>r.error);
  return {rows,energy:weeklyEnergy(rows.map(r=>r.tot),calcTargets().kcal),reason:bad?DAY_SHORT[bad.di]+' · '+bad.error:''};
}
function batchPair(di){
  if(state.settings.weekMode!=='batch'||di<0||di>=6)return null;
  const a=calcDay(di).meals.find(m=>m.def.id==='d')?.items;
  const b=calcDay(di+1).meals.find(m=>m.def.id==='l')?.items;
  if(!a?.length || a.length!==b?.length || !a.every((it,i)=>it.p.i===b[i].p.i))return null;
  return a.map((it,i)=>({p:it.p,dinner:it.g,lunch:b[i].g,total:it.g+b[i].g}));
}
function shoppingTotals(expand=state.settings.ingredients){
  const totals=new Map();
  const add=(id,g)=>{if(g>0)totals.set(id,(totals.get(id)||0)+g);};
  for(let d=0;d<7;d++)for(const m of calcDay(d).meals)for(const {p,g} of m.items){
    if(expand && p.recipe){
      for(const [id,amount] of Object.entries(p.recipe.parts))add(id,g*amount/p.recipe.yieldG);
    }else add(p.i,g);
  }
  return totals;
}
/* Для магазину варене рахуємо сирим або сухим і складаємо з таким самим продуктом. */
function shoppingToBuy(){
  const buy=new Map();
  for(const [id,g] of shoppingTotals()){
    for(const [target,ratio] of buyParts(id))buy.set(target,(buy.get(target)||0)+g*ratio);
  }
  return buy;
}
function grocery(id){
  const extra=KITCHEN[id];
  return prodById(id)||(extra&&{i:id,c:id==='potato'||SHOP_ONLY.has(id)?RECIPE_PANTRY[id].c:'dish',n:say(extra[0],extra[1]),supply:true});
}
function applyCorrection(delta){
  const t=calcTargets(),fb=weightFeedback(state.weights,t);
  if(planBlock(t)||state.ui.locked||!delta||delta!==fb.adjustment)return false;
  const s=state.settings, old=s.offset;
  if(Math.abs(old+delta)>600)return false;
  s.offset+=delta;
  const next=calcTargets();
  if(planBlock(next)||next.kcal===t.kcal || (delta<0 && next.belowBmr)){
    s.offset=old;return false;
  }
  s.correction={date:localDate(),previous:old,from:t.kcal,to:next.kcal,last:fb.ws.at(-1).d};
  return true;
}

function isoDay(iso){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
  if(!m) return NaN;
  const t=Date.UTC(+m[1],+m[2]-1,+m[3]);
  const d=new Date(t);
  return Number.isFinite(t)&&d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]
    ? t/DAY_MS : NaN;
}
function normalizeWeightEntries(entries=state.weights){
  const byDate=new Map();
  (Array.isArray(entries)?entries:[]).forEach((e,index)=>{
    const t=isoDay(e&&e.d), w=+(e&&e.w), waist=+(e&&e.waist);
    if(!Number.isFinite(t) || !Number.isFinite(w) || w<30 || w>300) return;
    byDate.set(e.d,{d:e.d,t,w:Math.round(w*10)/10,
      waist:Number.isFinite(waist)&&waist>=40&&waist<=250?Math.round(waist*10)/10:null,_i:index});
  });
  return [...byDate.values()].sort((a,b)=>a.t-b.t);
}
function normalizeCheckins(entries=state.checkins){
  const byDate=new Map();
  (Array.isArray(entries)?entries:[]).forEach((e,index)=>{
    const t=isoDay(e&&e.d);
    if(!Number.isFinite(t)) return;
    const adherence=Math.round(clampNum(e.adherence,0,100,90));
    const hunger=Math.round(clampNum(e.hunger,1,5,3));
    const energy=Math.round(clampNum(e.energy,1,5,3));
    const performance=Math.round(clampNum(e.performance,1,5,3));
    byDate.set(e.d,{d:e.d,t,adherence,hunger,energy,performance,_i:index});
  });
  return [...byDate.values()].sort((a,b)=>a.t-b.t);
}
function recentCheckin(entries=state.checkins,refDay=null,maxAge=10){
  const all=normalizeCheckins(entries);
  if(!all.length) return null;
  const ref=Number.isFinite(refDay)?refDay:all[all.length-1].t;
  const eligible=all.filter(x=>x.t<=ref+2&&ref-x.t<=maxAge);
  return eligible.length?eligible[eligible.length-1]:null;
}
function rollingWeightPoints(entries=state.weights,windowDays=7){
  const ws=normalizeWeightEntries(entries), span=Math.max(1,+windowDays||7);
  return ws.map((e,i)=>{
    const recent=ws.slice(0,i+1).filter(x=>x.t>e.t-span && x.t<=e.t);
    const waist=recent.filter(x=>x.waist!=null);
    return {d:e.d,t:e.t,raw:e.w,w:recent.reduce((s,x)=>s+x.w,0)/recent.length,
      waist:waist.length?waist.reduce((s,x)=>s+x.waist,0)/waist.length:null,_i:e._i};
  });
}
function median(values){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y), n=a.length;
  return n ? (n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2) : null;
}
/* Theil–Sen: медіана всіх попарних нахилів. Менш чутлива до одного
   солоного вечора, циклу чи випадкового зважування, ніж звичайна пряма. */
function robustWeeklyRate(points){
  const slopes=[];
  for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++){
    const days=points[j].t-points[i].t;
    if(days>=3) slopes.push((points[j].w-points[i].w)/days*7);
  }
  return median(slopes);
}
/* Динамічний коридор: лінійна межа та межа зі згасанням темпу на 12%
   кожні 4 тижні. Це прогноз, не обіцянка результату. */
function expectedWeightAt(startWeight,days,t){
  const weekly=t.realRate*t.pace.dir, n=Math.max(0,Math.round(days));
  const linear=startWeight+weekly*n/7;
  let damped=startWeight;
  for(let i=0;i<n;i++) damped += weekly/7*Math.pow(0.88,i/28);
  return {lo:Math.min(linear,damped),hi:Math.max(linear,damped),linear,damped};
}
/* Прогноз для людини чесно ширший за коридор моделі: додаємо ±1 кг на щоденні
   коливання води й вмісту кишківника та похибку оцінки витрат ≈±150 ккал/день
   (≈0,14 кг на тиждень), а межі округлюємо назовні до 0,5 кг. */
const FORECAST_WATER_KG = 1, FORECAST_EE_ERR_KCAL = 150;
function forecastRange(t,weeks){
  const base = expectedWeightAt(state.profile.weight,weeks*7,t);
  const u = FORECAST_WATER_KG + FORECAST_EE_ERR_KCAL*7/KCAL_PER_KG*Math.max(0,weeks);
  return {...base, lo:Math.floor((base.lo-u)*2)/2, hi:Math.ceil((base.hi+u)*2)/2};
}

function weightFeedback(entries=state.weights,t=calcTargets(),checkins=state.checkins){
  const today=isoDay(localDate());
  const ws=normalizeWeightEntries(entries).filter(x=>x.t<=today), points=rollingWeightPoints(ws,7);
  const cut=state.settings.correction?isoDay(state.settings.correction.date):-Infinity;
  const last=ws.at(-1)?.t;
  const recent=ws.filter(x=>x.t>cut && x.t>=last-34);
  const spanDays=recent.length>1?last-recent[0].t:0;
  const actualRate=robustWeeklyRate(recent);
  const expectedRate=t.pace.dir*t.realRate;
  const tolerance=t.pace.dir===0?0.15:Math.max(0.12,Math.abs(expectedRate)*0.35);
  const ready=recent.length>=3&&spanDays>=14&&actualRate!=null;
  const mature=recent.length>=4&&spanDays>=21&&actualRate!=null;
  const checkin=recentCheckin(checkins.filter(x=>isoDay(x?.d)<=today&&isoDay(x?.d)>cut),last,10);
  const overFastLoss = ready && actualRate<0 && Math.abs(actualRate)/Math.max(1,ws[ws.length-1].w)>0.01;
  let code='collecting', adjustment=0, blocked=false;
  if(ready){
    const delta=actualRate-expectedRate;
    if(Math.abs(delta)<=tolerance) code='onTrack';
    else if(!mature) code='observe';
    else{
      const raw=(expectedRate-actualRate)*KCAL_PER_KG/7;
      adjustment=Math.sign(raw)*Math.min(150,Math.max(100,Math.round(Math.abs(raw)/50)*50));
      if(adjustment<0&&(t.belowBmr||t.clamped||medicalSafety().blocked)){
        adjustment=0; blocked=true; code='safetyReview';
      }else if(adjustment<0&&!checkin){
        adjustment=0; code='checkinNeeded';
      }else if(adjustment<0&&checkin.adherence<80){
        adjustment=0; code='adherenceReview';
      }else if(adjustment<0&&(checkin.hunger>=4||checkin.energy<=2||checkin.performance<=2)){
        adjustment=0; code='recoveryReview';
      }else code=adjustment>0?'raise':'lower';
    }
  }
  if(planBlock(t)){code='safetyReview';adjustment=0;blocked=true;}
  else if(last!=null && today-last>10){code='stale';adjustment=0;blocked=true;}
  else if(state.settings.correction&&!mature){code='waiting';adjustment=0;blocked=true;}
  return {ws,points,spanDays,actualRate,expectedRate,tolerance,ready,mature,code,adjustment,blocked,checkin,overFastLoss};
}

/* Три близькі за поживністю альтернативи для швидкої клієнтської заміни. */
function swapAlternatives(day,mi,ci,limit=3){
  const current=day?.meals[mi]?.items.find(it=>it.ci===ci);
  if(!current) return [];
  const used=new Set(day.meals.flatMap(m=>m.items.map(it=>it.p.i)));
  const peers=day.meals[mi].items.filter(x=>x.ci!==ci).map(x=>x.p);
  const targetKcal=current.g*current.p.k/100;
  const density=(p,key)=>(+p[key]||0)/Math.max(1,+p.k||0);
  return selectList(current.tpl.cat,current.p.i)
    .filter(p=>(limit>3||culinaryFit(p,day.meals[mi].def.id,peers)) && p.i!==current.p.i && !p.season && !p.manualOnly && (p.i!=='vp12'||state.settings.powder) && p.k>0 && withinLimit(p,current.p.i))
    .map(p=>{
      const [lo,hi]=gramBounds(p);
      let g=Math.min(hi,Math.max(lo,targetKcal/p.k*100));
      if(p.u) g=snapUnitGrams(p,g,lo,hi);
      else { const step = p.k>=300 ? 1 : 5; g = Math.round(g/step)*step; }
      g=Math.min(hi,Math.max(lo,g));
      const delta=g*p.k/100-targetKcal, protein=(g*p.p-current.g*current.p.p)/100;
      const close=Math.abs(delta)<=30 && (!['protein','snackProtein'].includes(current.tpl.cat)||Math.abs(protein)<=5);
      const score=Math.abs(delta)/60+Math.abs(protein)/20+Math.abs(density(p,'p')-density(current.p,'p'))*7
        +Math.abs(density(p,'f')-density(current.p,'f'))*4
        +Math.abs(density(p,'cb')-density(current.p,'cb'))*3
        +(used.has(p.i)?0.18:0)+(p.dish!==current.p.dish?0.08:0)
        +(p.core?-0.06:0)+(p.rare?0.25:0);
      return {p,g,score,delta,protein,close};
     }).filter(x=>limit>3||x.close).sort((a,b)=>Number(b.close)-Number(a.close)||a.score-b.score || a.p.n.localeCompare(b.p.n)).slice(0,limit);
}
function applyClientSwap(mi,ci,prodId){
  if(planBlock() || eatenAt(state.activeDay,mi) || !(state.ui && state.ui.mode==='client') || state.ui.swapsDisabled) return false;
  const day=calcDay(state.activeDay);
  const alt=swapAlternatives(day,mi,ci,PRODUCTS.length).find(x=>x.p.i===prodId);
  const comp=state.days[state.activeDay] && state.days[state.activeDay][mi] && state.days[state.activeDay][mi][ci];
  if(!alt || !comp) return false;
  if(!withinLimit(alt.p,comp.prodId))return false;
  day.meals.forEach((meal,i)=>{
    if(eatenAt(state.activeDay,i)&&!state.eaten[state.activeDay+':'+i])markMeal(state.activeDay,i,true);
  });
  holdOtherMeals(state.activeDay, mi, ci);
  comp.prodId=alt.p.i;
  comp.customG=alt.g;
  return true;
}
function replaceInPlan(di,mi,ci,p,rebalance=false){
  const it=calcDay(di).meals[mi]?.items.find(x=>x.ci===ci);
  if(!p||!it||eatenAt(di,mi)||!productFitsSlot(p,it.tpl.cat)||!withinLimit(p,it.p.i))return false;
  holdOtherMeals(di,mi,rebalance?null:ci);
  const c=it.mc;
  c.prodId=p.i;c.locked=false;c.customG=null;
  delete c.heldG;delete c.heldKey;
  if(!rebalance){
    c.heldG=slotPortionForKcal(p,it.g*it.p.k/100);
    c.heldKey=holdKey(calcTargets());
  }
  return true;
}
function slotPortionForKcal(p, targetKcal){
  const [lo,hi] = gramBounds(p);
  let g = Math.min(hi, Math.max(lo, targetKcal/Math.max(1,p.k)*100));
  if(p.u) g = snapUnitGrams(p, g, lo, hi);
  else { const step = p.k>=300 ? 1 : 5; g = Math.round(g/step)*step; }
  return Math.min(hi, Math.max(lo, g));
}
function recommendedForSlot(day, mi, ci, limit=4){
  const meal = day?.meals[mi];
  const current = meal?.items.find(it=>it.ci===ci);
  if(!current) return [];
  const t = day.targets || calcTargets();
  const mealId = meal.def.id;
  const used = new Set(day.meals.flatMap(m=>m.items.map(it=>it.p.i)));
  const targetKcal = current.g * current.p.k / 100;
  const pGap = (t.prot - day.tot.p) / Math.max(1, t.prot);
  const fGap = (t.fat  - day.tot.f) / Math.max(1, t.fat);
  const cGap = (t.carb - day.tot.c) / Math.max(1, t.carb);
  const fbGap = (t.fib - day.tot.fb) / Math.max(1, t.fib);
  const clientMode = !!(state.ui && state.ui.mode==='client');
  const density = (p, key) => (+p[key]||0)/Math.max(1,+p.k||0);
  const peers=meal.items.filter(x=>x.ci!==ci).map(x=>x.p);
  const scored = selectList(current.tpl.cat, current.p.i)
    .filter(p=>culinaryFit(p,mealId,peers) && p.i!==current.p.i && !p.season && !p.manualOnly && (p.i!=='vp12'||state.settings.powder) && p.k>0 && withinLimit(p,current.p.i))
    .map(p=>{
      const g = slotPortionForKcal(p, targetKcal);
      const q = g/100, cq = current.g/100;
      const dP = p.p*q - current.p.p*cq;
      const dF = p.f*q - current.p.f*cq;
      const dC = p.cb*q - current.p.cb*cq;
      const dFb = (p.fb||0)*q - (current.p.fb||0)*cq;
      const densityDiff = Math.abs(density(p,'p')-density(current.p,'p'))*6
        + Math.abs(density(p,'f')-density(current.p,'f'))*4
        + Math.abs(density(p,'cb')-density(current.p,'cb'))*3;
      let score = clientMode ? densityDiff : 0;
      if(!clientMode){
        score -= (pGap*dP/Math.max(1,t.prot)*8 + fGap*dF/Math.max(1,t.fat)*6 + cGap*dC/Math.max(1,t.carb)*5 + Math.max(0,fbGap)*dFb/Math.max(1,t.fib)*4);
        score += densityDiff * 0.35;
      }
      if(p.cuisine?.group==='bread' && current.p.cuisine?.group==='bread')score-=0.8;
      if(used.has(p.i)) score += 0.28;
      if(mealId==='b' && p.brk) score -= 0.25;
      if(p.oil && (mealId==='b' || mealId==='s1' || mealId==='s2')) score += 0.6;
      if(p.manualOnly) score += 0.25;
      if(p.core) score -= 0.35;
      if(p.rare) score += 0.6;
      if(t.kcal>=3300 && current.tpl.cat==='carb' && p.k>=200) score -= 0.3;

      let reason = 'збалансовано';
      if(p.dish) reason = 'готова страва';
      else if(pGap > 0.04 && dP >= 4) reason = '+білок';
      else if(fGap < -0.04 && dF <= -3) reason = 'менше жиру';
      else if(fbGap > 0.05 && dFb >= 2) reason = '+клітковина';
      else if(t.kcal >= 3300 && p.k >= 250 && current.p.k < 150) reason = 'калорійніше';
      else if(!p.raw && !p.dry && !p.dish) reason = 'без готування';
      return {p, g, reason, score};
    })
    .sort((a,b)=>a.score-b.score || a.p.n.localeCompare(b.p.n));

  const out = scored.slice(0, limit);
  const mainMeal = mealId==='l' || mealId==='d';
  const dishCand = scored.find(x=>x.p.dish && !x.p.rare && !(mainMeal && x.p.brk));
  if(dishCand && limit>=3 && !out.some(x=>x.p.dish)){
    out[out.length-1] = dishCand;
  }
  return out;
}
function genMealForDay(dayIdx, mealIdx){
  if(generationBlockReason()) return false;
  const day = state.days[dayIdx];
  const plan = getPlan();
  const mDef = plan[mealIdx];
  if(!Array.isArray(day) || !mDef || !day[mealIdx] || eatenAt(dayIdx,mealIdx)) return false;
  const t = calcTargets();
  PORTION_SCALE = Math.min(2.3, Math.max(1, t.kcal/2000));
  const weeklyUsage = weeklyUsageExcluding(dayIdx);
  const otherUsage = new Map(weeklyUsage);
  day.forEach((meal, mi)=>{
    if(mi===mealIdx) return;
    for(const comp of meal){
      const p = prodById(comp.prodId);
      if(p && p.maxPerWeek) otherUsage.set(p.i, (otherUsage.get(p.i)||0)+1);
    }
  });
  const prevMeal = day[mealIdx];
  let best = null, bestScore = Infinity;
  for(let i=0; i<35; i++){
    const candMeal = randomMeal(mDef.id,prevMeal);
    const candDay = day.map((m,mi)=>mi===mealIdx ? candMeal : m.map(c=>({...c})));
    if(exceedsWeeklyLimits([candMeal], otherUsage)) continue;
    const built = buildDay(candDay, t);
    const sameCount = candMeal.filter((c,ci)=>prevMeal[ci] && c.prodId===prevMeal[ci].prodId).length;
    const sc = dayScore(built.tot, t) + mealProteinPenalty(built, t) + (sameCount===candMeal.length ? 0.5 : 0);
    if(sc < bestScore){ bestScore = sc; best = candMeal; }
  }
  if(!best) return false;
  state.days[dayIdx][mealIdx] = best;
  enforceWeeklyProductLimits();
  return true;
}
function mealIdeaTip(meal){
  if(!meal || !meal.items.length) return '';
  const items = meal.items;
  if(items.some(it=>it.p.dish && it.p.rc))
    return 'Готову страву зважуйте за загальним виходом; порцію легко взяти із собою.';
  const hasRawProtein = items.some(it=>it.p.raw && (it.p.c==='protein' || it.tpl.cat==='protein'));
  const hasOil = items.some(it=>it.p.oil);
  const hasVeg = items.some(it=>it.p.c==='veg');
  const hasDryCarb = items.some(it=>it.p.dry && it.p.c==='carb');
  if(hasRawProtein && hasOil && hasVeg)
    return 'М’ясо або рибу запечіть чи тушкуйте без жиру, а олією заправте овочі.';
  if(meal.def.id==='b' && items.some(it=>it.p.i==='c04') && items.some(it=>it.p.c==='fruit'))
    return 'Можна приготувати як ліниву вівсянку з вечора або теплий боул із фруктами.';
  if((meal.def.id==='s1' || meal.def.id==='s2') && items.every(it=>!it.p.raw && !it.p.dry))
    return 'Швидкий перекус без готування — зручно взяти на роботу чи в дорогу.';
  if(items.some(it=>it.p.dry && it.p.c==='carb' && it.g>=130))
    return 'Велику порцію крупи зручно розділити на 2 прийоми або обрати компактний об’єм овочів.';
  if(hasRawProtein && hasDryCarb)
    return 'Зважуйте крупу сухою, а м’ясо/рибу сирими — після готування вага змінюється через воду.';
  return '';
}
function goalRecommendations(day, t){
  const list = [];
  const goal = state.profile.goal;
  if(goal==='loss'){
    list.push('Для ситості на дефіциті тримайте білок у кожному основному прийомі й обирайте об’ємніші овочі або цільні фрукти.');
    list.push('Орієнтуйтесь на 7-денний тренд ваги, а не на окреме зважування після солоної їжі чи тренування.');
  }else if(goal==='gain'){
    if(t.kcal>=3300)
      list.push('На високій калорійності легше добирати норму через сухі крупи, пасту, горіхи, сири та 4–5 прийомів їжі, а овочі можна перемкнути у «Компактний» об’єм.');
    else
      list.push('Для підтримки росту м’язів поєднуйте помірний профіцит із прогресією в силових тренуваннях і сном 7–9 годин.');
    list.push('Якщо вага стоїть 2–3 тижні при дотриманні меню ≥90%, підніміть орієнтир на +100–150 ккал або відкалібруйте підтримку.');
  }else{
    list.push('На підтримці чергуйте 2–3 звичні варіанти сніданку та перекусу — це утримує вагу без постійного контролю.');
  }
  if(day && !excludedSet().size && day.tot.fb < t.fib*0.9)
    list.push('Клітковини сьогодні трохи нижче цілі — замініть частину гарніру на гречку, бобові, ягоди чи цільнозерновий хліб.');
  if(state.profile.diet==='vegan')
    list.push('У веганському раціоні комбінуйте бобові з крупами та окремо контролюйте B12, омега-3, йод, залізо й кальцій.');
  else if(state.profile.training>=0.10)
    list.push('У дні тренувань зручно ставити основну частину вуглеводів у прийоми до та після заняття.');
  if((state.settings.sweetPct||0)>0)
    list.push('Слот «Смаколик» уже вписаний у денну норму — плануйте його після основного прийому їжі для кращої ситості.');
  return list.slice(0,4);
}

/* ============ РЕНДЕР ============ */
const fmt = n => Math.round(n).toLocaleString(window.nutriLanguage==='en'?'en-US':'uk-UA');
const isClient = () => state.ui && state.ui.mode==='client';
const num1 = x => (Math.round(x*10)/10).toFixed(1).replace('.',window.nutriLanguage==='en'?'.':',');
/* темп: 0,35 лишається 0,35, а 0,40 стає 0,4 */
const numR = x => x.toFixed(2).replace(/0$/,'').replace('.',window.nutriLanguage==='en'?'.':',');
const num2 = x => x.toFixed(2).replace('.',window.nutriLanguage==='en'?'.':',');
function nutritionHelp(kind,t){
  const tr=(uk,en)=>window.nutriT?nutriT(uk,en):uk;
  const calcLabel=t.adjusted
    ? tr('розрахункової ваги','calculation weight')
    : tr('фактичної ваги','actual body weight');
  if(kind==='kcal') return tr(
    `BMR ${fmt(t.bmr)} ккал — оцінка витрат у спокої. З урахуванням руху й тренувань виходить ≈${fmt(t.tdee)} ккал, а ціль і темп змінюють план до ${fmt(t.kcal)} ккал. Через 2–3 тижні цифру слід звірити з трендом ваги.`,
    `BMR ${fmt(t.bmr)} kcal estimates resting needs. Movement and training bring expenditure to ≈${fmt(t.tdee)} kcal; the goal and selected rate set the plan at ${fmt(t.kcal)} kcal. Recheck it against the weight trend after 2–3 weeks.`);
  if(kind==='protein') return tr(
    `Орієнтир: ${state.settings.proteinPerKg} г/кг × ${num1(t.calcW)} кг ${calcLabel}. Така кількість підтримує ситість, відновлення й збереження м’язів; застосунок додатково не дозволяє білку витіснити жири та вуглеводи.`,
    `Guide: ${state.settings.proteinPerKg} g/kg × ${num1(t.calcW)} kg of ${calcLabel}. This supports satiety, recovery and muscle retention; the app also prevents protein from crowding out fat and carbohydrates.`);
  if(kind==='fat') return tr(
    `Базово ${state.settings.fatPct}% калорійності, але не нижче ${t.fatMin} г: щонайменше 0,6 г/кг розрахункової ваги та не менше 40 г. Це захищає надто низький рівень жирів і засвоєння жиророзчинних вітамінів.`,
    `The starting point is ${state.settings.fatPct}% of calories, but never below ${t.fatMin} g: at least 0.6 g/kg of calculation weight and no less than 40 g. This avoids an excessively low fat intake and supports absorption of fat-soluble vitamins.`);
  if(kind==='carb') return tr(
    `Вуглеводи отримують решту калорій після білка та жирів. Це не жорстка окрема норма: значення допомагає забезпечити енергію, зручні порції й збалансувати меню в межах загальної калорійності.`,
    `Carbohydrates receive the calories left after protein and fat. This is not a separate rigid requirement: it supports energy, practical portions and a balanced menu within the total calorie target.`);
  if(kind==='fiber') return tr(
    `Мінімальний орієнтир — 14 г клітковини на кожні 1000 ккал, округлений до цілих грамів. Він підтримує ситість і роботу травної системи; різко збільшувати клітковину не варто.`,
    `The minimum guide is 14 g of fiber per 1,000 kcal, rounded to whole grams. It supports satiety and digestive function; fiber should not be increased abruptly.`);
  return tr(
    'Білки й вуглеводи дають приблизно 4 ккал на грам, жири — 9 ккал. Смуга показує частку енергії, а не просто співвідношення грамів.',
    'Protein and carbohydrate provide about 4 kcal per gram; fat provides 9 kcal. The bar shows the share of energy, not merely the ratio of grams.');
}
function formulaHelp(t){
  const tr=(uk,en)=>window.nutriT?nutriT(uk,en):uk;
  const pr=sanitizeProfile(), age=calculationAge(pr.age);
  const sexUk=pr.sex==='m' ? '+ 5 (чоловік)' : '− 161 (жінка)';
  const sexEn=pr.sex==='m' ? '+ 5 (male)' : '− 161 (female)';
  const muscUk=pr.muscular ? ' × 1,08 (м’язова статура)' : '';
  const muscEn=pr.muscular ? ' × 1.08 (athletic build)' : '';
  const formulaUk='(10 × '+num1(pr.weight)+' кг + 6,25 × '+fmt(pr.height)+' см − 5 × '+fmt(age)+' років '+sexUk+')'+muscUk+' = '+fmt(t.bmr)+' ккал';
  const formulaEn='(10 × '+num1(pr.weight)+' kg + 6.25 × '+fmt(pr.height)+' cm − 5 × '+fmt(age)+' years '+sexEn+')'+muscEn+' = '+fmt(t.bmr)+' kcal';
  const calUk=t.tdeeCalibrated ? 'За формулою виходить ≈'+fmt(t.estTdee)+' ккал, але у налаштуваннях задана ваша фактична підтримка '+fmt(t.tdee)+' ккал' : 'Далі BMR множиться на коефіцієнт активності '+num2(activityFactor(pr))+' → приблизні добові витрати '+fmt(t.tdee)+' ккал';
  const calEn=t.tdeeCalibrated ? 'The equation estimates ≈'+fmt(t.estTdee)+' kcal, overridden by your calibrated maintenance of '+fmt(t.tdee)+' kcal' : 'BMR is then multiplied by the activity factor '+num2(activityFactor(pr))+' → estimated daily expenditure '+fmt(t.tdee)+' kcal';
  return tr(
    'BMR (Basal Metabolic Rate) — базальний обмін речовин. У застосунку це оцінка енергії, яку організм витрачає у спокої на дихання, кровообіг, роботу органів і підтримання температури. Формула Міффліна–Сан Жеора для цього профілю: '+formulaUk+'. '+calUk+'; потім враховуються ціль і обраний темп → '+fmt(t.kcal)+' ккал. Це розрахункова оцінка, а не окрема ціль харчування чи абсолютна нижня межа.',
    'BMR (Basal Metabolic Rate) estimates the energy your body uses at rest for breathing, circulation, organ function and temperature regulation. The equation for this profile is: '+formulaEn+'. '+calEn+'; the goal and selected rate then set '+fmt(t.kcal)+' kcal. This is a prediction, not a standalone calorie target or an absolute minimum.'
  );
}
function qualityMetricHelp(kind,t,highSweat=false){
  const tr=(uk,en)=>window.nutriT?nutriT(uk,en):uk;
  if(kind==='sodium'&&highSweat) return tr(
    'Загальний орієнтир ВООЗ для дорослих — менше 2000 мг натрію на добу. Під час тривалого навантаження, спеки або рясного потовиділення додаткове відновлення натрію залежить від фактичних втрат поту, тому застосунок не встановлює універсальну підвищену межу.',
    'The general WHO guide for adults is below 2,000 mg sodium per day. During prolonged exercise, heat or heavy sweating, additional replacement depends on actual sweat losses, so the app does not set one universal higher limit.');
  if(kind==='sodium') return tr(
    'Орієнтир ВООЗ для дорослих — менше 2000 мг натрію на добу, що приблизно відповідає 5 г кухонної солі з усіх джерел. Це популяційна межа, а не персональний медичний припис.',
    'The WHO guide for adults is below 2,000 mg sodium per day, roughly equivalent to 5 g of salt from all sources. This is a population guideline, not an individual medical prescription.');
  if(kind==='satfat') return tr(
    `Межа ${fmt(qualityLimits(t).sf)} г відповідає 10% добової енергії. ВООЗ радить не перевищувати цю частку й переважно замінювати насичені жири ненасиченими.`,
    `The ${fmt(qualityLimits(t).sf)} g limit equals 10% of daily energy. WHO recommends not exceeding this share and primarily replacing saturated fat with unsaturated fat.`);
  return tr(
    `Межа ${fmt(qualityLimits(t).sug)} г відповідає 10% добової енергії. Йдеться про додані цукри, мед, сиропи та соки — не про природні цукри у цілих фруктах і звичайному молоці.`,
    `The ${fmt(qualityLimits(t).sug)} g limit equals 10% of daily energy. It refers to added sugars, honey, syrups and juices, not naturally occurring sugars in whole fruit or plain milk.`);
}
function setHelpTooltip(el,text,label){
  if(!el) return;
  el.classList.add('has-tooltip');
  el.tabIndex=0;
  el.dataset.tip=text;
  el.dataset.tipLabel=label||'';
}
function tooltipAttrs(text,label){
  return `tabindex="0" data-tip="${escHtml(text)}" data-tip-label="${escHtml(label||'')}"`;
}
let activeHelpTarget=null;
function helpTooltipNode(){
  let tip=byId('nutritionTooltip');
  if(!tip){
    tip=document.createElement('div');
    tip.id='nutritionTooltip';
    tip.className='nutrition-tooltip';
    tip.setAttribute('role','tooltip');
    tip.hidden=true;
    document.body.appendChild(tip);
  }
  return tip;
}
function positionHelpTooltip(target){
  if(!target||!target.isConnected) return;
  const tip=helpTooltipNode(),pad=10,gap=10;
  const label=target.dataset.tipLabel;
  tip.textContent=(label?label+' — ':'')+(target.dataset.tip||'');
  tip.hidden=false;
  tip.classList.add('is-open');
  const anchor=target.getBoundingClientRect();
  const box=tip.getBoundingClientRect();
  const viewW=document.documentElement.clientWidth,viewH=document.documentElement.clientHeight;
  const spaces={above:anchor.top-gap,below:viewH-anchor.bottom-gap,left:anchor.left-gap,right:viewW-anchor.right-gap};
  const siblings=[...(target.parentElement?.children||[])].filter(el=>el!==target);
  const hasSideNeighbor=side=>siblings.some(el=>{
    const r=el.getBoundingClientRect();
    const sameRow=r.bottom>anchor.top+4&&r.top<anchor.bottom-4;
    return sameRow&&(side==='right'?r.left>=anchor.right-2:r.right<=anchor.left+2);
  });
  let side;
  if(spaces.above>=box.height) side='above';
  else if(spaces.right>=box.width&&!hasSideNeighbor('right')) side='right';
  else if(spaces.left>=box.width&&!hasSideNeighbor('left')) side='left';
  else if(spaces.below>=box.height) side='below';
  else side=spaces.above>=spaces.below?'above':'below';
  let rawTop=anchor.top+anchor.height/2-box.height/2;
  let rawLeft=anchor.left+anchor.width/2-box.width/2;
  if(side==='above') rawTop=anchor.top-gap-box.height;
  if(side==='below') rawTop=anchor.bottom+gap;
  if(side==='right') rawLeft=anchor.right+gap;
  if(side==='left') rawLeft=anchor.left-gap-box.width;
  const top=Math.max(pad,Math.min(rawTop,viewH-box.height-pad));
  const left=Math.max(pad,Math.min(rawLeft,viewW-box.width-pad));
  tip.style.top=`${Math.round(top)}px`;
  tip.style.left=`${Math.round(left)}px`;
  tip.dataset.side=side;
  target.setAttribute('aria-describedby',tip.id);
}
function openHelpTooltip(target){
  if(activeHelpTarget&&activeHelpTarget!==target) activeHelpTarget.removeAttribute('aria-describedby');
  activeHelpTarget=target;
  positionHelpTooltip(target);
}
function closeHelpTooltip(target=null){
  if(target&&target!==activeHelpTarget) return;
  if(activeHelpTarget) activeHelpTarget.removeAttribute('aria-describedby');
  activeHelpTarget=null;
  const tip=byId('nutritionTooltip');
  if(!tip) return;
  tip.classList.remove('is-open');
  tip.hidden=true;
}
document.addEventListener('pointerover',e=>{
  const target=e.target.closest?.('.has-tooltip');
  if(target&&!target.contains(e.relatedTarget)) openHelpTooltip(target);
});
document.addEventListener('pointerout',e=>{
  const target=e.target.closest?.('.has-tooltip');
  if(target&&!target.contains(e.relatedTarget)&&document.activeElement!==target) closeHelpTooltip(target);
});
document.addEventListener('focusin',e=>{if(e.target.matches?.('.has-tooltip')) openHelpTooltip(e.target)});
document.addEventListener('focusout',e=>{if(e.target.matches?.('.has-tooltip')) closeHelpTooltip(e.target)});
document.addEventListener('pointerdown',e=>{if(activeHelpTarget&&!e.target.closest?.('.has-tooltip')) closeHelpTooltip()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeHelpTarget){const target=activeHelpTarget;closeHelpTooltip();target.blur()}});
addEventListener('resize',()=>{if(activeHelpTarget) positionHelpTooltip(activeHelpTarget)});
addEventListener('scroll',()=>{if(activeHelpTarget) closeHelpTooltip()},true);
function applyMode(){
  state.ui.personal=personal&&!state.ui.locked;
  if(wizard)showWizardPage();
  document.body.dataset.personal=String(personal);
  byId('selfPlan').setAttribute('aria-pressed',String(personal));
  storageLabel();
  document.body.setAttribute('data-mode', isClient() ? 'client' : 'pro');
  document.body.setAttribute('data-locked', (isClient() && state.ui.locked) ? 'true' : 'false');
  byId('btnMode').textContent = isClient() ? '⚙️' : '👤';
  byId('btnMode').title = isClient() ? 'Повернутись у режим спеціаліста' : 'Подивитись очима клієнта';
  byId('btnMode').style.display = (isClient() && state.ui.locked) ? 'none' : '';
  byId('unlockRow').style.display = (isClient() && !state.ui.locked) ? '' : 'none';
  const nm = state.profile.name;
  byId('appTitle').textContent = isClient()
    ? (nm ? `Програма харчування — ${nm}` : 'Ваша програма харчування')
    : 'Конструктор програми харчування';
  byId('appLead').textContent = isClient()
    ? 'Норми, меню на тиждень і список покупок. Якщо доступна заміна продукту, застосунок покаже її порцію.'
    : 'Індивідуальний розрахунок калорійності та БЖВ і побудова тижневого меню з гнучкими замінами. Виберіть продукт зі списку, і грами перерахуються автоматично.';
}
function renderTargets(){
  const t = calcTargets();
  if(state.issued)return;
  const medBlocked = !!planBlock(t);
  byId('step2').querySelector('.result').hidden=medBlocked;
  const helpLabel=window.nutriT?nutriT('Чому така норма?','Why this target?'):'Чому така норма?';
  setHelpTooltip(byId('tKcal2').closest('.tile'),nutritionHelp('kcal',t),helpLabel);
  setHelpTooltip(byId('tProt').closest('.tile'),nutritionHelp('protein',t),helpLabel);
  setHelpTooltip(byId('tFat').closest('.tile'),nutritionHelp('fat',t),helpLabel);
  setHelpTooltip(byId('tCarb').closest('.tile'),nutritionHelp('carb',t),helpLabel);
  setHelpTooltip(byId('tFib').closest('.tile'),nutritionHelp('fiber',t),helpLabel);
  setHelpTooltip(byId('sBar').closest('.split'),nutritionHelp('split',t),
    window.nutriT?nutriT('Як читати розподіл?','How to read this distribution?'):'Як читати розподіл?');
  renderBmi(t);
  const af = activityFactor(state.profile);
  const ctEl = byId('sCustomTdee');
  if(ctEl) ctEl.placeholder = `${window.nutriT ? nutriT('Авто','Auto') : 'Авто'} (≈ ${fmt(t.estTdee)} ${window.nutriT ? nutriT('ккал','kcal') : 'ккал'})`;
  byId('actNote').innerHTML =
    `Коефіцієнт активності: <b>${af.toFixed(2).replace('.',window.nutriLanguage==='en'?'.':',')}</b> (діапазон 1,25–2,10) — рух протягом дня і тренування рахуються окремо` +
    `${state.profile.muscular?', з +8% поправкою на виражену м’язову масу':''}. ` +
    `<span style="color:var(--muted)">Якщо ви вже знаєте свою реальну підтримку з досвіду, її можна вказати в «Налаштуйте план під себе», або через 2–3 тижні відкалібрувати за трендом ваги в розділі «Прогрес».</span>`;
  if(medBlocked){
    for(const id of ['tKcal','tKcal2','tProt','tFat','tCarb','tFib']) byId(id).textContent = '—';
    for(const id of ['tKcalSub','tProtSub','tFatSub','tCarbSub','tFibSub','sBar','sLegend','tForecast','tWater','tFormulaNote'])
      byId(id).innerHTML = '';
    byId('tExpl').textContent = 'Розрахунок денної норми призупинено до консультації з лікарем або профільним дієтологом.';
    byId('lowKcalWarn').style.display = 'none';
    byId('macroWarn').style.display = 'none';
    return;
  }
  byId('tKcal').textContent = fmt(t.kcal);
  byId('tKcal2').textContent = fmt(t.kcal);
  byId('tKcalSub').textContent = `BMR ${fmt(t.bmr)} · Витрати ${fmt(t.tdee)} ккал`;
  /* пояснення людською мовою */
  const diff = t.kcal - t.tdee;
  const explByGoal = {
    loss:  `Це на ${fmt(Math.abs(diff))} ккал менше за ваші добові витрати — темп, за якого вага знижується поступово, за умови відповідності розрахункових витрат фактичним.`,
    gain:  `Це на ${fmt(Math.abs(diff))} ккал більше за ваші добові витрати — орієнтовний профіцит для набору маси.`
  };
  byId('tExpl').textContent = state.profile.goal==='maintain'
    ? say('Орієнтир для підтримки ваги. Перевіряйте його за динамікою замірів.','Maintenance estimate. Check it against your weight trend.')
    : explByGoal[state.profile.goal];
  if(state.settings.offset)byId('tExpl').textContent+=say(' Поправка до плану ',' Plan adjustment ')+(state.settings.offset>0?'+':'')+state.settings.offset+say(' ккал.',' kcal.');
  byId('tWater').innerHTML = waterHtml(state.profile.weight);
  byId('tForecast').innerHTML = forecastHtml(t);
  renderMacroWarn(t);
  /* розподіл калорій між нутрієнтами — стовпчик частин цілого */
  const parts = [
    {k:'Білки',    kcal:t.prot*4, g:t.prot, col:'var(--s-prot)'},
    {k:'Жири',     kcal:t.fat*9,  g:t.fat,  col:'var(--s-fat)'},
    {k:'Вуглеводи',kcal:t.carb*4, g:t.carb, col:'var(--s-carb)'}
  ];
  const sum = parts.reduce((a,p)=>a+p.kcal,0) || 1;
  byId('sBar').innerHTML = parts.map(p=>{
    const pc = p.kcal/sum*100;
    /* підпис усередині — лише якщо сегмент достатньо широкий */
    return `<div style="flex:${pc};background:${p.col}" title="${p.k}: ${Math.round(pc)}%">${pc>=12?Math.round(pc)+'%':''}</div>`;
  }).join('');
  byId('sLegend').innerHTML = parts.map(p=>
    `<span class="sitem"><i style="background:${p.col}"></i><span class="skey">${p.k}</span><b>${p.g} г</b></span>`).join('');
  byId('tProt').textContent = t.prot+' г';
  byId('tProtSub').textContent = `${fmt(t.prot*4)} ккал · ${Math.round(t.prot*4/t.kcal*100)}%`;
  byId('tFat').textContent = t.fat+' г';
  byId('tFatSub').textContent = `${fmt(t.fat*9)} ккал · ${Math.round(t.fat*9/t.kcal*100)}%`;
  byId('tCarb').textContent = t.carb+' г';
  byId('tCarbSub').textContent = `${fmt(t.carb*4)} ккал · ${Math.round(t.carb*4/t.kcal*100)}%`;
  byId('tFib').textContent = t.fib+' г';
  byId('tFibSub').textContent = 'мінімум на день · 14 г / 1000 ккал';
  const pc = Math.round(Math.abs(t.kcal-t.tdee)/Math.max(1,t.tdee)*100);
  const goals = {loss:`дефіцит ${pc}%`, maintain:'підтримка', gain:`профіцит ${pc}%`};
  byId('tFormulaNote').textContent =
    `Формула Міффліна–Сан Жеора${state.profile.muscular?say(' (+8% - припущення застосунку)',' (+8% app assumption)'):''} · активність ${num2(activityFactor(state.profile))}` +
    (t.tdeeCalibrated ? ` · підтримка відкалібрована: ${fmt(t.tdee)} ккал` : '') +
    ` · ціль: ${goals[state.profile.goal]}` +
    ` · білок ${state.settings.proteinPerKg} г/кг${t.adjusted?' розрахункової ваги':''} · жири ${state.settings.fatPct}%` +
    ` · клітковина ${t.fib} г` +
    (state.settings.sweetPct ? ` · смаколики ${state.settings.sweetPct}%` : '');
  setHelpTooltip(byId('tFormulaNote'),formulaHelp(t),
    window.nutriT?nutriT('Як працюють формула та BMR?','How do the formula and BMR work?'):'Як працюють формула та BMR?');
  byId('lowKcalWarn').style.display = t.clamped ? '' : 'none';
}

/* ІМТ, талія до зросту та розрахункова вага — чипи під анкетою */
function renderBmi(t){
  const pr = state.profile, b = t.bmi;
  /* Поки зріст чи вага не введені, ІМТ рахувався б з чужих цифр, тому не показуємо його. */
  if(pr.blank?.some(k=>k==='height'||k==='weight')){ byId('bmiRow').innerHTML=`<span class="chip">ІМТ <b>—</b> ${say('з’явиться після зросту й ваги','appears after height and weight')}</span>`; return; }
  const muscularHigh = !!pr.muscular && b>=25;
  const cls = muscularHigh ? '' : (b<18.5||b>=30 ? ' bad' : (b>=25 ? ' warn' : ''));
  let html = `<span class="chip${cls}">ІМТ <b>${num1(b)}</b> ${bmiLabel(b,pr)}</span>`;
  const wr = waistRisk(pr);
  if(wr) html += `<span class="chip${wr.lvl===2?' bad':wr.lvl===1?' warn':''}">Талія <b>${pr.waist} см</b> · до зросту <b>${num2(wr.ratio)}</b> — ${wr.txt}</span>`;
  if(pr.muscular) html += `<span class="chip ok">М’язова статура <b>врахована</b></span>`;
  if(t.adjusted) html += `<span class="chip" title="Норми білка та жирів рахуються на скориговану вагу. Для атлетичної статури враховується більша частка перевищення, але не вся фактична вага.">Розрахункова вага <b>${num1(t.calcW)} кг</b></span>`;
  if(muscularHigh){
    html += `<div class="bmi-note">ІМТ не розрізняє м’язи та жир, тому ярлик надлишкової ваги не застосовується. Білок і жири рахуються зі скоригованої ваги з більшою поправкою на м’язову масу. ${wr&&wr.lvl>0?'Водночас співвідношення талії до зросту вище 0,5 — оцініть склад тіла та кардіометаболічні фактори окремо.':'Для контролю орієнтуйтесь на талію відносно зросту та, за можливості, вимір складу тіла.'}</div>`;
  }else if(b>=25){
    html += `<div class="bmi-note">ІМТ — скринінговий показник, а не діагноз: він не відрізняє жир від м’язів. Інтерпретуйте його разом із талією відносно зросту, анамнезом і, за можливості, складом тіла.</div>`;
  }
  byId('bmiRow').innerHTML = html;
}
/* прогноз ваги за поточного темпу */
function forecastHtml(t){
  if(!t.pace.dir || t.conflict) return '';
  const w = state.profile.weight;
  const pctBW = t.realRate/Math.max(1,w)*100;
  const pts = [4,8,12].map(k=>{ const x=forecastRange(t,k);
    return `<b>${k} тиж.</b> ${num1(x.lo)}–${num1(x.hi)} кг`; }).join(' · ');
  const req = Math.round(t.pace.rate*10)/10, got = Math.round(t.realRate*10)/10;
  let warn = '';
  if(pctBW > 1) warn = `<br><span class="risky">Темп понад 1% маси тіла на тиждень — високий ризик втрати м'язів. Клінічний коридор: 0,5–1%.</span>`;
  else if(t.pace.dir<0 && t.pace.deficitCapped) warn = `<br><span class="risky">Дефіцит обмежено 25% добових витрат; заданий швидший темп не використано.</span>`;
  else if(t.pace.rateCapped) warn = `<br><span class="risky">Темп обмежено 1% поточної маси тіла на тиждень.</span>`;
  else if(t.clamped && got < req-0.02) warn = `<br><span class="risky">Фактичний темп нижчий за заданий: калорійність підняли до безпечного мінімуму.</span>`;
  return say('Розрахунковий темп ','Estimated rate ')+'<b>'+numR(t.realRate)+say(' кг/тиждень',' kg/week')+'</b> ('+num1(pctBW)+'%). '+pts+
    say('. Діапазон враховує коливання води (±1 кг) і похибку оцінки витрат (≈±150 ккал/день), тож це орієнтир, а не обіцянка.','. The range allows for water swings (±1 kg) and error in the expenditure estimate (≈±150 kcal/day), so it is a guide, not a promise.')+warn;
}
/* попередження про межі БЖВ */
function renderMacroWarn(t){
  const box = byId('macroWarn'), msgs = [];
  if(t.fatLifted) msgs.push(`Жири підняті до <b>${t.fat} г</b> — застосована нижня межа плану (${t.fatMin} г). Повзунок «жири, %» тут уже не діє.`);
  if(t.protTrimmed) msgs.push(`Білок зменшено до <b>${t.prot} г</b>, щоб лишити місце вуглеводам: за такої калорійності задана норма білка не поміщається.`);
  if(t.proteinCapped) msgs.push(`Білок обмежено до <b>${t.prot} г</b> (не більше 35% енергії), щоб надмірна норма не витіснила жири та вуглеводи.`);
  const sweetKcal = t.kcal*(state.settings.sweetPct||0)/100;
  if((state.settings.sweetPct||0) > 10)
    msgs.push(`Смаколики — <b>${fmt(sweetKcal)} ккал</b> (${state.settings.sweetPct}% раціону). ВООЗ радить тримати вільні цукри нижче 10% енергії; вище 10% тримайте слот на фруктах, чорному шоколаді чи горіхах, а не на цукерках.`);
  if(t.fib >= 35) msgs.push(`Норма клітковини <b>${t.fib} г</b> — нарощуйте її поступово (по 5 г на тиждень) і збільшуйте воду, інакше буде здуття.`);
  box.innerHTML = msgs.map(m=>`<div>${m}</div>`).join('<div style="height:7px"></div>');
  box.style.display = msgs.length ? '' : 'none';
}

function renderSafety(t){
  const med = medicalSafety();
  const box = byId('safetyWarn'), msgs = [];
  if(t.conflict&&!med.blocked)msgs.push(planBlock(t));
  if(med.blocked)
    msgs.push(`<b>Автоматичне складання призупинено.</b> Позначено: ${med.labels.join(', ')}. Для такого профілю потрібне індивідуальне погодження з лікарем або профільним дієтологом.`);
  if(!med.blocked && t.belowBmr && state.profile.goal==='loss')
    msgs.push(`Розрахована калорійність нижча за оцінений BMR (${fmt(t.bmr)} ккал). BMR не використовується як жорстка межа, але це сигнал переглянути активність, заданий темп і переносимість раціону.`);
  if(t.pace.rateCapped || t.pace.deficitCapped)
    msgs.push(`Запитаний темп схуднення автоматично зменшено: діють межі до 1% маси тіла на тиждень і до 25% добових витрат.`);
  box.innerHTML = msgs.map(m=>`<div>${m}</div>`).join('<div style="height:7px"></div>');
  box.className = 'notice'+(med.blocked?' critical':'');
  box.style.display = msgs.length ? '' : 'none';

  const pools = menuPoolReport(), pbox = byId('poolWarn'), pmsgs = [];
  if(pools.empty.length)
    pmsgs.push(`<b>Меню не генерується:</b> немає дозволених продуктів у категоріях ${pools.empty.join(', ')}. Виключення не будуть обійдені автоматично.`);
  if(pools.limited.length)
    pmsgs.push(`Мало варіантів для ротації: ${pools.limited.map(x=>x.label+' — '+x.n).join('; ')}.`);
  if(state.profile.diet==='vegan')
    pmsgs.push('Веганський профіль використовує лише явно позначені рослинні продукти. Окремо перевірте B12, кальцій, йод, залізо, цинк та омега-3: цей конструктор не підтверджує їх повне покриття.');
  pbox.innerHTML = pmsgs.map(m=>`<div>${m}</div>`).join('<div style="height:7px"></div>');
  pbox.className = 'notice'+(pools.empty.length?' critical':'');
  pbox.style.display = pmsgs.length ? '' : 'none';

  const blocked = !!generationBlockReason();
  for(const id of ['btnGenDay','btnGenWeek','btnCopyDay','btnAutoFit','btnShareClient']){
    const el=byId(id); if(!el) continue;
    el.disabled = blocked;
    el.title = blocked ? generationBlockReason() : '';
  }
}

function renderDayTabs(){
  /* У режимі «Для себе» тиждень іде від сьогодні: під днем, що вже минув, стоїть дата наступного тижня. */
  const slot = typeof window.dishSlotDay==='function' ? window.dishSlotDay : ()=>null;
  byId('dayTabs').innerHTML = DAY_SHORT.map((d,i)=>{
    const day=slot(i), date=day==null?'':new Date(day*86400000).getUTCDate();
    return `<button type="button" data-d="${i}" class="${i===state.activeDay?'on':''}"${date?` data-date="${date}"`:''}>${d}</button>`;
  }).join('');
}

function macroRow(kind,name,colorVar,got,target,unit,plain,t,tot){
  const pct = target>0 ? Math.min(130, got/target*100) : 0;
  const d = devPct(got,target), a = Math.abs(d);
  const st = tot ? nutrientState(kind,tot,t) : null;
  const cls = plain ? '' : st ? (st.cls==='bad' ? 'off' : st.cls==='warn' ? 'near' : '')
                            : (a>10 ? 'off' : (a>5 ? 'near' : ''));
  const mark = (!plain && a>5 && cls) ? ` <b>${devText(d)}</b>` : '';
  const help=nutritionHelp(kind,t); return `<div class="m-row ${cls} has-tooltip" ${tooltipAttrs(help,name)}>
    <div class="m-ring" style="--m-pct:${Math.min(100,pct)};--m-color:var(${colorVar})">
      <div class="m-center"><strong>${fmt(got)}</strong><span>${unit}</span></div>
    </div>
    <div class="m-meta">
      <div class="m-name"><span class="dot" style="width:9px;height:9px;border-radius:50%;background:var(${colorVar})"></span>${name}</div>
      <div class="m-val">ціль ${fmt(target)} ${unit}${mark}</div>
    </div>
  </div>`;
}

function qualitySummary(tot,t,coverage){
  const lim=qualityLimits(t);
  const highSweat=state.settings.sodiumContext==='highSweat';
  const rows=[
    {key:'na',kind:'sodium',name:highSweat?'Натрій у меню':'Натрій',got:tot.na,max:highSweat?null:lim.na,unit:'мг'},
    {key:'sf',kind:'satfat',name:'Насичені жири',got:tot.sf,max:lim.sf,unit:'г'},
    {key:'sug',kind:'sugar',name:'Вільні цукри',got:tot.sug,max:lim.sug,unit:'г'}
  ];
  const cards=rows.map(x=>{
    const help=qualityMetricHelp(x.kind,t,highSweat);
    const label=window.nutriLanguage==='en' ? 'Estimated portions' : 'Порцій з оціненим значенням';
    const estimated=coverage.rows ? `<div class="hint">${label} · ${coverage[x.key]} / ${coverage.rows}</div>` : '';
    if(x.max==null) return `<div class="quality-item ok has-tooltip" ${tooltipAttrs(help,x.name)}>
      <div class="qh"><span>${x.name}</span><span class="qv">≈ ${fmt(x.got)} ${x.unit}</span></div>
      <div class="hint" style="margin-top:7px">Базовий раціон + індивідуальне відновлення під час тривалого навантаження</div>
      ${estimated}
    </div>`;
    const pct=x.got/Math.max(1,x.max)*100;
    const cls=pct>100?'bad':pct>80?'warn':'ok';
    return `<div class="quality-item ${cls} has-tooltip" ${tooltipAttrs(help,x.name)}>
      <div class="qh"><span>${x.name}</span><span class="qv">≈ ${fmt(x.got)} / ${fmt(x.max)} ${x.unit}</span></div>
      <div class="qbar"><div class="qfill" style="width:${Math.min(100,pct)}%"></div></div>
      ${estimated}
    </div>`;
  }).join('');
  return `<details class="quality pro-only">
    <summary>Детальна оцінка якості раціону</summary>
    <div class="quality-head"><b>Орієнтовний світлофор якості</b><span>${highSweat
      ?'Для тривалого навантаження натрій оцінюється окремо за втратами поту'
      :'ВООЗ: натрій &lt; 2000 мг, насичені жири й вільні цукри &lt; 10% енергії'}</span></div>
    <div class="quality-grid">${cards}</div>
    <div class="hint" style="margin-top:7px">Довідкова оцінка: склад конкретного бренду та кількість доданої під час готування солі можуть відрізнятися.</div>
  </details>`;
}

function balanceHints(tot, t){
  const items = [
    {
      kind:'protein', name:'Білки', got:tot.p, target:t.prot, unit:'г', highLabel:'з запасом',
      low:'Білку ще не вистачає для ситості й відновлення. Додай курку, рибу, яйця, сир або грецький йогурт.',
      high:'Білка понад ~2,2 г/кг: більше вже не додає користі для м’язів. Якщо калорії тиснуть, зменш м’ясо, сир або порцію протеїнового продукту.',
      ok:'Білкова опора дня зібрана добре.'
    },
    {
      kind:'fat', name:'Жири', got:tot.f, target:t.fat, unit:'г',
      low:'Жирів малувато для гормонів і засвоєння вітамінів. Додай 5–10 г олії, горіхів, авокадо або жирної риби.',
      high:'Жири дають понад 35% калорій дня. Зменш олію, горіхи, сир, майонез або жирніше м’ясо.',
      ok:'Жири в безпечному коридорі (20–35% калорій).'
    },
    {
      kind:'carb', name:'Вуглеводи', got:tot.c, target:t.carb, unit:'г',
      low:'Вуглеводів малувато для енергії. Додай крупу, картоплю, хліб, фрукти або трохи збільш гарнір.',
      high:'Вуглеводи вийшли вперед. Підріж гарнір, хліб, солодке або обери менш вуглеводний перекус.',
      ok:'Енергія дня зібрана рівно.'
    },
    {
      kind:'fiber', name:'Клітковина', got:tot.fb, target:t.fib, unit:'г',
      low:'Клітковини бракує для ситості й травлення. Додай овочі, ягоди, бобові або цільнозерновий продукт.',
      high:'Клітковини достатньо. Якщо є здуття, піднімай її поступово й не забувай про воду.',
      ok:'Клітковина закриває мінімум дня.'
    }
  ];
  const states = items.map(x=>nutrientState(x.kind, tot, t));
  const cards = items.map((x,i)=>{
    const st = states[i], cls = st.cls;
    const d = x.got - x.target;
    const diff = Math.abs(d)<0.05 ? `0 ${x.unit}` : `${d>0?'+':'−'}${fmt(Math.abs(d))} ${x.unit}`;
    const action = cls==='ok' ? (x.kind==='fiber' && x.got>=x.target*1.5 ? x.high : x.ok) : (st.dir==='low' ? x.low : x.high);
    const label = cls==='ok' ? 'в нормі' : (st.dir==='low' ? 'бракує' : (x.highLabel||'надлишок'));
    return `<div class="bal ${cls}">
      <div class="bn"><span>${x.name}: ${label}</span><span class="bd">${diff}</span></div>
      <div class="ba">${action}</div>
    </div>`;
  }).join('');
  const title = states.some(x=>x.cls==='bad') ? 'Є що підкрутити, але день легко врівноважити'
              : states.some(x=>x.cls==='warn') ? 'День майже зібраний, залишились дрібні штрихи'
              : 'Баланс дня тримається красиво';
  return `<div class="balance">
    <div class="bt"><b>Підказки балансу</b><span>${title}</span></div>
    <div class="bal-list">${cards}</div>
  </div>`;
}

/* підсумковий бейдж дивиться на ВСІ чотири цілі, а не лише на калорії */
function devBadge(tot, t){
  const worst=balanceStatus(tot,t);
  if(worst.cls==='ok')   return `<span class="badge ok">✓ Калорії та БЖВ у нормі</span>`;
  if(worst.cls==='warn') return `<span class="badge warn">△ Невелике відхилення: ${worst.n} ${devText(worst.d)}</span>`;
  return `<span class="badge bad">✕ Значне відхилення: ${worst.n} ${devText(worst.d)}</span>`;
}

// Diary entries are snapshots in grams. The percentage applies only to actual intake.
function actualDay(di){
  const out={k:0,p:0,f:0,c:0,count:0};
  if(state.week!==monday())return out;
  function add(id,grams){
    const p=prodById(id);
    if(!p)return;
    out.k+=grams*p.k/100;out.p+=grams*p.p/100;
    out.f+=grams*p.f/100;out.c+=grams*p.cb/100;
    out.count++;
  }
  for(const [key,meal] of Object.entries(state.eaten)){
    if(!key.startsWith(di+':')||!state.done[key])continue;
    for(const it of meal)add(it.prodId,it.customG*(state.percent[key]||100)/100);
  }
  for(const x of state.extras)if(x.di===di)add(x.id,x.g);
  return out;
}
function diaryFoods(){
  const ex=excludedSet();
  return PRODUCTS.filter(p=>!p.season && dietAllows(p) && foodAllowed(p,ex));
}
function addExtra(di,id,g){
  if(planBlock()||!Number.isInteger(di)||di<0||di>6||!Number.isInteger(g)||g<1||g>3000||
     !diaryFoods().some(p=>p.i===id))return false;
  rollWeek();
  if(state.extras.length>=500)return false;
  state.extras.push({di,id,g});
  return true;
}
function diaryWeek(){
  return typeof dishPlanner!=='undefined'&&dishPlanner.activeMode()?dishPlanner.diary():state.days.map((_,di)=>({plan:calcDay(di).tot,actual:actualDay(di)}));
}
function intakeMetrics(){
  return [['k',say('Ккал','kcal'),'--accent'],['p',say('Білки','Protein'),'--s-prot'],
    ['f',say('Жири','Fat'),'--s-fat'],['c',say('Вуглеводи','Carbs'),'--s-carb']];
}
function intakeHtml(day){
  const actual=actualDay(state.activeDay);
  const nutrients=intakeMetrics().map(([k,label,color])=>{
    const plan=day.tot[k];
    return `<div style="--nutrient:var(${color})"><span>${label}</span><strong>${fmt(actual[k])} <small>/ ${fmt(plan)}${k==='k'?'':say(' г',' g')}</small></strong>
      <progress max="${Math.max(plan,1)}" value="${Math.min(plan,actual[k])}" aria-label="${label}"></progress></div>`;
  }).join('');
  const remaining=day.tot.k-actual.k;
  return `<div class="intake">${nutrients}</div><div class="hint">${remaining>=0?say('Залишилось за планом ','Remaining '):say('Понад план ','Over plan ')}${fmt(Math.abs(remaining))} ${say('ккал','kcal')}</div>`;
}
function weeklyIntakeHtml(){
  const rows=diaryWeek();
  const metrics=intakeMetrics();
  const cells=(plan,actual)=>metrics.map(([k])=>`<td>${fmt(plan[k])} / <b>${actual.count?fmt(actual[k]):'—'}</b></td>`).join('');
  const sum=key=>rows.reduce((s,r)=>{
    for(const k of ['k','p','f','c','count'])s[k]+=(r[key][k]||0);
    return s;
  },{k:0,p:0,f:0,c:0,count:0});
  return `<p class="hint">${say('Поточний тиждень. Риска означає, що записів немає. БЖВ у грамах.','Current week. A dash means no entries. Macros in grams.')}</p>
    <div class="week-scroll"><table><thead><tr><th>${say('День','Day')}</th>${metrics.map(([,name])=>'<th>'+name+'</th>').join('')}</tr></thead>
    <tbody>${rows.map((r,i)=>`<tr><th>${DAY_SHORT[i]}</th>${cells(r.plan,r.actual)}</tr>`).join('')}</tbody>
    <tfoot><tr><th>Σ</th>${cells(sum('plan'),sum('actual'))}</tr></tfoot></table></div>`;
}
function renderDiary(){
  const di=state.activeDay;
  byId('extraList').innerHTML=state.extras.map(({di:d,id,g},i)=>{
    const p=prodById(id);
    return d!==di||!p?'':`<div>${escHtml(pickerProductName(p))} · ${g} ${portionUnit(p)} · ${fmt(p.k*g/100)} ${say('ккал','kcal')}
      <button class="btn" type="button" data-remove-extra="${i}">${say('Видалити','Remove')}</button></div>`;
  }).join('');
  byId('intakeWeek').innerHTML=weeklyIntakeHtml();
  if(byId('extraBox').open)fillDiaryFoods();
  if(byId('coachReport').open)byId('reportText').value=reportText();
}
function foodSearchKey(input){
  return String(input??'').normalize('NFKC').toLocaleLowerCase().replace(/['’ʼ]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const FOOD_SEARCH_ALIASES={
  f13:'сир сиру твердий сир cheese hard cheese',p20:'сир творог домашній сир сиру сиром кисломолочний сир',p21:'сир творог домашній сир сиру',
  p18:'яйце яйцем яйцем варене варені яйця яйця омлет',p01:'курка курки курочкою куряче філе chicken breast',p07:'курка курки куряче',
  p48:'ковбаса ковбасні вироби сосиска',c02:'рис білий рис сухий',c01:'гречка крупа суха',
  rice:'варений рис рис варений готовий рис cooked rice',buck:'варена гречка гречка варена готова гречка cooked buckwheat'
};
function foodSearchRank(p,raw,label){
  const q=foodSearchKey(raw);
  if(!q)return 0;
  const parts=q.split(' '), n=foodSearchKey(p.n), l=foodSearchKey(label), aliases=foodSearchKey(FOOD_SEARCH_ALIASES[p.i]);
  const terms=(n+' '+l+' '+aliases).split(' ');
  if(!parts.every(x=>terms.some(y=>y.includes(x))))return -1;
  const matches=parts.reduce((sum,x)=>sum+(terms.includes(x)?8:terms.some(y=>y.startsWith(x))?2:0),0);
  let score=matches+(n===q||l===q?35:n.startsWith(q+' ')?13:0)+(!p.dish?18:0);
  if(aliases.split(' ').includes(q))score+=9;
  if(q==='сир'&&p.i==='f13')score+=35;
  if(q==='яйце'&&p.i==='p18')score+=35;
  if(q==='курка'&&p.i==='p01')score+=30;
  if(q==='ковбаса'&&p.i==='p48')score-=25;
  return score;
}
function fillDiaryFoods(){
  const sel=byId('extraFood'),saved=sel.value;
  const q=byId('extraSearch').value;
  sel.innerHTML=diaryFoods().map(p=>({p,n:foodSearchRank(p,q,pickerProductName(p))}))
    .filter(x=>x.n>=0).sort((a,b)=>b.n-a.n||pickerProductName(a.p).localeCompare(pickerProductName(b.p)))
    .map(({p})=>`<option value="${p.i}">${escHtml(pickerProductName(p))} · ${portionUnit(p)}</option>`).join('');
  if([...sel.options].some(o=>o.value===saved))sel.value=saved;
}
function dishName(m){
  const dish=m.items.find(it=>it.p.dish);
  if(dish)return pickerProductName(dish.p);
  const names=m.items.slice(0,2).map(it=>pickerProductName(it.p).split(' (')[0]);
  if(m.def.id==='b'&&m.items[0]?.p.i==='c04'&&m.items[1]?.p.cuisine?.group==='creamy')
    return say('Вівсяна каша з фруктами','Oatmeal with fruit');
  if(m.def.id==='b'&&['c13','c25','c26'].includes(m.items[0]?.p.i)&&m.items[1]?.p.i==='p18')
    return say('Тости з яйцями','Egg toast');
  if(['l','d'].includes(m.def.id)&&m.items.length>=2){
    const withProtein={
      p01:'куркою',p02:'індичкою',p03:'яловичиною',p04:'телятиною',p05:'свининою',
      p07:'куркою',p09:'хеком',p10:'минтаєм',p11:'тріскою',p12:'судаком',p13:'лососем',
      p14:'скумбрією',p15:'тунцем',p18:'яйцями',p24:'коропом',p37:'куркою',
      vp07:'сочевицею',vp08:'нутом',vp09:'квасолею',vp11:'хумусом',vp13:'тофу',
      p43:'тилапією',p44:'фореллю',p45:'креветками',p46:'кальмарами',p47:'кроликом'
    }[m.items[0].p.i];
    if(withProtein)return say(names[1]+' з '+withProtein,names[1]+' with '+names[0]);
  }
  if(m.items[0]?.p.cuisine?.group==='creamy'&&m.items[1]?.p.c==='fruit')
    return names[0]+say(' з фруктами',' with fruit');
  return names.join(' + ');
}


const foldedMeals=new Set();
function mealDone(di, mi){ return eatenAt(di,mi); }
function renderDay(){
  if(typeof dishPlanner!=='undefined'){
    dishPlanner.render();
    if(dishPlanner.activeMode()){
      const note=byId('clientNote');
      note.style.display=state.ui.locked&&state.note?'':'none';
      note.textContent=state.ui.locked?state.note:'';
      byId('diary').hidden=true;
      return;
    }
  }
  const d = calcDay(state.activeDay);
  const t = d.targets;
  const cl = isClient();
  const reason=planBlock(t);
  renderReview();
  byId('diary').hidden=!cl||!!reason;
  if(cl&&!reason)renderDiary();
  if(reason){
    for(const id of ['dailyBrief','daySummary','mealsWrap','autoFitMsg','clientNote','printView'])byId(id).innerHTML='';
    byId('dailyBrief').textContent=cl?reason:'';
    saveLocal();return;
  }
  const next=d.meals.findIndex((m,mi)=>!mealDone(state.activeDay,mi));
  const nextLabel=next<0?say('День завершено','Day complete'):say('Далі · ','Next · ')+(window.nutriLanguage==='en'?window.NUTRI_EN?.[d.meals[next].def.name]||d.meals[next].def.name:d.meals[next].def.name)+' '+escHtml(mealTimes()[next]||'');
  byId('dailyBrief').innerHTML=cl?'<b>'+nextLabel+'</b>':'';
  const doneN = d.meals.filter((_,mi)=>mealDone(state.activeDay,mi)).length;
  byId('legacySwapStatus').hidden=!(cl && state.ui.swapsDisabled);
  byId('clientNote').style.display = (cl && state.note) ? '' : 'none';
  byId('clientNote').className = 'notice cnote';
  if(cl && state.note) byId('clientNote').textContent = state.note;

  const recs = cl || excludedSet().size ? [] : goalRecommendations(d, t);
  const recHtml = recs.length ? `<details class="rec-details"><summary>💡 Рекомендації під вашу ціль та меню</summary><ul>${recs.map(r=>`<li>${escHtml(r)}</li>`).join('')}</ul></details>` : '';

  byId('daySummary').innerHTML = cl?`<div class="actual-title"><strong>${DAY_NAMES[state.activeDay]}</strong> · ${say('З’їдено / план','Eaten / plan')} · ${doneN}/${d.meals.length}</div>${intakeHtml(d)}`:`
    <div class="top">
      <span class="kcal">${fmt(d.tot.k)} ккал</span>
      <span class="target">ціль ${fmt(t.kcal)} ккал · ${DAY_NAMES[state.activeDay]}</span>
      ${devBadge(d.tot,t)}
    </div>
    <div class="macros">
      ${macroRow('protein','Білки','--s-prot',d.tot.p,t.prot,'г',cl,t,d.tot)}
      ${macroRow('fat','Жири','--s-fat',d.tot.f,t.fat,'г',cl,t,d.tot)}
      ${macroRow('carb','Вуглеводи','--s-carb',d.tot.c,t.carb,'г',cl,t,d.tot)}
      ${macroRow('fiber','Клітковина','--s-fib',d.tot.fb,t.fib,'г',cl,t,d.tot)}
    </div>
    <details class="day-details"><summary>${say('Баланс і рекомендації','Balance and recommendations')}</summary>
    ${qualitySummary(d.tot,t,d.qualityCoverage)}
    ${excludedSet().size ? '' : balanceHints(d.tot, t)}
    ${recHtml}
    <div class="hint" style="margin-top:9px">Білок за прийомами: ${
      d.meals.map(m=>fmt(m.tot.p)).join(' / ')} г — для синтезу м'язового білка основні
      прийоми бажано наповнювати на 20–40 г (≈0,25–0,4 г/кг).</div></details>`;
  const fitBox = byId('autoFitMsg'), fitMsg = state.ui && state.ui.autoFitMsg;
  if(fitBox){
    fitBox.innerHTML = fitMsg && fitMsg.day===state.activeDay && !cl ? fitMsg.html : '';
    fitBox.style.display = fitBox.innerHTML ? 'block' : 'none';
  }

  const batch = state.settings.weekMode==='batch';
  const genBlocked = !!generationBlockReason();
  byId('mealsWrap').innerHTML = d.meals.map((m,mi)=>{
    const key=state.activeDay+':'+mi,percent=state.done[key]?state.percent[key]||100:0;
    const folded=foldedMeals.has(key);
    const lowP = !cl && ['b','l','d'].includes(m.def.id) && m.tot.p < 20;
    const reheat = batch && m.def.id==='l' && batchPair(state.activeDay-1);
    const tip = excludedSet().size?'':mealIdeaTip(m, t);
    return `
    <div class="meal ${mealDone(state.activeDay,mi)?'consumed':mi===next?'upcoming':''}">
      <div class="meal-head"><h3>${m.def.name} <span class="mt">· ${escHtml(mealTimes()[mi]||'')}${
          reheat ? ' · з учорашньої заготівлі' : ''}</span></h3>
        ${cl ? `<div class="log-meal"><label class="eaten"><input type="checkbox" class="ckEat" data-m="${mi}" ${percent?'checked':''}>${say('З’їдено','Eaten')}</label>
          <label><input class="portion-percent" type="number" min="0" max="100" step="1" inputmode="numeric" data-m="${mi}" value="${percent}" aria-label="${say('Частка порції, %','Portion, %')}"> %</label></div>`
             : `<span class="mk">${fmt(m.tot.k)} ккал (ціль ~${fmt(m.mealKcal)}) ·
          Б <span class="mprot${lowP?' low':''}">${fmt(m.tot.p)} г</span> / Ж ${fmt(m.tot.f)} / В ${fmt(m.tot.c)} г <button type="button" class="meal-regen pro-only" data-m="${mi}" title="Інший варіант прийому" aria-label="Інший варіант прийому" ${genBlocked||mealDone(state.activeDay,mi)?'disabled':''}>🎲</button></span>`}</div>
      <button type="button" class="dish-toggle" data-fold="${mi}" aria-controls="mealItems${mi}" aria-expanded="${!folded}">
        <span>${escHtml(dishName(m))}</span><small>${cl?fmt(m.tot.k)+say(' ккал · ',' kcal · '):''}≈ ${Math.max(5,...m.items.map(it=>it.p.cuisine?.minutes||0))} ${say('хв','min')}</small>
      </button>
      <div id="mealItems${mi}" ${folded?'hidden':''}>
      ${batchNote(mi)}
      ${tip ? `<div class="meal-tip">💡 ${escHtml(tip)}</div>` : ''}
      ${m.items.map(it=>{
        const {ci}=it;
        const productLabel = window.nutriProductName ? nutriProductName(it.p) : it.p.n;
        const unit = portionUnit(it.p);
        const custom = it.mc.customG!=null;
        const ua = unitApprox(it.p,it.g);
        const canSwap=cl && !state.ui.swapsDisabled && !mealDone(state.activeDay,mi);
        const swaps = canSwap ? swapAlternatives(d,mi,ci,3) : [];
        const swapMenu = canSwap ? `<details class="swap-menu"><summary title="Варіанти заміни">⇄ Замінити</summary>
          <div class="swap-list">${swaps.map(x=>`<button type="button" class="swap-option" data-m="${mi}" data-c="${ci}" data-i="${escHtml(x.p.i)}">
            <span>${escHtml(window.nutriProductName?nutriProductName(x.p):x.p.n)}</span><span>≈ ${x.g} ${portionUnit(x.p)} · ${deltaText(x)}</span></button>`).join('')}
            <button type="button" class="swap-more" data-m="${mi}" data-c="${ci}" data-cat="${it.tpl.cat}">🔍 Ще варіанти…</button></div></details>` : '';
        const row = cl
          ? `<div class="comp">
              <span class="cat cat-${it.tpl.cat}" title="${CATS[it.tpl.cat].name}">${CATS[it.tpl.cat].short||CATS[it.tpl.cat].name}</span>
              <div class="pname">${escHtml(productLabel)}${it.p.ml?' <span class="un">(напій)</span>':''}${it.p.dish?' <span class="un">(≈)</span>':''}${swapMenu}</div>
              <span class="gstat">${it.g} ${unit}${ua?` <span class="un">(${ua.replace('≈ ','')})</span>`:''}<button type="button"
                class="weigh-help-btn" data-m="${mi}" data-c="${ci}" aria-label="Як зважувати цей продукт" title="Як зважувати">?</button></span>
              <span class="ck">${it.p.dish?'≈ ':''}${fmt(it.g*it.p.k/100)} ккал</span>
            </div>`
          : `<div class="comp ${custom?'custom':''}">
              <span class="cat cat-${it.tpl.cat}" title="${CATS[it.tpl.cat].name}"><button class="nv-star" type="button" data-fav="${escHtml(it.p.i)}" aria-label="${say('Улюблене','Favorite')} · ${escHtml(productLabel)}" aria-pressed="${state.settings.favorites.includes(it.p.i)}">${state.settings.favorites.includes(it.p.i)?'★':'☆'}</button>${CATS[it.tpl.cat].short||CATS[it.tpl.cat].name}</span>
              <button type="button" data-m="${mi}" data-c="${ci}" data-cat="${it.tpl.cat}"
                class="product-select-btn" ${mealDone(state.activeDay,mi)?'disabled':''} aria-label="Вибрати продукт · ${m.def.name} · ${escHtml(productLabel)}" aria-haspopup="listbox" aria-expanded="false">
                <span class="product-select-label">${escHtml(productLabel)}</span>
                <span class="product-select-chevron" aria-hidden="true">⌄</span></button>
              <span class="gwrap"><input type="number" class="inpG" ${mealDone(state.activeDay,mi)?'disabled':''} data-m="${mi}" data-c="${ci}"
                 value="${it.g}" min="0" max="900" step="${inputGramStep(it.p)}" aria-label="Порція · ${m.def.name} · ${escHtml(productLabel)}"><span class="un"><span class="unit-line"><span>${unit}</span>
                   <button type="button" class="weigh-help-btn" data-m="${mi}" data-c="${ci}" aria-label="Як зважувати цей продукт" title="Як зважувати">?</button></span>${ua ? '<b>'+ua+'</b>' : ''}</span></span>
              <span class="ck">${it.p.dish?'≈ ':''}${fmt(it.g*it.p.k/100)} ккал</span>
              <button type="button" class="reset-g" data-m="${mi}" data-c="${ci}"
                 aria-label="${say('Повернути авторозрахунок','Reset portion')} · ${escHtml(productLabel)}" title="Повернути авторозрахунок" ${custom&&!mealDone(state.activeDay,mi)?'':'style="visibility:hidden"'}>↺</button>
            </div>`;
        return row + (it.p.rc ? `<details class="rcnote"><summary>Як приготувати</summary>${escHtml(it.p.rc)}</details>` : it.p.i==='vp14'?'<div class="rcnote">'+say('Суха вага. Приготувати за інструкцією на упаковці.','Dry weight. Prepare as directed on the package.')+'</div>':'');
      }).join('')}
    </div></div>`;}).join('');
  saveLocal();
}

function renderShop(){
  const reason=reviewWeek().reason;
  for(const id of ['previewPlan','openPersonal','btnShareClient']){
    byId(id).disabled=!!reason;
    byId(id).title=reason;
  }
  byId('btnPrint').disabled=!!reason;
  byId('btnCopyShop').disabled=!!reason;
  byId('ingredients').checked=state.settings.ingredients;
  if(reason){
    byId('shopCount').textContent=reason;byId('shopList').innerHTML='';byId('printView').innerHTML='';return;
  }
  const agg = shoppingToBuy();
  const cats = Object.keys(CATS).sort((a,b)=>CATS[a].order-CATS[b].order);
  const groups = cats.map(c=>{
    const items = [...agg.entries()]
      .map(([id,g])=>({p:grocery(id),g}))
      .filter(x=>x.p && (x.p.dish ? c==='dish' : x.p.c===c))
      .sort((a,b)=>b.g-a.g);
    if(!items.length) return null;
    return {count:items.length,html:`<div><h4>${(c==='dish'&&state.settings.ingredients?say('Для рецептів','For recipes'):CATS[c].name)}</h4><ul>${items.map(x=>{
      const label = window.nutriProductName ? nutriProductName(x.p) : x.p.n;
      return `<li><label><input class="pantry" type="checkbox" value="${escHtml(x.p.i)}" ${state.pantry.includes(x.p.i)?"checked":""}><span>${escHtml(label)}${x.p.ml?' (напій)':x.p.dry?' (суха вага)':x.p.raw?' (сира вага)':''}</span></label><b>${shopAmount(x.p,x.g)}</b></li>`;
    }).join('')}</ul></div>`};
  }).filter(Boolean);
  byId('shopList').innerHTML = groups.map(x=>x.html).join('');
  const itemCount=groups.reduce((sum,x)=>sum+x.count,0),categoryCount=groups.length;
  const ukForm=(n,one,few,many)=>n%10===1&&n%100!==11?one:[2,3,4].includes(n%10)&&![12,13,14].includes(n%100)?few:many;
  byId('shopCount').textContent=window.nutriLanguage==='en'
    ? `${itemCount} items · ${categoryCount} categories`
    : `${itemCount} ${ukForm(itemCount,'позиція','позиції','позицій')} · ${categoryCount} ${ukForm(categoryCount,'категорія','категорії','категорій')}`;
}
function shoppingListText(){
  const tr = (uk,en) => window.nutriT ? nutriT(uk,en) : uk;
  const agg = shoppingToBuy();
  const cats = Object.keys(CATS).sort((a,b)=>CATS[a].order-CATS[b].order);
  const unitMap = {'шт.':'pcs','скиб.':'slices','ст. л.':'tbsp','мірн.':'scoop','батончик':'bar','пач.':'pack','порц.':'serving','плитка':'bar','банка':'can','пляшка':'bottle','склянка':'glass','стік':'stick'};
  const lines = [];
  for(const id of state.pantry)agg.delete(id);
  for(const c of cats){
    const items = [...agg.entries()]
      .map(([id,g])=>({p:grocery(id),g}))
      .filter(x=>x.p && (x.p.dish ? c==='dish' : x.p.c===c))
      .sort((a,b)=>b.g-a.g);
    if(!items.length) continue;
    const catName = c==='dish'&&state.settings.ingredients?say('Для рецептів','For recipes'):tr(CATS[c].name, (window.NUTRI_EN && window.NUTRI_EN[CATS[c].name]) || CATS[c].name);
    lines.push(catName + ':');
    for(const x of items){
      const name = window.nutriProductName ? nutriProductName(x.p) : x.p.n;
      const suffix = x.p.ml ? tr(' (напій)',' (drink)')
        : x.p.dry ? tr(' (суха вага)',' (dry weight)')
        : x.p.raw ? tr(' (сира вага)',' (raw weight)') : '';
      const sep = window.nutriLanguage==='en' ? '.' : ',';
      const amt = x.p.ml
        ? (x.g>=1000 ? (x.g/1000).toFixed(1).replace('.',sep)+tr(' л',' L') : Math.round(x.g)+tr(' мл',' ml'))
        : (x.g>=1000 ? (x.g/1000).toFixed(1).replace('.',sep)+tr(' кг',' kg') : Math.round(x.g)+tr(' г',' g'));
      const u = unitApprox(x.p, x.g, true);
      let uText = u ? u.replace('≈ ','') : '';
      if(uText && window.nutriLanguage==='en' && x.p.un && unitMap[x.p.un]) uText = uText.replace(x.p.un, unitMap[x.p.un]);
      lines.push(`- ${name}${suffix} — ${amt}${uText ? ` (${uText})` : ''}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

function renderTrainingPromo(){
  const copy = TRAINING_PROMO_COPY[state.profile.goal] || TRAINING_PROMO_COPY.maintain;
  byId('trainingPromoTitle').textContent = copy.title;
  byId('trainingPromoText').textContent = copy.text;
}

function renderAll(){
  applyMode(); syncPersonalSettings(); renderTargets(); renderSafety(calcTargets()); renderDayTabs(); renderDay(); renderShop(); renderWeight(); renderTrainingPromo(); saveLocal();
}

/* ============ ТРЕКІНГ ВАГИ ============ */
const fmtW = w => (Math.round(w*10)/10).toLocaleString(window.nutriLanguage==='en'?'en-US':'uk-UA');
const fmtD = iso => { const [y,m,d] = iso.split('-'); return window.nutriLanguage==='en'?`${m}/${d}`:`${d}.${m}`; };
function renderCheckins(){
  const cis=normalizeCheckins(state.checkins), latest=cis.length?cis[cis.length-1]:null;
  byId('ciLatest').innerHTML=latest?`<div class="cilatest"><b><span>Останній check-in</span> · ${fmtD(latest.d)}</b> —
    <span>дотримання</span> ${latest.adherence}% · <span>голод</span> ${latest.hunger}/5 ·
    <span>енергія</span> ${latest.energy}/5 · <span>тренування</span> ${latest.performance}/5</div>`:'';
  byId('ciList').innerHTML=cis.slice(-6).reverse().map(e=>`<li>${fmtD(e.d)} · ${e.adherence}%
    <button data-i="${e._i}" title="Видалити check-in">✕</button></li>`).join('');
}
function renderWeight(){
  renderCheckins();
  const t=calcTargets(), fb=weightFeedback(state.weights,t), ws=fb.ws, trend=fb.points;
  /* підсумок */
  let sum = '';
  if(ws.length){
    const first = ws[0], last = ws[ws.length-1];
    const diff = last.w - first.w;
    const col = diff < -0.05 ? 'var(--good-text)' : diff > 0.05 ? 'var(--s-fat)' : 'var(--ink-2)';
    const goalGain = state.profile.goal === 'gain';
    const diffCol = goalGain ? (diff > 0.05 ? 'var(--good-text)' : col) : col;
    sum = `<span>Зараз: <b>${fmtW(last.w)} кг</b></span>
      <span>Початок: ${fmtW(first.w)} кг (${fmtD(first.d)})</span>
      <span style="color:${diffCol};font-weight:700">${diff>0?'+':''}${fmtW(diff)} кг за весь час</span>
      ${last.waist!=null?`<span>Талія: <b>${fmtW(last.waist)} см</b></span>`:''}`;
  }
  byId('wSummary').innerHTML = sum;
  const rate=x=>`${x>0?'+':''}${numR(x)} кг/тиждень`;
  let adaptive='';
  if(planBlock(t)){
    byId('wAdaptive').innerHTML='';byId('wChart').innerHTML='';byId('wList').innerHTML='';return;
  }
  if(fb.code==='stale')adaptive='<p>'+say('Додайте свіжі заміри.','Add recent measurements.')+'</p>';
  else if(fb.code==='waiting')adaptive='<p>'+say('Корекцію враховано. Для наступної оцінки потрібні нові дані за 21 день.','Change applied. Collect 21 days of new data.')+'</p>';
  else if(!fb.ready){
    const needEntries=Math.max(0,3-ws.length), needDays=Math.max(0,14-fb.spanDays);
    adaptive=`<div class="wadapt"><div class="wa-head"><b>Збираємо базову лінію</b><span>${ws.length} запис(и) · ${fb.spanDays} дн.</span></div>
      Для першої оцінки потрібно щонайменше 3 зважування за 14 днів.${needEntries||needDays?` Залишилось: ${needEntries?needEntries+' запис(и) ':''}${needDays?needDays+' дн.':''}.`:''}</div>`;
  }else{
    const rates=`<span class="wa-rate">фактично ${rate(fb.actualRate)} · очікувано ${rate(fb.expectedRate)}</span>`;
    if(fb.code==='onTrack') adaptive=`<div class="wadapt good"><div class="wa-head"><b>Темп відповідає плану</b>${rates}</div>
      Коливання перебувають у робочому коридорі. Калорійність поки змінювати не потрібно.</div>`;
    else if(fb.code==='observe') adaptive=`<div class="wadapt warn"><div class="wa-head"><b>Є відхилення, але даних ще мало</b>${rates}</div>
      Продовжуйте зважування до 21 дня і не коригуйте раціон за коротким відрізком.</div>`;
    else if(fb.code==='safetyReview') adaptive=`<div class="wadapt bad"><div class="wa-head"><b>Не знижуйте калорійність автоматично</b>${rates}</div>
      Поточний розрахунок уже біля захисної межі або потребує медичного погодження. Перегляньте активність, дотримання плану й стан здоров’я зі спеціалістом.</div>`;
    else if(fb.code==='checkinNeeded') adaptive=`<div class="wadapt warn"><div class="wa-head"><b>Додайте свіжий щотижневий check-in</b>${rates}</div>
      Даних ваги вже достатньо, але без оцінки дотримання, голоду, енергії та тренувань коригувати калорійність зарано.</div>`;
    else if(fb.code==='adherenceReview') adaptive=`<div class="wadapt warn"><div class="wa-head"><b>Спершу вирівняйте дотримання меню</b>${rates}</div>
      <span>Останній check-in показує</span> ${fb.checkin.adherence}% <span>дотримання.</span>
      <span>Зміна калорій може приховати справжню причину відхилення — спочатку спробуйте 7–14 днів виконувати план щонайменше на 80%.</span></div>`;
    else if(fb.code==='recoveryReview') adaptive=`<div class="wadapt bad"><div class="wa-head"><b>Спершу перевірте відновлення</b>${rates}</div>
      Check-in показує високий голод, низьку енергію або погіршення тренувань. Не знижуйте калорії: оцініть сон, стрес, навантаження та самопочуття зі спеціалістом.</div>`;
    else{
      const verb=fb.adjustment>0?'підвищити':'знизити', amount=Math.abs(fb.adjustment);
      const applyBtn=!(state.ui&&state.ui.locked)
        ? ` <button type="button" class="btn wa-apply" data-delta="${fb.adjustment}">Застосувати (${fb.adjustment>0?'+':''}${fb.adjustment} ккал)</button>`
        : '';
      adaptive=`<div class="wadapt warn"><div class="wa-head"><b>Темп відрізняється від запланованого</b>${rates}</div>
        <div class="wa-action">Орієнтир для спеціаліста: <b>${verb} калорійність приблизно на ${amount} ккал/день</b>, потім спостерігати ще 2–3 тижні.${applyBtn}</div>
        Перед корекцією звірте дотримання меню, кроки, тренування, сіль, цикл і однакові умови зважування. Застосунок нічого не змінює автоматично.</div>`;
    }
    if(fb.overFastLoss) adaptive += `<div class="wadapt bad"><div class="wa-head"><b>Темп схуднення зависокий</b>${rates}</div>
      Фактичне зниження перевищує 1% маси тіла на тиждень. Це не ціль для героїзму: підніміть калорійність або зменшіть дефіцит після перевірки самопочуття.</div>`;
  }
  const log=state.settings.correction;
  if(state.ui.locked)adaptive=say('Погодьте зміни з тренером за підсумками тижня.','Review any changes with your coach.');
  if(log&&!state.ui.locked)adaptive+='<p>'+escHtml(log.date)+' · '+log.from+' → '+log.to+' '+say('ккал','kcal')+' <button class="btn" id="undoCorrection">'+say('Скасувати корекцію','Undo adjustment')+'</button></p>';
  byId('wAdaptive').innerHTML=adaptive;
  /* список записів */
  byId('wList').innerHTML = ws.map(e=>
    `<li>${fmtD(e.d)} — <b>${fmtW(e.w)}</b> кг
      ${e.waist!=null?`· ${fmtW(e.waist)} см талія`:''}
      <button data-i="${e._i}" title="Видалити запис">✕</button></li>`).join('');
  /* графік */
  const box = byId('wChart');
  if(ws.length < 2){
    box.innerHTML = `<div class="wempty">${ws.length===0
      ? 'Додайте перший запис ваги — і тут з’явиться графік динаміки.'
      : 'Додайте ще один запис — і побачите графік динаміки.'}</div>`;
    return;
  }
  const W=640, H=240, L=46, R=42, T=16, B=30;
  const xs=ws.map(e=>e.t), x0=Math.min(...xs), x1=Math.max(...xs), span=Math.max(1,x1-x0);
  const steps=Math.min(60,Math.max(2,Math.ceil(span/3))), band=[];
  for(let i=0;i<=steps;i++){
    const day=span*i/steps, b=expectedWeightAt(trend[0].w,day,t);
    band.push({t:x0+day,lo:b.lo,hi:b.hi,mid:(b.linear+b.damped)/2});
  }
  const ysv=ws.map(e=>e.w).concat(trend.map(e=>e.w),band.flatMap(e=>[e.lo,e.hi]));
  let y0 = Math.min(...ysv), y1 = Math.max(...ysv);
  const pad = Math.max(0.5,(y1-y0)*0.15); y0-=pad; y1+=pad;
  const X = x => L + (x1===x0 ? (W-L-R)/2 : (x-x0)/(x1-x0)*(W-L-R));
  const Y = v => T + (1-(v-y0)/(y1-y0))*(H-T-B);
  /* сітка: 4 горизонтальні лінії */
  let g='';
  for(let i=0;i<=3;i++){
    const v = y0 + (y1-y0)*i/3, y = Y(v);
    g += `<line class="grid" x1="${L}" y1="${y}" x2="${W-R}" y2="${y}"/>
          <text class="lbl" x="${L-6}" y="${y+3.5}" text-anchor="end">${fmtW(v)}</text>`;
  }
  /* підписи дат: перший, останній, середина */
  const idxs = ws.length>2 ? [0, Math.floor((ws.length-1)/2), ws.length-1] : [0, ws.length-1];
  for(const i of new Set(idxs))
    g += `<text class="lbl" x="${X(xs[i])}" y="${H-8}" text-anchor="middle">${fmtD(ws[i].d)}</text>`;
  const trendStr=trend.map(e=>`${X(e.t)},${Y(e.w)}`).join(' ');
  const expectedStr=band.map(e=>`${X(e.t)},${Y(e.mid)}`).join(' ');
  const bandStr=band.map(e=>`${X(e.t)},${Y(e.hi)}`)
    .concat([...band].reverse().map(e=>`${X(e.t)},${Y(e.lo)}`)).join(' ');
  const dots=ws.map(e=>`<circle class="raw-dot" cx="${X(e.t)}" cy="${Y(e.w)}" r="3.5">
    <title>${fmtD(e.d)}: ${fmtW(e.w)} кг</title></circle>`).join('');

  const waistPts=trend.filter(e=>e.waist!=null);
  let waistSvg='',waistLegend='';
  if(waistPts.length>=2){
    let a=Math.min(...waistPts.map(e=>e.waist)),b=Math.max(...waistPts.map(e=>e.waist));
    const wp=Math.max(1,(b-a)*0.15);a-=wp;b+=wp;
    const YW=v=>T+(1-(v-a)/(b-a))*(H-T-B);
    const waistStr=waistPts.map(e=>`${X(e.t)},${YW(e.waist)}`).join(' ');
    waistSvg=`<polyline class="waist-line" points="${waistStr}"/>${waistPts.map(e=>`<circle class="waist-dot" cx="${X(e.t)}" cy="${YW(e.waist)}" r="3"><title>${fmtD(e.d)}: ${fmtW(e.waist)} см</title></circle>`).join('')}
      <text class="lbl" x="${W-R+7}" y="${T+4}">${fmtW(b)} см</text><text class="lbl" x="${W-R+7}" y="${H-B}">${fmtW(a)} см</text>`;
    waistLegend='<span><i class="waist"></i>Тренд талії</span>';
  }
  const lastX=X(trend[trend.length-1].t),lastY=Y(trend[trend.length-1].w);
  const anchor = lastX > W-70 ? 'end' : 'start';
  const dl=`<text class="dlab" x="${lastX+(anchor==='end'?-9:9)}" y="${lastY-9}" text-anchor="${anchor}">${fmtW(trend[trend.length-1].w)} кг</text>`;
  box.innerHTML = `<div class="wlegend"><span><i class="raw"></i>Зважування</span><span><i></i>7-денний тренд</span>
    <span><i class="expected"></i>Очікуваний коридор</span>${waistLegend}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Графік тренду ваги та талії">
    ${g}<line class="axis" x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}"/>
    <polygon class="expected-band" points="${bandStr}"/><polyline class="expected-path" points="${expectedStr}"/>
    <polyline class="trend-line" points="${trendStr}"/>${dots}${waistSvg}${dl}
  </svg>`;
}

/* ============ СПІЛЬНІ ВПОДОБАННЯ: СПИСОК «НЕ ПРОПОНУВАТИ» ============ */
function renderAvoided(){
  const box=byId('avoidList'); if(!box) return;
  const ids=(state.dishDraft?.avoid||[]).filter(id=>prodById(id));
  box.hidden=!ids.length;
  box.innerHTML=ids.length?`<p class="hint">${say('Не пропонувати (спільне для обох режимів): автопідбір їх не бере, але їх можна вибрати вручну.','Do not suggest (shared by both modes): automatic picks skip them, but you can still choose them.')}</p>`+
    ids.map(id=>`<span>${escHtml(window.nutriProductName?nutriProductName(prodById(id)):prodById(id).n)}<button type="button" data-avoid-restore="${escHtml(id)}" title="${say('Знову пропонувати','Suggest again')}">✕</button></span>`).join(''):'';
}

/* ============ ВИКЛЮЧЕННЯ: РЕНДЕР І ЛОГІКА ============ */
function renderExcluded(){
  migrateExclusionState();
  const ex = [...excludedSet()];
  byId('exCount').textContent = ex.length ? `— ${ex.length}` : '';
  byId('exList').innerHTML = ex.map(id=>{
    const p = prodById(id); if(!p) return '';
    return `<span>${escHtml(p.n)}<button data-i="${escHtml(id)}" title="Повернути продукт">✕</button></span>`;
  }).join('');
  renderAvoided();
  const diet=state.profile.diet||'omnivore';
  for(const b of byId('exPresets').querySelectorAll('.preset')){
    /* «Вегетаріанське» в цих кнопках і «Тип харчування» — один вибір. */
    const byDiet=b.dataset.set==='vegetarian'&&diet!=='omnivore';
    b.classList.toggle('on', byDiet||state.settings.activePresets.includes(b.dataset.set));
    if(b.dataset.set==='vegetarian'){
      b.disabled=diet==='vegan';
      b.title=diet==='vegan'?say('Задано типом харчування «Веганське»','Set by diet type “Vegan”'):say('Те саме, що «Тип харчування: Вегетаріанське»','Same as diet type “Vegetarian”');
    }
  }
}
/* виключені продукти в уже зібраному меню замінюємо на дозволені */
function addExcluded(ids){
  checkpoint();
  setManualExclusion(ids,true);
  if(!wizard)fixExcludedInDays();
  renderExcluded();renderAll();
}
function removeExcluded(ids){
  checkpoint();
  setManualExclusion(ids,false);
  renderExcluded(); renderAll();
}
function toggleExcludedPreset(name){
  checkpoint();
  migrateExclusionState();
  setPresetState(name,!state.settings.activePresets.includes(name));
  if(!wizard)fixExcludedInDays();
  renderExcluded();renderAll();
}

/* ============ ДРУК ============ */
function buildPrintView(){
  const t = calcTargets();
  const pr = state.profile;
  const goals = {loss:'схуднення', maintain:'підтримка ваги', gain:'набір м’язової маси'};
  const pk = t.prot*4, fk = t.fat*9, ck = t.carb*4, sk = (pk+fk+ck)||1;

  let html = `
  <div class="ph">
    <div>
      <h1>Програма харчування</h1>
      <div class="meta">Ціль - ${goals[pr.goal]} · № ${escHtml(state.planId.slice(-6))} · складено ${new Date().toLocaleDateString(window.nutriLanguage==='en'?'en-US':'uk-UA')}</div>
    </div>
    <div class="by">склав<b>Ihor Samchenko</b>t.me/samchenko_i</div>
  </div>

  <div class="norms">
    <div class="norm acc"><div class="nl">Калорійність</div><div class="nv">${fmt(t.kcal)} ккал</div></div>
    <div class="norm"><div class="nl">Білки</div><div class="nv">${t.prot} г</div></div>
    <div class="norm"><div class="nl">Жири</div><div class="nv">${t.fat} г</div></div>
    <div class="norm"><div class="nl">Вуглеводи</div><div class="nv">${t.carb} г</div></div>
    <div class="norm"><div class="nl">Клітковина</div><div class="nv">${t.fib} г</div></div>

  </div>
  <div class="split">
      <div style="flex:${pk};background:#2f6fdd"></div>
    <div style="flex:${fk};background:#eb6834"></div>
    <div style="flex:${ck};background:#1baf7a"></div>
  </div>
  <div class="note">Розподіл калорій: білки ${Math.round(pk/sk*100)}% · жири ${Math.round(fk/sk*100)}% ·
    вуглеводи ${Math.round(ck/sk*100)}%${t.pace.dir?` · очікуваний темп ${numR(t.realRate)} кг/тиждень`:''}</div>`;
  if(state.note) html += `<div class="pnote">${escHtml(state.note)}</div>`;

  for(let di=0; di<7; di++){
    const d = calcDay(di);
    html += `<div class="day">
      <div class="dh"><h2>${DAY_NAMES[di]}</h2>
        <span>${fmt(d.tot.k)} ккал · Б ${fmt(d.tot.p)} / Ж ${fmt(d.tot.f)} / В ${fmt(d.tot.c)} г ·
          клітковина ${fmt(d.tot.fb)} г</span></div>
      <table><thead><tr><th>Прийом</th><th>Продукт</th><th class="n">Порція</th><th class="n">Ккал</th></tr></thead><tbody>`;
    for(const m of d.meals){
      m.items.forEach((it,ix)=>{
        const productLabel = window.nutriProductName ? nutriProductName(it.p) : it.p.n;
        html += `<tr>${ix===0?`<td class="meal" rowspan="${m.items.length}">${m.def.name}<br>
            <span style="font-weight:400;color:#52514e">${escHtml(mealTimes()[d.meals.indexOf(m)]||'')} · ${fmt(m.tot.k)} ккал</span></td>`:''}
          <td>${escHtml(productLabel)}${it.p.ml?' <span style="color:#52514e">(напій)</span>':it.p.dry?' <span style="color:#52514e">(суха вага)</span>':
              it.p.raw?' <span style="color:#52514e">(сира вага)</span>':''}${
            it.p.dish?' <span style="color:#52514e">(≈)</span>':''}</td>
          <td class="n">${it.g} ${portionUnit(it.p)}${unitApprox(it.p,it.g)?` <span style="color:#52514e">(${unitApprox(it.p,it.g)})</span>`:''}</td><td class="n">${it.p.dish?'≈':''}${fmt(it.g*it.p.k/100)}</td></tr>`;
      });
    }
    html += `</tbody></table></div>`;
  }

  /* список покупок */
  const agg = shoppingToBuy();
  const cats = Object.keys(CATS).sort((a,b)=>CATS[a].order-CATS[b].order);
  html += `<h3>Список покупок на тиждень</h3><div class="shopcols">` + cats.map(c=>{
    const items = [...agg.entries()].map(([id,g])=>({p:grocery(id),g}))
      .filter(x=>x.p && (x.p.dish ? c==='dish' : x.p.c===c)).sort((a,b)=>b.g-a.g);
    if(!items.length) return '';
    return `<div class="shopcat"><b>${(c==='dish'&&state.settings.ingredients?say('Для рецептів','For recipes'):CATS[c].name)}</b>` + items.map(x=>{
      const u = unitApprox(x.p, x.g, true);
      const label = window.nutriProductName ? nutriProductName(x.p) : x.p.n;
      return `<div><span>${escHtml(label)}${x.p.ml?' (напій)':x.p.dry?' (суха вага)':x.p.raw?' (сира вага)':''}</span><span>${
        x.p.ml
          ? (x.g>=1000 ? (x.g/1000).toFixed(1).replace('.',',')+' л' : Math.round(x.g)+' мл')
          : (x.g>=1000 ? (x.g/1000).toFixed(1).replace('.',',')+' кг' : Math.round(x.g)+' г')}${
        u?' · '+u.replace('≈ ',''):''}</span></div>`;
    }).join('') + `</div>`;
  }).join('') + `</div>`;

  /* додаток: рецепти страв, що трапляються в тижні */
  const used = new Map();
  for(const [id] of shoppingTotals(false)){ const p = prodById(id); if(p && p.rc) used.set(window.nutriProductName?nutriProductName(p):p.n, p.rc); }
  if(used.size){
    html += `<h3>Як готувати страви з меню</h3><div class="rccols">` +
      [...used.entries()].map(([n,rc])=>
        `<div class="rc"><b>${escHtml(n)}</b>${escHtml(rc)}</div>`).join('') + `</div>`;
  }

  html += `<div class="foot">
    <div style="flex:1">Підбирайте заміни в застосунку або узгоджуйте їх зі спеціалістом.<br>
      <b>Зважування:</b> крупи, макарони й бобові — сухими; м'ясо, рибу та субпродукти — сирими
      (після готування маса меншає на 25–30% у м'яса та ~20% у риби); овочі й фрукти — очищеними.<br>
      Для домашніх страв кількість інгредієнтів орієнтовна.<br>
      Програма має рекомендаційний характер і не замінює консультацію лікаря.</div>
    <div style="text-align:right;white-space:nowrap">Питання та супровід:<br>
      <b>Telegram: @samchenko_i</b><br>igsamchenko@gmail.com</div>
  </div>`;
  byId('printView').innerHTML = html;
}

/* ============ ЗБЕРЕЖЕННЯ / ЗАВАНТАЖЕННЯ ============ */
// Minimal menu exchange. Never include profile, screening, notes or consumption logs.
function snapFood(p,name,grams,values,factor=1){
  const nutrient=key=>Math.round(values[key]*factor*100)/100;
  const basis=p.raw?'сира вага':p.dry?'суха вага':p.dish&&!p.ml?'готова страва':'';
  return {id:p.i,name:basis?name+' ('+basis+')':name,unit:p.ml?'мл':'г',grams:Math.round(grams*10)/10,per100g:{
    calories:nutrient('k'),protein:nutrient('p'),fat:nutrient('f'),carbs:nutrient('cb'),
    fiber:values.fb==null?null:nutrient('fb')
  }};
}
function snapMenu(){
  const t=calcTargets(), block=planBlock(t);
  if(block)throw new Error(block);
  const days=Array.from({length:7},(_,i)=>{
    if(typeof dishPlanner!=='undefined'&&dishPlanner.activeMode())return dishPlanner.snapDay(i);
    return calcDay(i).meals.map(m=>({id:m.def.id,items:m.items.filter(it=>it.g>0)
      .map(it=>snapFood(it.p,it.p.n,it.g,it.p))})).filter(m=>m.items.length);
  });
  if(!days.some(day=>day.length))throw new Error('Спочатку складіть меню.');
  return {format:'nutrisnap-menu-1',targets:{targetCalories:t.kcal,targetProtein:t.prot,
    targetFat:t.fat,targetCarbs:t.carb,targetFiber:t.fib},days};
}
function saveToFile(){
  downloadSnapshot({...localSnapshot(), exportedAt:new Date().toISOString()});
}
function downloadSnapshot(snapshot){
  const data = JSON.stringify(snapshot, null, 1);
  const blob = new Blob([data], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const nm = typeof snapshot.profile?.name==="string" && snapshot.profile.name ? snapshot.profile.name.replace(/\s+/g,'_') : 'klient';
  a.download = snapshot.format==='nutrisnap-menu-1'?'NutriSnap-menu.json':`programa_${nm}.json`;
  a.click(); URL.revokeObjectURL(a.href);
}
function loadFromFile(file){
  if(file.size>2_000_000){ alert('Файл програми завеликий.'); return; }
  const rd = new FileReader();
  rd.onerror=()=>alert('Не вдалося прочитати файл програми.');
  rd.onload = () => {
    try{
      const data = JSON.parse(rd.result);
      applyPortableState(data);
      clearTimeout(saveTimer);clearUndo();localPersistenceEnabled=false;
      personal=(isClient()||!!state.ui.personal)&&!state.ui.locked;
      document.body.dataset.screen='menu';
      showStorageStatus(say('Відкрито файл у вкладці. Збережіть його окремо, якщо потрібно.','File opened for this tab. Save it separately if needed.'));
      syncFormFromState(); ensureDays(); renderExcluded(); renderAll();
      saveLocal();
    }catch(e){ alert('Не вдалося прочитати файл: '+e.message); }
  };
  rd.readAsText(file);
}
function setSelectNum(id, v){
  const el = byId(id); let best = el.options[0];
  for(const o of el.options)
    if(Math.abs(+o.value - v) < Math.abs(+best.value - v)) best = o;
  el.value = best.value; return +best.value;
}
function syncFormFromState(){
  const pr = sanitizeProfile(), s = state.settings;
  const blank=new Set(pr.blank||[]);
  byId('fName').value = pr.name; byId('fAge').value = blank.has('age') ? '' : pr.age ?? '';
  /* Число поза межами з поясненням лишаємо видимим, поки його не виправлять. */
  for(const [id,key] of [['fHeight','height'],['fWeight','weight']])
    byId(id).value = !blank.has(key) ? pr[key] : byId(id).getAttribute('aria-invalid')==='true' ? byId(id).value : '';
  byId('fWaist').value = pr.waist || '';
  byId('fMuscular').checked = !!pr.muscular;
  byId('fDiet').value = pr.diet || 'omnivore';
  if(byId('npDiet')) byId('npDiet').value = pr.diet || 'omnivore';
  for(const el of byId('healthScreen').querySelectorAll('[data-health]'))
    el.checked = !!(pr.health && pr.health[el.dataset.health]);
  syncHealthScreen();
  byId('proNote').value = state.note || '';
  /* міграція старих збережень: був один коефіцієнт activity.
     Тригер — саме наявність pr.activity: поля lifestyle/training уже мають
     значення за замовчуванням, тож перевіряти їх на null не можна. */
  if(pr.activity != null){
    const old = +pr.activity || 1.375;
    const lifes = [0,0.08,0.17,0.26,0.33], trs = [0,0.05,0.10,0.16,0.22];
    let best = {l:0.08, t:0.10, d:Infinity};
    for(const l of lifes) for(const t of trs){
      const d = Math.abs(activityFactor({lifestyle:l, training:t}) - old);
      if(d < best.d) best = {l, t, d};
    }
    pr.lifestyle = best.l; pr.training = best.t;
    delete pr.activity;
  }
  /* значення можуть не збігатися з option посимвольно (0.1 vs 0.10) — беремо найближче */
  pr.lifestyle = setSelectNum('fLifestyle', pr.lifestyle);
  pr.training  = setSelectNum('fTraining',  pr.training);
  for(const b of byId('fSex').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v===pr.sex);
  for(const b of byId('fGoal').querySelectorAll('button')){ b.classList.toggle('on', b.dataset.v===pr.goal); b.setAttribute('aria-pressed', String(b.dataset.v===pr.goal)); }
  for(const b of byId('sMeals').querySelectorAll('button')) b.classList.toggle('on', b.dataset.v===String(s.meals));
  byId('sLossRate').value = s.lossRate; byId('sLossRateOut').textContent = numR(s.lossRate);
  byId('sGainRate').value = s.gainRate; byId('sGainRateOut').textContent = numR(s.gainRate);
  byId('sProtein').value = s.proteinPerKg; byId('sProteinOut').textContent = s.proteinPerKg;
  byId('sFatPct').value = s.fatPct; byId('sFatPctOut').textContent = s.fatPct+'%';
  for(const key of ['strict','ingredients','budget','quick','cold','powder'])byId(key).checked=!!s[key];
  byId('powderRow').hidden=pr.diet!=='vegan';
  const sw = s.sweetPct||0;
  byId('sSweet').value = sw; byId('sSweetOut').textContent = sw ? sw+'%' : 'вимк.';
  byId('sWeekMode').innerHTML = Object.entries(WEEK_MODES).map(([k,v])=>
    `<option value="${k}" ${k===s.weekMode?'selected':''}>${v.n}</option>`).join('');
  byId('sFoodVolume').value = s.foodVolume || 'normal';
  byId('sSodiumContext').value = s.sodiumContext || 'standard';
  if(byId('sCustomTdee')){
    byId('sCustomTdee').value = s.customTdee || '';
    byId('sCustomTdee').placeholder = `${window.nutriT ? nutriT('Авто','Auto') : 'Авто'} (≈ ${fmt(calcTargets().estTdee)} ${window.nutriT ? nutriT('ккал','kcal') : 'ккал'})`;
  }
  renderSodiumContextHint();
  byId('weekModeHint').textContent = (WEEK_MODES[s.weekMode]||WEEK_MODES.rot3).h;
  syncPersonalSettings();
  renderTimeRow();
}
function syncPersonalSettings(){
  const goal = state.profile.goal;
  byId('lossRateField').hidden = goal !== 'loss';
  byId('gainRateField').hidden = goal !== 'gain';
  byId('maintainRateNote').hidden = goal !== 'maintain';
}
function renderSodiumContextHint(){
  const high=state.settings.sodiumContext==='highSweat';
  byId('sodiumContextHint').textContent=high
    ? 'Для тривалого або спекотного навантаження натрій оцінюють окремо за втратами поту. Орієнтир напою — близько 500–700 мг натрію на літр.'
    : 'Базовий орієнтир загального раціону — менше 2000 мг натрію на добу. Звичайні тренування до 60 хв автоматично його не підвищують.';
}
/* редагований час прийомів */
function renderTimeRow(){
  const def = defaultTimes(), cur = sanitizeTimes(mealTimes());
  byId('timeRow').innerHTML = getPlan().map((m,i)=>
    `<label>${escHtml(m.name)}<input type="text" class="tInp" data-i="${i}" value="${escHtml(cur[i]||'')}"
       placeholder="${escHtml(def[i]||'')}"></label>`).join('');
}

/* ============ ПОДІЛИТИСЯ ПОСИЛАННЯМ ============ */
function clientShareProfile(){
  const p=state.profile;
  return {goal:p.goal,diet:p.diet};
}
function clientShareSettings(){
  const s=state.settings;
  return {meals:s.meals,sweetPct:s.sweetPct,weekMode:s.weekMode,foodVolume:s.foodVolume,
    strict:s.strict,powder:s.powder,ingredients:s.ingredients,times:sanitizeTimes(s.times),excluded:[...excludedSet()]};
}
function clientPayload(){
  const check=reviewWeek();
  if(check.reason)throw new Error(check.reason);
  const t=calcTargets(), used=new Set();
  const days=state.days.map((_,di)=>calcDay(di).meals.map(m=>m.items.map(it=>{
    used.add(it.p.i);
    return {mealId:m.def.id,prodId:it.p.i,customG:it.g};
  })));
  return {v:6,m:'c',id:state.planId,p:clientShareProfile(),s:clientShareSettings(),d:days,n:state.note||'',
    issued:{kcal:t.kcal,prot:t.prot,fat:t.fat,carb:t.carb,fib:t.fib,dir:t.pace.dir,realRate:t.realRate},
    c:PRODUCTS.filter(p=>p.custom&&used.has(p.i))};
}
async function packStateToUrl(forClient, override=null){
  migrateSettings();
  sanitizeProfile();
  const payload=override??(forClient?clientPayload():{v:5,p:state.profile,s:state.settings,d:state.days,n:state.note||'',m:'p',c:PRODUCTS.filter(p=>p.custom)});
  const json = JSON.stringify(payload);
  let bytes, mode;
  if(typeof CompressionStream !== 'undefined'){
    const buf = await new Response(new Blob([json]).stream()
      .pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
    bytes = new Uint8Array(buf); mode = 'c';
  } else { bytes = new TextEncoder().encode(json); mode = 'r'; }
  let bin=''; for(const x of bytes) bin += String.fromCharCode(x);
  const b64 = btoa(bin).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return `${location.origin}${location.pathname}#p=${mode}${b64}`;
}
async function decompressWithLimit(bytes, maxBytes=2000000){
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try{
    while(true){
      const {done, value} = await reader.read();
      if(done) break;
      total += value.byteLength;
      if(total > maxBytes){
        await reader.cancel().catch(()=>{});
        throw new Error('Завеликий payload');
      }
      chunks.push(value);
    }
  }finally{
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for(const chunk of chunks){
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(out);
}
async function unpackStateFromHash(){
  const m = location.hash.match(/^#p=([cr])([A-Za-z0-9_-]+)$/);
  if(!m || m[2].length>200000) return false;
  try{
    const bin = atob(m[2].replaceAll('-','+').replaceAll('_','/'));
    const bytes = Uint8Array.from(bin, ch=>ch.charCodeAt(0));
    let json;
    if(m[1]==='c') json = await decompressWithLimit(bytes, 2000000);
    else {
      if(bytes.byteLength>2000000) throw new Error('Завеликий payload');
      json = new TextDecoder().decode(bytes);
    }
    if(json.length>2000000) throw new Error('Завеликий payload');
    applyPortableState(JSON.parse(json),{compact:true,fromLink:true});
    history.replaceState(null,'',location.pathname+location.search);
    return true;
  }catch(e){ return false; }
}

/* ============ ПОДІЇ ============ */
byId('extraSearch').addEventListener('input',fillDiaryFoods);
function bindSeg(id, cb){
  byId(id).addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return;
    for(const x of byId(id).querySelectorAll('button')) x.classList.remove('on');
    b.classList.add('on'); cb(b.dataset.v);
  });
}
byId('fName').addEventListener('input', e=>{ state.profile.name = plainText(e.target.value,60); saveLocal(); });
function bindProfileNumber(id, key, lo, hi, fb, nullable=false){
  const el = byId(id);
  el.addEventListener('input', e=>{
    const raw = String(e.target.value).replace(',', '.').trim();
    if(BASIC_FIELDS.includes(key)){
      const blank=new Set(state.profile.blank||[]);
      raw ? blank.delete(key) : blank.add(key);
      state.profile.blank=[...blank];
      if(!blank.size) delete state.profile.blank;
    }
    state.profile[key] = key==='age' ? (raw ? Number(raw) : null)
      : nullable && !raw ? null : clampNum(raw, lo, hi, fb);
    if(key==='waist'){ renderTargets(); saveLocal(); }
    else renderAll();
  });
  el.addEventListener('blur', ()=>{
    const typed=String(el.value).replace(',', '.').trim();
    sanitizeProfile();
    syncFormFromState();
    if(key==='waist'){ renderTargets(); saveLocal(); }
    else renderAll();
    showRangeError(el,typed,lo,hi,key);
  });
}
/* Число поза межами не підміняємо мовчки: лишаємо його в полі й пояснюємо, що виправити. */
const RANGE_NAMES={age:['Вік','Age','років','years'],height:['Зріст','Height','см','cm'],weight:['Вага','Weight','кг','kg'],waist:['Талія','Waist','см','cm']};
function rangeText(key,lo,hi){
  const [uk,en,u,eu]=RANGE_NAMES[key];
  return say(`${uk} має бути від ${lo} до ${hi} ${u}. Перевірте число.`,`${en} must be between ${lo} and ${hi} ${eu}. Check the number.`);
}
function showRangeError(el,typed,lo,hi,key){
  const box=byId(el.id+'Error'), n=Number(typed), bad=typed!==''&&!(n>=lo&&n<=hi);
  if(bad)el.value=typed;
  el.setAttribute('aria-invalid',String(bad));
  if(box)box.textContent=bad?rangeText(key,lo,hi):'';
  if(!bad)return;
  if(key==='waist'){ state.profile.waist=null; renderTargets(); saveLocal(); return; }
  if(key==='age')return;
  state.profile.blank=[...new Set([...(state.profile.blank||[]),key])];
  renderTargets();
}
bindProfileNumber('fAge', 'age', 18, 90, 30);
bindProfileNumber('fHeight', 'height', 120, 220, 168);
bindProfileNumber('fWeight', 'weight', 35, 250, 70);
bindProfileNumber('fWaist', 'waist', 50, 200, 0, true);
byId('fMuscular').addEventListener('change', e=>{ state.profile.muscular = e.target.checked; renderAll(); });
byId('fDiet').addEventListener('change', e=>setDiet(e.target.value));
/* Протипокази блокують складання меню, тому блок згорнутий лише тоді, коли нічого не позначено.
   Позначений стан розгортає блок і тримає його відкритим. */
function syncHealthScreen(){
  const box=byId('healthScreen'); if(!box) return;
  const n=Object.values(state.profile.health||{}).filter(Boolean).length;
  const label=byId('healthState');
  if(label){ label.textContent = n ? say('· позначено: '+n,'· marked: '+n) : say('· не позначено ✓','· none marked ✓'); label.classList.toggle('marked',n>0); }
  if(n) box.open=true;
}
byId('healthScreen').addEventListener('toggle', ()=>{
  if(!byId('healthScreen').open && Object.values(state.profile.health||{}).some(Boolean)) byId('healthScreen').open=true;
});
byId('healthScreen').addEventListener('change', e=>{
  const el=e.target.closest('[data-health]'); if(!el) return;
  state.profile.health = state.profile.health || {};
  state.profile.health[el.dataset.health] = el.checked;
  syncHealthScreen();
  renderAll();
});
byId('proNote').addEventListener('input', e=>{ state.note = plainText(e.target.value,500); saveLocal(); });
byId('fLifestyle').addEventListener('change', e=>{ state.profile.lifestyle = +e.target.value; renderAll(); });
byId('fTraining').addEventListener('change', e=>{ state.profile.training = +e.target.value; renderAll(); });
bindSeg('fSex', v=>{ state.profile.sex = v; renderAll(); });
byId('fGoal').addEventListener('click', e=>{
  const b = e.target.closest('.goal'); if(!b) return;
  for(const x of byId('fGoal').querySelectorAll('.goal')){ x.classList.remove('on'); x.setAttribute('aria-pressed','false'); }
  b.classList.add('on'); b.setAttribute('aria-pressed','true');
  if(state.profile.goal!==b.dataset.v){state.settings.offset=0;state.settings.correction=null;clearUndo();}
  state.profile.goal = b.dataset.v; renderAll();
});
function bindRange(id, outId, key, suffix){
  byId(id).addEventListener('input', e=>{
    if(state.ui && state.ui.locked) return;
    state.settings[key] = +e.target.value;
    byId(outId).textContent = e.target.value + (suffix||'');
    renderAll();
  });
}
function bindRateRange(id, outId, key){
  byId(id).addEventListener('input', e=>{
    if(state.ui && state.ui.locked) return;
    state.settings[key] = +e.target.value;
    byId(outId).textContent = numR(+e.target.value);
    renderAll();
  });
}
bindRateRange('sLossRate','sLossRateOut','lossRate');
bindRateRange('sGainRate','sGainRateOut','gainRate');
bindRange('sProtein','sProteinOut','proteinPerKg','');
bindRange('sFatPct','sFatPctOut','fatPct','%');
function confirmDishMealChange(ids){
  if(typeof dishPlanner==='undefined')return true;
  const hidden=dishPlanner.inactiveMeals(ids);
  if(!hidden.length)return true;
  if(!confirm(say('Зміна прибере: ','This change removes: ')+hidden.join(', ')+
    say('. Перенести їхні страви в інші прийоми й продовжити? Скасування залишить меню без змін.',
        '. Move their dishes to the remaining meals and continue? Cancel keeps the menu unchanged.')))return false;
  if(dishPlanner.transferInactive(ids))return true;
  alert(say('Не вдалося перенести без зміни з’їдених прийомів або перевищення ліміту позицій. Меню не змінено.',
    'Could not move dishes without modifying logged meals or exceeding the row limit. Nothing changed.'));
  return false;
}
bindSeg('sMeals', v=>{
  if(state.ui.locked)return;
  const ids=MEAL_PLANS[+v].map(m=>m.id).concat(state.settings.sweetPct?['sw']:[]);
  if(typeof dishPlanner!=='undefined'&&dishPlanner.activeMode()){
    if(confirmDishMealChange(ids)){state.settings.meals=+v;state.settings.times=[];}
    syncFormFromState();renderAll();return;
  }
  rebuild(()=>{state.settings.meals=+v;state.settings.times=[];});
});
byId('sWeekMode').addEventListener('change', e=>{
  if(state.ui && state.ui.locked) return;
  rebuild(()=>{state.settings.weekMode = e.target.value;});
  byId('weekModeHint').textContent = (WEEK_MODES[e.target.value]||WEEK_MODES.rot3).h;
});
byId('sFoodVolume').addEventListener('change', e=>{
  if(state.ui && state.ui.locked) return;
  const volume=e.target.value==='compact'?'compact':'normal';
  if(typeof dishPlanner!=='undefined'&&dishPlanner.activeMode()){
    state.settings.foodVolume=volume;renderAll();return;
  }
  rebuild(()=>{state.settings.foodVolume=volume;});
});
byId('sSodiumContext').addEventListener('change',e=>{
  if(state.ui && state.ui.locked) return;
  state.settings.sodiumContext=e.target.value==='highSweat'?'highSweat':'standard';
  renderSodiumContextHint(); renderDay(); saveLocal();
});
byId('timeRow').addEventListener('input', e=>{
  if(state.ui && state.ui.locked) return;
  const el = e.target.closest('.tInp'); if(!el) return;
  const i = +el.dataset.i, v = sanitizeTime(el.value);
  state.settings.times = sanitizeTimes(state.settings.times);
  clearUndo();state.settings.times[i] = v || null;
  renderDay(); saveLocal();
});
byId('sSweet').addEventListener('input', e=>{
  if(state.ui && state.ui.locked) return;
  const next=+e.target.value;
  if(typeof dishPlanner!=='undefined'&&dishPlanner.activeMode()&&!confirmDishMealChange(MEAL_PLANS[state.settings.meals].map(m=>m.id).concat(next?['sw']:[]))){
    e.target.value=state.settings.sweetPct;return;
  }
  checkpoint();state.settings.sweetPct = next;
  byId('sSweetOut').textContent = state.settings.sweetPct ? state.settings.sweetPct+'%' : 'вимк.';
  syncSweetSlot();          /* меню не перегенеровується — слот лише додається/зникає */
  renderTimeRow(); renderAll();
});
byId('btnResetPersonal').addEventListener('click', ()=>{
  if(state.ui && state.ui.locked) return;
  rebuild(()=>Object.assign(state.settings, {
    offset:0, correction:null, budget:false,quick:false,cold:false,powder:false, lossRate:0.35, gainRate:0.2, meals:4, sweetPct:10, weekMode:'rot3', foodVolume:'normal', customTdee:null, times:[]
  }));
});
if(byId('sCustomTdee')){
  const ctInput = byId('sCustomTdee');
  ctInput.addEventListener('input', e=>{
    if(state.ui && state.ui.locked) return;
    const raw = String(e.target.value).replace(',','.').trim();
    state.settings.offset=0;state.settings.correction=null;
    if(!raw){ state.settings.customTdee = null; renderAll(); return; }
    const n = +raw;
    if(Number.isFinite(n) && n >= 1000 && n <= 6500){
      state.settings.customTdee = Math.round(n/10)*10;
      renderAll();
    }
  });
  ctInput.addEventListener('blur', ()=>{
    if(state.ui && state.ui.locked) return;
    const raw = String(ctInput.value).replace(',','.').trim();
    if(!raw) state.settings.customTdee = null;
    else state.settings.customTdee = Math.round(clampNum(raw,1000,6500,calcTargets().estTdee)/10)*10;
    ctInput.value = state.settings.customTdee || '';
    renderAll();
  });
}
byId('wAdaptive').addEventListener('click', e=>{
  if(e.target.closest('#undoCorrection') && !state.ui.locked && state.settings.correction){
    state.settings.offset=state.settings.correction.previous;state.settings.correction=null;renderAll();return;
  }
  const btn = e.target.closest('.wa-apply');
  if(!btn || (state.ui && state.ui.locked)) return;
  const delta = +btn.dataset.delta || 0;
  if(!delta) return;
  if(!applyCorrection(delta)){alert(say('Перевірте межі або додайте нові заміри.','Review limits or add fresh measurements.'));return;}
  syncFormFromState();
  renderAll();
});

/* ---- виключення ---- */
function setDiet(value){
  if(wizard){state.profile.diet=value;byId('fDiet').value=value;renderExcluded();showWizardPage();return;}
  rebuild(()=>{state.profile.diet=value;});
}
byId('exPresets').addEventListener('click', e=>{
  const btn = e.target.closest('.preset'); if(!btn||btn.disabled) return;
  if(btn.dataset.set==='vegetarian'){
    const diet=state.profile.diet||'omnivore';
    if(diet==='vegan') return;
    if(diet==='vegetarian'){
      if(state.settings.activePresets?.includes('vegetarian')){migrateExclusionState();setPresetState('vegetarian',false);}
      setDiet('omnivore');return;
    }
    if(!state.settings.activePresets?.includes('vegetarian')){setDiet('vegetarian');return;}
  }
  toggleExcludedPreset(btn.dataset.set);
});
byId('exSearch').addEventListener('input', e=>{
  const q = e.target.value.trim().toLowerCase();
  const ex = excludedSet();
  const found = q.length<2 ? [] :
    PRODUCTS.filter(p=>!ex.has(p.i) && (p.n.toLowerCase().includes(q) || (window.nutriProductName?nutriProductName(p):p.n).toLowerCase().includes(q))).slice(0,8);
  byId('exMatches').innerHTML = found.map(p=>
    `<button type="button" data-i="${escHtml(p.i)}">+ ${escHtml(window.nutriProductName?nutriProductName(p):p.n)}</button>`).join('');
});
byId('exMatches').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  addExcluded([b.dataset.i]);
  byId('exSearch').value=''; byId('exMatches').innerHTML='';
});
byId('avoidList')?.addEventListener('click', e=>{
  const b=e.target.closest('[data-avoid-restore]'); if(!b||!state.dishDraft) return;
  state.dishDraft.avoid=(state.dishDraft.avoid||[]).filter(id=>id!==b.dataset.avoidRestore);
  renderExcluded(); renderAll();
});
byId('exList').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  removeExcluded([b.dataset.i]);
});

byId('dayTabs').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  state.activeDay = +b.dataset.d; renderDayTabs(); renderDay();
});
function clearAutoFitMsg(){ if(state.ui) delete state.ui.autoFitMsg; }
byId('btnGenWeek').addEventListener('click', ()=>rebuild(()=>{}));
byId('btnGenDay').addEventListener('click', ()=>{
  const reason = generationBlockReason();
  if(reason){ alert(reason); renderAll(); return; }
  clearAutoFitMsg();
  if(state.days[state.activeDay]?.some((m,i)=>eatenAt(state.activeDay,i)||m.some(c=>c.locked))&&!confirm(say('Перебудувати цей день і зняти його фіксації та відмітки?','Regenerate this day and clear its locks and checkmarks?')))return;
  checkpoint();clearDayChecks(state.activeDay);state.days[state.activeDay] = genDay(state.activeDay,
    state.activeDay>0 ? state.days[state.activeDay-1] : null,
    weeklyUsageExcluding(state.activeDay));
  enforceWeeklyProductLimits();
  renderDay(); renderShop();
});
byId('btnAutoFit').addEventListener('click',()=>{checkpoint();autoFitSimpleDay();});
byId('btnCopyDay').addEventListener('click', ()=>{
  clearAutoFitMsg();
  if(!confirm(say('Замінити решту днів і очистити відмітки тижня?','Overwrite all other days and clear weekly checkmarks?')))return;
  checkpoint();resetMeals();const src = state.days[state.activeDay];
  state.days = state.days.map(()=> src.map(meal=>meal.map(c=>({...c}))));
  enforceWeeklyProductLimits();
  renderDay(); renderShop();
});

let gramInputTimer = 0;
function setManualGram(el, emptyAsZero=false){
  const mi = +el.dataset.m, ci = +el.dataset.c;
  if(isNaN(mi) || isNaN(ci)) return null;
  const comp = state.days[state.activeDay] &&
    state.days[state.activeDay][mi] && state.days[state.activeDay][mi][ci];
  if(!comp) return null;
  const raw = String(el.value).replace(',', '.').trim();
  if(!raw && !emptyAsZero) return null;
  const g = raw ? +raw : 0;
  if(!isFinite(g)) return null;
  clearAutoFitMsg();
  if(!el.dataset.editing){checkpoint();el.dataset.editing="1";}
  clearDayHolds(state.activeDay);
  comp.locked=true;
  comp.customG = Math.min(900, Math.max(0, Math.round(g)));
  return {mi, ci};
}
function renderMenuAfterGramEdit(focus){
  renderDay(); renderShop();
  if(!focus) return;
  requestAnimationFrame(()=>{
    const el = byId('mealsWrap').querySelector(`.inpG[data-m="${focus.mi}"][data-c="${focus.ci}"]`);
    if(el) el.focus({preventScroll:true});
  });
}
function scheduleGramRender(focus){
  clearTimeout(gramInputTimer);
  gramInputTimer = setTimeout(()=>{
    gramInputTimer = 0;
    renderMenuAfterGramEdit(focus);
  }, 180);
}

/* ---- наочний довідник зі зважування продуктів ---- */
const WEIGH_GUIDES = {
  basics:{
    subject:['Кнопка «ОД.» перемикає одиниці, а «ВВІМК./ТАРА» вмикає ваги та обнуляє тару.','The UNIT button changes units; ON/TARE turns the scale on and tares the container.'],
    screens:['186 г','0 г','100 г'],
    steps:[
      ['Поставте порожню ємність','Тарілка або миска вже стоїть на вагах.','Place an empty container','Put the plate or bowl on the scale.'],
      ['Натисніть «ВВІМК./ТАРА»','Вага ємності більше не враховується.','Press TARE / 0','The container weight is now excluded.'],
      ['Додайте продукт','Зупиніться на кількості, вказаній у меню.','Add the food','Stop at the amount shown in the menu.']
    ],
    rule:['Порівнюйте цифру на вагах з грамами у відповідному рядку меню.','Match the scale reading to the grams shown in the relevant menu row.'],
    caution:['Якщо на упаковці вказані інші дані на 100 г, використовуйте етикетку конкретного продукту.','If the package shows different values per 100 g, use the label of that specific product.']
  },
  dry:{
    subject:['Крупи, макарони та бобові зважуйте сухими — до додавання води.','Weigh grains, pasta and legumes dry, before adding water.'],
    screens:['186 г','0 г','70 г'],
    steps:[
      ['Поставте суху миску','Вона має бути чистою та без води.','Place a dry bowl','It should be clean and contain no water.'],
      ['Обнуліть тару кнопкою «ВВІМК./ТАРА»','На дисплеї має з’явитися 0 г.','Tare the container','The display should read 0 g.'],
      ['Насипте сухий продукт','Відміряйте грами з позначкою «г сух.».','Add the dry food','Measure the amount marked “g dry”.']
    ],
    rule:['70 г сухої гречки — це саме 70 г до варіння, а не вага готової каші.','70 g of dry buckwheat means 70 g before cooking, not the cooked weight.'],
    caution:['Після варіння крупа може важити у 2–3 рази більше через воду, але калорій вона від цього не отримує.','After cooking, grains may weigh two to three times more because of water, but water adds no calories.']
  },
  raw:{
    subject:['М’ясо, рибу та субпродукти зважуйте сирими до термічної обробки.','Weigh meat, fish and offal raw, before cooking.'],
    screens:['186 г','0 г','150 г'],
    steps:[
      ['Підготуйте продукт','Приберіть кістки та неїстівні частини, якщо вони не входять у порцію.','Prepare the food','Remove bones and inedible parts unless they are included in the portion.'],
      ['Поставте тарілку й обнуліть','Промокніть зайву рідину та натисніть «ВВІМК./ТАРА».','Place the plate and tare','Pat away excess liquid and press TARE / 0.'],
      ['Зважте сирим','Відміряйте грами з позначкою «г сир.».','Weigh it raw','Measure the amount marked “g raw”.']
    ],
    rule:['150 г сирого філе — це вага до запікання, варіння або смаження.','150 g of raw fillet is the weight before baking, boiling or frying.'],
    caution:['Після приготування м’ясо зазвичай втрачає 20–30% маси через воду. Не порівнюйте готову вагу із сирою нормою напряму.','Meat commonly loses 20–30% of its weight during cooking. Do not compare cooked weight directly with a raw target.']
  },
  produce:{
    subject:['Овочі та фрукти зважуйте в тому вигляді, у якому будете їх їсти.','Weigh vegetables and fruit in the form in which you will eat them.'],
    screens:['186 г','0 г','180 г'],
    steps:[
      ['Підготуйте їстівну частину','Помийте продукт, приберіть кісточку, хвостик або неїстівну шкірку.','Prepare the edible portion','Wash it and remove the stone, stem or inedible peel.'],
      ['Обнуліть тарілку','Поставте порожню тарілку та натисніть «ВВІМК./ТАРА».','Tare the plate','Place the empty plate on the scale and press TARE / 0.'],
      ['Додайте очищений продукт','Відміряйте потрібну їстівну кількість.','Add the prepared food','Measure the required edible amount.']
    ],
    rule:['Для банана не рахуйте шкірку, а для яблука зі шкіркою — рахуйте все, що фактично з’їсте.','Do not count a banana peel; for an apple eaten with the peel, count everything you actually eat.'],
    caution:['Для заморожених овочів використовуйте вагу самого продукту без льоду та зайвої води.','For frozen vegetables, use the food weight without loose ice or excess water.']
  },
  liquid:{
    subject:['Олію, мед і соуси найточніше контролювати методом різниці ваги.','Oil, honey and sauces are easiest to track accurately by weight difference.'],
    screens:['520 г','0 г','−10 г'],
    steps:[
      ['Поставте пляшку на ваги','Кришка має бути на пляшці, зовнішня поверхня — сухою.','Place the bottle on the scale','Keep the cap on and make sure the outside is dry.'],
      ['Натисніть «ВВІМК./ТАРА»','Не переставляйте пляшку до використання продукту.','Press TARE / 0','Do not move the bottle until after pouring.'],
      ['Налийте й поверніть пляшку','Мінус 10 г означає, що використано 10 г продукту.','Pour, then return the bottle','A reading of −10 g means that 10 g was used.']
    ],
    rule:['Для олії орієнтуйтесь на грами з меню: кухонна ложка часто дає неточну кількість.','For oil, follow the grams in the menu: a household spoon is often imprecise.'],
    caution:['Напої з позначкою «мл» можна відміряти мірною склянкою; для густих соусів точнішими будуть ваги.','Drinks marked “ml” can be measured in a measuring cup; scales are more accurate for thick sauces.']
  },
  dish:{
    subject:['Для домашньої страви спочатку визначте вагу всього готового виходу, потім — своєї порції.','For a homemade dish, first find the total cooked yield, then weigh your portion.'],
    screens:['986 г','0 г','800 г'],
    steps:[
      ['Зважте порожній посуд','Запишіть вагу каструлі або обнуліть її до готування.','Weigh the empty cookware','Record the pot weight or tare it before cooking.'],
      ['Зважте готову страву','Відніміть вагу каструлі — отримаєте чистий вихід.','Weigh the finished dish','Subtract the pot weight to get the net cooked yield.'],
      ['Відкладіть свою порцію','Поставте тарілку, обнуліть і відміряйте грами з меню.','Serve your portion','Tare a plate and measure the grams shown in the menu.']
    ],
    rule:['Якщо вихід страви 800 г, а ви відклали 200 г, це чверть усіх інгредієнтів і калорій рецепта.','If the cooked yield is 800 g and your serving is 200 g, that is one quarter of all recipe ingredients and calories.'],
    caution:['Позначка ≈ нагадує: калорійність готової страви залежить від фактичного рецепта та кінцевого виходу.','The ≈ mark is a reminder that a prepared dish depends on its actual recipe and final cooked yield.']
  }
};
const weighDialog = byId('weighDialog');
let weighReturnFocus = null;
function weighTopicForProduct(p){
  if(!p) return 'basics';
  if(p.dish) return 'dish';
  if(p.ml) return 'liquid';
  if(p.dry) return 'dry';
  if(p.raw) return 'raw';
  if(p.c==='veg'||p.c==='fruit') return 'produce';
  return 'basics';
}
function renderWeighGuide(topic='basics',p=null){
  const guide=WEIGH_GUIDES[topic]||WEIGH_GUIDES.basics;
  const tr=(uk,en)=>window.nutriT?nutriT(uk,en):uk;
  weighDialog.dataset.topic=topic;
  byId('weighDialogTitle').textContent=tr('Як правильно зважувати продукт','How to weigh food correctly');
  const productName=p?(window.nutriProductName?nutriProductName(p):p.n):'';
  byId('weighDialogSubject').textContent=(productName?productName+' · ':'')+tr(...guide.subject);
  for(let i=0;i<3;i++){
    byId('weighScreen'+(i+1)).textContent=tr(guide.screens[i],guide.screens[i].replace(' г',' g'));
    byId('weighStepTitle'+(i+1)).textContent=tr(guide.steps[i][0],guide.steps[i][2]);
    byId('weighStepText'+(i+1)).textContent=tr(guide.steps[i][1],guide.steps[i][3]);
  }
  byId('weighRuleTitle').textContent=tr('Головне правило','Key rule');
  byId('weighRuleText').textContent=tr(...guide.rule);
  byId('weighCaution').textContent=tr(...guide.caution);
  weighDialog.querySelectorAll('.weigh-tab').forEach(tab=>{
    const selected=tab.dataset.topic===topic;
    tab.setAttribute('aria-selected',String(selected));
    tab.tabIndex=selected?0:-1;
  });
}
function openWeighGuide(topic='basics',p=null,trigger=null){
  weighReturnFocus=trigger||document.activeElement;
  renderWeighGuide(topic,p);
  if(typeof weighDialog.showModal==='function') weighDialog.showModal();
  else weighDialog.setAttribute('open','');
}
function closeWeighGuide(){
  if(typeof weighDialog.close==='function'&&weighDialog.open) weighDialog.close();
  else weighDialog.removeAttribute('open');
}
byId('btnWeighGuide').addEventListener('click',e=>openWeighGuide('basics',null,e.currentTarget));
byId('weighDialogClose').addEventListener('click',closeWeighGuide);
const weighTabs=weighDialog.querySelector('.weigh-tabs');
weighTabs.addEventListener('click',e=>{
  const tab=e.target.closest('.weigh-tab'); if(tab) renderWeighGuide(tab.dataset.topic);
});
weighTabs.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
  const tabs=[...weighTabs.querySelectorAll('.weigh-tab')], current=tabs.indexOf(e.target.closest('.weigh-tab'));
  if(current<0) return;
  e.preventDefault();
  const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:
    (current+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  renderWeighGuide(tabs[next].dataset.topic);
  tabs[next].focus();
});
weighDialog.addEventListener('click',e=>{ if(e.target===weighDialog) closeWeighGuide(); });
weighDialog.addEventListener('close',()=>{ if(weighReturnFocus?.isConnected) weighReturnFocus.focus(); });
/* Власний вибір продукту замість нативного <select>: браузерні списки не
   дозволяють надійно обмежити висоту й можуть виходити за межі вікна. */
let productPickerCtx = null;
const productPicker = byId('productPicker');
const productPickerSearch = byId('productPickerSearch');
const productPickerFilters = byId('productPickerFilters');
const productPickerList = byId('productPickerList');
function pickerText(uk,en){ return window.nutriLanguage==='en' ? en : uk; }
function pickerProductName(p){ return window.nutriProductName ? nutriProductName(p) : p.n; }
const PICKER_FILTERS = [
  {id:'all', uk:'Усі', en:'All', fn:()=>true},
  {id:'quick', uk:'⚡ Без готування', en:'⚡ No cook', fn:p=>!p.raw && !p.dry && !p.dish},
  {id:'protein', uk:'💪 Високий білок', en:'💪 High protein', fn:p=>p.p>=12},
  {id:'light', uk:'🥗 Легкі / клітковина', en:'🥗 Light / fiber', fn:p=>p.k<=120 || (p.fb||0)>=4},
  {id:'dish', uk:'🍲 Страви', en:'🍲 Dishes', fn:p=>!!p.dish}
];
function closeProductPicker(restoreFocus){
  if(!productPickerCtx) return;
  const anchor = productPickerCtx.anchor;
  anchor.setAttribute('aria-expanded','false');
  productPicker.hidden = true;
  productPickerCtx = null;
  productPickerSearch.value = '';
  if(restoreFocus && anchor.isConnected) anchor.focus({preventScroll:true});
}
function renderProductPickerFilters(all){
  if(!productPickerFilters) return;
  const active = productPickerCtx.filter || 'all';
  const chips = PICKER_FILTERS.filter(f=>f.id==='all' || all.some(f.fn));
  if(chips.length<=1){ productPickerFilters.innerHTML=''; return; }
  productPickerFilters.innerHTML = chips.map(f=>
    `<button type="button" class="picker-chip${active===f.id?' on':''}" role="tab" aria-selected="${active===f.id?'true':'false'}" data-filter="${f.id}">${escHtml(pickerText(f.uk,f.en))}</button>`
  ).join('');
}
function renderProductPickerOptions(revealSelected){
  if(!productPickerCtx) return;
  const q = productPickerSearch.value.trim().toLocaleLowerCase('uk-UA');
  const all = selectList(productPickerCtx.cat, productPickerCtx.keepId).filter(p=>withinLimit(p,productPickerCtx.keepId));
  renderProductPickerFilters(all);
  const activeFilter = PICKER_FILTERS.find(f=>f.id===productPickerCtx.filter) || PICKER_FILTERS[0];
  let filtered = all.filter(activeFilter.fn);
  if(q) filtered = filtered.filter(p=>pickerProductName(p).toLocaleLowerCase('uk-UA').includes(q));

  const day = calcDay(productPickerCtx.day);
  const currentItem = day?.meals[productPickerCtx.mi]?.items.find(it=>it.ci===productPickerCtx.ci);
  const targetKcal = currentItem ? currentItem.g * currentItem.p.k / 100 : 0;
  const alternatives=productPickerCtx.clientSwap?new Map(swapAlternatives(day,productPickerCtx.mi,productPickerCtx.ci,Infinity).map(x=>[x.p.i,x])):null;
  if(alternatives)filtered=filtered.filter(p=>alternatives.has(p.i));
  const recs = (!alternatives && !q && activeFilter.id==='all' && currentItem)
    ? recommendedForSlot(day, productPickerCtx.mi, productPickerCtx.ci, 4)
    : [];
  const recIds = new Set(recs.map(r=>r.p.i));

  const regular = filtered.filter(p=>!p.dish && !recIds.has(p.i));
  const staples = regular.filter(p=>p.core);
  const others = regular.filter(p=>!p.core && !p.rare);
  const occasional = regular.filter(p=>p.rare);
  const dishes = filtered.filter(p=>p.dish && !recIds.has(p.i));
  const uncertainty=p=>{
    if(!p.mayContain?.length)return '';
    const labels={egg:say('яйця','egg'),nuts:say('горіхи','nuts'),soy:say('сою','soy'),
      lactose:say('лактозу','lactose'),gluten:say('глютен','gluten')};
    return '<span class="trace-note">'+say('Може містити ','May contain ')+p.mayContain.map(k=>labels[k]).join(', ')+'</span>';
  };
  const macroLine = p => `<span class="product-macros">${pickerText('Б','P')} ${num1(p.p)} · ${pickerText('Ж','F')} ${num1(p.f)} · ${pickerText('В','C')} ${num1(p.cb)}${p.cuisine?' · ≈'+p.cuisine.minutes+say(' хв',' min'):''}${inSeason(p)?'':say(' · поза сезоном',' · out of season')}</span>`;
  const recOptionHtml = rec => {
    const p = rec.p;
    const reason = pickerText(rec.reason, rec.reason==='готова страва'?'prepared dish':rec.reason==='+білок'?'+protein':rec.reason==='менше жиру'?'lower fat':rec.reason==='+клітковина'?'+fiber':rec.reason==='калорійніше'?'higher kcal':rec.reason==='без готування'?'no cook':'balanced');
    return `<button type="button" class="product-option" role="option" data-i="${escHtml(p.i)}" aria-selected="false">` +
      `<span class="product-option-main"><span>${escHtml(pickerProductName(p))} <em class="product-reason">${escHtml(reason)}</em></span>${macroLine(p)}${uncertainty(p)}</span>` +
      `<span class="product-kcal">≈ ${rec.g} ${portionUnit(p)}</span></button>`;
  };
  const optionHtml = p => {
    const right = productPickerCtx.clientSwap && targetKcal>0 && p.k>0
      ? `≈ ${alternatives.get(p.i).g} ${portionUnit(p)} · ${deltaText(alternatives.get(p.i))}`
      : `${fmt(p.k)} ${pickerText('ккал / 100 г','kcal / 100 g')}`;
    return `<button type="button" class="product-option" role="option" data-i="${escHtml(p.i)}" aria-selected="${p.i===productPickerCtx.keepId?'true':'false'}">` +
      `<span class="product-option-main"><span>${escHtml(pickerProductName(p))}</span>${macroLine(p)}${uncertainty(p)}</span>` +
      `<span class="product-kcal">${right}</span></button>`;
  };
  const groupHtml = (label,items,renderFn,cls='') => items.length
    ? `<div class="product-group-title ${cls}">${label}</div>` + items.map(renderFn).join('')
    : '';
  const html = groupHtml(pickerText('★ Рекомендовано для цього прийому','★ Recommended for this meal'), recs, recOptionHtml, 'product-group-rec')
    + groupHtml(pickerText('Основні','Staples'), staples, optionHtml)
    + groupHtml(pickerText(staples.length?'Інші продукти':'Продукти',staples.length?'Other foods':'Foods'), others, optionHtml)
    + groupHtml(pickerText('Іноді','Occasionally'), occasional, optionHtml)
    + groupHtml(pickerText('Готові страви (≈)','Prepared dishes (≈)'), dishes, optionHtml);
  productPickerList.innerHTML = html || '<div class="product-picker-empty">' + pickerText('Нічого не знайдено','No products found') + '</div>';
  if(revealSelected) requestAnimationFrame(()=>{
    const selected = productPickerList.querySelector('[aria-selected="true"]');
    if(selected) selected.scrollIntoView({block:'nearest'});
  });
}
function positionProductPicker(){
  if(!productPickerCtx || !productPickerCtx.anchor.isConnected){ closeProductPicker(false); return; }
  productPicker.style.left = '';
  productPicker.style.right = '';
  productPicker.style.top = '';
  productPicker.style.bottom = '';
  productPicker.style.width = '';
  productPicker.style.maxHeight = '';
  if(window.matchMedia('(max-width:520px)').matches) return;
  const vv = window.visualViewport;
  const vx = vv ? vv.offsetLeft : 0;
  const vy = vv ? vv.offsetTop : 0;
  const vw = vv ? vv.width : document.documentElement.clientWidth;
  const vh = vv ? vv.height : document.documentElement.clientHeight;
  const rect = productPickerCtx.anchor.getBoundingClientRect();
  const width = Math.min(520, vw-24, Math.max(320,rect.width));
  const left = Math.max(vx+12,Math.min(rect.left,vx+vw-width-12));
  const below = vy+vh-rect.bottom-8;
  const above = rect.top-vy-8;
  productPicker.style.left = left+'px';
  productPicker.style.width = width+'px';
  if(Math.max(below,above)<180){
    productPicker.style.top = (vy+12)+'px';
    productPicker.style.maxHeight = Math.max(120,vh-24)+'px';
  } else if(below>=280 || below>=above){
    productPicker.style.top = (rect.bottom+6)+'px';
    productPicker.style.maxHeight = Math.min(460,below)+'px';
  } else {
    const maxHeight = Math.min(460,above);
    productPicker.style.top = Math.max(vy+12,rect.top-6-maxHeight)+'px';
    productPicker.style.maxHeight = maxHeight+'px';
  }
}
function openProductPicker(anchor, clientSwap=false){
  closeProductPicker(false);
  productPickerCtx = {
    anchor,
    day:state.activeDay,
    mi:+anchor.dataset.m,
    ci:+anchor.dataset.c,
    cat:anchor.dataset.cat,
    filter:'all',
    clientSwap:!!clientSwap,
    keepId:state.days[state.activeDay][+anchor.dataset.m][+anchor.dataset.c].prodId
  };
  anchor.setAttribute('aria-expanded','true');
  byId('swapScope').hidden=clientSwap;
  byId('swapScope').value='item';
  productPicker.hidden = false;
  productPickerSearch.value = '';
  renderProductPickerOptions(true);
  positionProductPicker();
  requestAnimationFrame(()=>productPickerSearch.focus({preventScroll:true}));
}
if(productPickerFilters) productPickerFilters.addEventListener('click',e=>{
  const chip=e.target.closest('.picker-chip');
  if(!chip || !productPickerCtx) return;
  productPickerCtx.filter=chip.dataset.filter||'all';
  renderProductPickerOptions(false);
});
productPickerSearch.addEventListener('input',()=>renderProductPickerOptions(false));
productPickerSearch.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){
    const first=productPickerList.querySelector('.product-option');
    if(first){ e.preventDefault(); first.focus(); }
  }
});
byId('productPickerClose').addEventListener('click',()=>closeProductPicker(true));
productPickerList.addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
  const options=[...productPickerList.querySelectorAll('.product-option')], current=options.indexOf(e.target.closest('.product-option'));
  if(current<0 || !options.length) return;
  e.preventDefault();
  const next=e.key==='Home'?0:e.key==='End'?options.length-1:
    (current+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;
  options[next].focus();
});
productPickerList.addEventListener('click',e=>{
  const option=e.target.closest('.product-option');
  if(!option || !productPickerCtx) return;
  const ctx=productPickerCtx;
  const allowed=selectList(ctx.cat,ctx.keepId).some(p=>p.i===option.dataset.i);
  const comp=state.days[ctx.day] && state.days[ctx.day][ctx.mi] && state.days[ctx.day][ctx.mi][ctx.ci];
  if(!allowed || !comp || !withinLimit(prodById(option.dataset.i),comp.prodId)){ closeProductPicker(false); return; }
  clearAutoFitMsg();
  if(ctx.clientSwap){
    const offer=swapAlternatives(calcDay(ctx.day),ctx.mi,ctx.ci,Infinity).find(x=>x.p.i===option.dataset.i);
    if(!offer || (!offer.close && !confirm(deltaText(offer)+say('. Замінити продукт?','. Replace food?'))))return;
    checkpoint();
    applyClientSwap(ctx.mi, ctx.ci, option.dataset.i);
  }else{
    checkpoint();
    replaceInPlan(ctx.day,ctx.mi,ctx.ci,prodById(option.dataset.i),byId('swapScope').value==='meal');
  }
  closeProductPicker(false);
  renderDay();
  renderShop();
  const trigger=ctx.clientSwap?'.swap-more':'.product-select-btn';
  const button=byId('mealsWrap').querySelector(trigger+'[data-m="'+ctx.mi+'"][data-c="'+ctx.ci+'"]');
  (ctx.clientSwap?button?.closest('details')?.querySelector('summary'):button)?.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && productPickerCtx){ e.preventDefault(); closeProductPicker(true); }
});
document.addEventListener('pointerdown',e=>{
  if(!productPickerCtx || productPicker.contains(e.target) || productPickerCtx.anchor.contains(e.target)) return;
  closeProductPicker(false);
});
window.addEventListener('resize',positionProductPicker);
if(window.visualViewport) window.visualViewport.addEventListener('resize',positionProductPicker);
byId('mealsWrap').addEventListener('click',e=>{
  const toggle=e.target.closest('[data-fold]');
  if(!toggle)return;
  const key=state.activeDay+':'+toggle.dataset.fold;
  const body=byId(toggle.getAttribute('aria-controls'));
  body.hidden=!body.hidden;
  if(body.hidden)foldedMeals.add(key);else foldedMeals.delete(key);
  toggle.setAttribute('aria-expanded',String(!body.hidden));
});
byId('extraBox').ontoggle=()=>{if(byId('extraBox').open)fillDiaryFoods();};
byId('extraForm').onsubmit=e=>{
  e.preventDefault();
  if(!addExtra(state.activeDay,byId('extraFood').value,+byId('extraG').value)){
    alert(say('Перевірте продукт і порцію. Ліміт за тиждень — 500 записів.','Check the food and portion. Weekly limit is 500 entries.'));return;
  }
  clearUndo();renderDay();
};
byId('extraList').onclick=e=>{
  const b=e.target.closest('[data-remove-extra]');
  if(!b)return;
  clearUndo();state.extras.splice(+b.dataset.removeExtra,1);renderDay();
};
byId('mealsWrap').addEventListener('input', e=>{
  const el = e.target;
  if(!el.classList.contains('inpG')) return;
  const focus = setManualGram(el);
  if(focus) scheduleGramRender(focus);
});
byId('mealsWrap').addEventListener('change', e=>{
  const el = e.target;
  if(el.classList.contains('ckEat')||el.classList.contains('portion-percent')) return;   /* чек-лист має власний обробник */
  const mi = +el.dataset.m, ci = +el.dataset.c;
  if(isNaN(mi) || isNaN(ci)) return;
  const comp = state.days[state.activeDay][mi][ci];
  if(el.classList.contains('inpG')){
    clearTimeout(gramInputTimer);
    setManualGram(el, true);
  }
  renderDay(); renderShop();
});
byId('mealsWrap').addEventListener('change', e=>{
  const portion=e.target.closest('.portion-percent');
  if(portion){
    const percent=+portion.value;
    clearUndo();markMeal(state.activeDay,+portion.dataset.m,percent>0,percent);
    renderDay();return;
  }
  const c = e.target.closest('.ckEat'); if(!c) return;
  clearUndo();markMeal(state.activeDay,+c.dataset.m,c.checked);
  renderDay();
});
byId('mealsWrap').addEventListener('click', e=>{
  const favorite=e.target.closest('[data-fav]');
  if(favorite){
    const ids=new Set(state.settings.favorites),id=favorite.dataset.fav;
    if(ids.has(id))ids.delete(id);else ids.add(id);
    clearUndo();setFavorites([...ids]);
    if(ids.has(id)&&state.dishDraft)state.dishDraft.avoid=(state.dishDraft.avoid||[]).filter(x=>x!==id);
    renderDay();return;
  }
  const weighButton=e.target.closest('.weigh-help-btn');
  if(weighButton){
    const meal=calcDay(state.activeDay).meals[+weighButton.dataset.m];
    const item=meal?.items.find(it=>it.ci===+weighButton.dataset.c);
    openWeighGuide(weighTopicForProduct(item?.p),item?.p,weighButton);
    return;
  }
  const mealRegen=e.target.closest('.meal-regen');
  if(mealRegen){
    if(state.days[state.activeDay][+mealRegen.dataset.m].some(x=>x.locked)&&!confirm(say('Замінити зафіксовані порції цього прийому?','Replace the locked portions in this meal?')))return;
    checkpoint();
    const reason=generationBlockReason();
    if(reason){ alert(reason); return; }
    if(genMealForDay(state.activeDay, +mealRegen.dataset.m)){
      clearAutoFitMsg();
      renderDay(); renderShop();
    }
    return;
  }
  const productButton=e.target.closest('.product-select-btn');
  if(productButton){
    openProductPicker(productButton, false);
    return;
  }
  const swapMore=e.target.closest('.swap-more');
  if(swapMore){
    openProductPicker(swapMore, true);
    return;
  }
  const swap=e.target.closest('.swap-option');
  if(swap){
    checkpoint();if(applyClientSwap(+swap.dataset.m,+swap.dataset.c,swap.dataset.i)){
      renderDay();renderShop();
      byId('mealsWrap').querySelector('.swap-more[data-m="'+swap.dataset.m+'"][data-c="'+swap.dataset.c+'"]')?.closest('details')?.querySelector('summary')?.focus({preventScroll:true});
    }
    return;
  }
  const b = e.target.closest('.reset-g'); if(!b) return;
  clearAutoFitMsg();
  checkpoint();clearDayHolds(state.activeDay);Object.assign(state.days[state.activeDay][+b.dataset.m][+b.dataset.c],{customG:null,locked:false});
  renderDay(); renderShop();
});

function menuReadyToShare(){
  return !reviewWeek().reason;
}
byId('btnPrint').addEventListener('click', ()=>{
  if(!menuReadyToShare() || medicalSafety().blocked){
    alert('Для друку потрібне повне меню та профіль, для якого дозволено розрахунок.');
    return;
  }
  buildPrintView(); window.print();
});
byId('btnNutriSnap').addEventListener('click',()=>{
  try{ downloadSnapshot(snapMenu()); }catch(e){ alert(e.message); }
});
byId('btnSave').addEventListener('click', saveToFile);
byId('btnSaveBrowser').addEventListener('click', ()=>{
  if(preview)return;
  try{
    const old=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    if(old&&(old.planId!==state.planId||importedFromLink)){
      if(confirm(say('Завантажити попередню копію у файл перед заміною? Файл містить приватні дані.','Download a backup before replacing? It contains private data.')))downloadSnapshot(old);
      if(!confirm(say('У браузері вже є копія. Замінити її? Скасуйте, щоб залишити попередню.','Replace the existing local copy? Cancel to keep it.')))return;
    }else if(!localPersistenceEnabled&&!confirm(say('Зберегти дані без шифрування на цьому особистому пристрої?','Save unencrypted on this personal device?')))return;
  }catch{if(!confirm(say('Не вдалося прочитати попередню копію. Замінити її?','Cannot read the previous copy. Replace it?')))return;}
  const success=saveLocalNow();
  storageLabel();
  if(success)showStorageStatus(say('Копію збережено в цьому браузері без шифрування.','Copy saved unencrypted in this browser.'));
});
/* Повне обнулення: прибирає збережену копію з цього пристрою й відкриває порожній старт. */
byId('btnResetAll').addEventListener('click', ()=>{
  if(preview) return;
  if(!confirm(say('Обнулити всі дані на цьому пристрої й почати з нуля? Анкета, меню, відмітки з’їденого, вага й check-in зникнуть, і повернути їх не вийде. Посилання від спеціаліста можна буде відкрити знову.',
    'Reset all data on this device and start from scratch? Profile, menu, eaten marks, weight and check-ins will be gone for good. You can open your specialist’s link again.'))) return;
  clearTimeout(saveTimer);
  localPersistenceEnabled=false;
  try{ localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(STORAGE_PREF_KEY); }catch(e){}
  location.replace(location.pathname+location.search);
});
byId('btnForgetLocal').addEventListener('click', ()=>{
  if(confirm('Видалити локальну копію анкети, меню та прогресу з цього браузера? Поточна відкрита сторінка не закриється.')) forgetLocal();
});
async function shareLink(forClient){
  const reason = forClient ? (generationBlockReason() || reviewWeek().reason) : '';
  if(forClient && !reason && reviewWeek().rows.some(r=>r.warn) && !confirm(say('Є дні з відхиленням понад 10%. Передати після перевірки?','Some days deviate by over 10%. Share after review?')))return;
  if(reason){ alert(reason); return; }
  const warning = forClient
    ? 'Створити посилання на спрощений вигляд? Виключені продукти входять у посилання без причин виключення. Воно не міститиме поля імені, талії, медичного скринінгу чи історії прогресу. Нотатка спеціаліста входить у посилання. Кожен власник посилання зможе прочитати меню й базові параметри розрахунку.'
    : 'Створити повне посилання для колеги? Воно міститиме анкету, медичний скринінг, налаштування та меню без шифрування. Надсилайте його лише довіреному отримувачу.';
  if(!confirm(warning)) return;
  if(!/^https?:$/.test(location.protocol)){
    alert(say('Для посилань відкрийте застосунок через вебсервер. Локально можна зберегти PDF або файл.','Open on a web server to create links. PDF and file export work locally.'));return;
  }
  let url;
  try{url=await packStateToUrl(forClient);if(url.length>199900)throw new Error('Завелика програма. Збережіть файл.');}
  catch(err){alert(err.message);return;}
  const msg = forClient
    ? 'Посилання на спрощений вигляд скопійовано. Це не пароль: доступ має кожен, хто отримає посилання.'
    : 'Повне посилання скопійовано. Отримувач зможе змінювати анкету, налаштування та меню.';
  try{ await navigator.clipboard.writeText(url); alert(msg); }
  catch(e){ prompt('Скопіюйте посилання вручну:', url); }
}
byId('btnShare').addEventListener('click', ()=>shareLink(false));
byId('btnShareClient').addEventListener('click', ()=>shareLink(true));
byId('btnLoad').addEventListener('click', ()=>byId('fileInput').click());
byId('fileInput').addEventListener('change', e=>{
  if(e.target.files[0]) loadFromFile(e.target.files[0]);
  e.target.value='';
});
const copyShopBtn = byId('btnCopyShop');
if(copyShopBtn) copyShopBtn.addEventListener('click', async ()=>{
  const text = shoppingListText();
  if(!text){alert(say('Список порожній.','Shopping list is empty.'));return;}
  try{
    await navigator.clipboard.writeText(text);
    const prev = copyShopBtn.textContent;
    copyShopBtn.textContent = window.nutriT ? nutriT('✓ Список скопійовано','✓ Shopping list copied') : '✓ Список скопійовано';
    setTimeout(()=>{ copyShopBtn.textContent = prev; }, 2400);
  }catch(e){
    prompt(window.nutriT ? nutriT('Скопіюйте список покупок:','Copy the shopping list:') : 'Скопіюйте список покупок:', text);
  }
});
byId('btnAddProd').addEventListener('click', ()=>{
  const n = byId('npName').value.trim();
  const k = +byId('npK').value, p = +byId('npP').value||0,
        f = +byId('npF').value||0, c = +byId('npC').value||0;
  const fbRaw = byId('npFib') ? byId('npFib').value.trim() : '';
  const dietVal = byId('npDiet') ? byId('npDiet').value : (state.profile.diet || 'omnivore');
  const unitVal = byId('npUnit') ? byId('npUnit').value : 'g';
  if(['npP','npF','npC'].some(id=>!byId(id).value.trim()||!byId(id).checkValidity()) || k<1||k>950){
    alert(say('Заповніть калорійність та всі БЖВ з етикетки. За відсутності нутрієнта введіть 0.','Enter calories and macros from the label. Use 0 for absent nutrients.'));return;
  }
  if(Math.abs(k-p*4-f*9-c*4)>Math.max(25,0.15*k)&&!confirm(say('Ккал і БЖВ значно відрізняються. Перевірили етикетку?','Calories and macros differ significantly. Did you check the label?')))return;
  if(!n || !k){ alert('Вкажіть назву та калорійність.'); return; }
  const payload = { i:'u'+Date.now(), c:byId('npCat').value, n, k, p, f, cb:c, diet:dietVal, custom:1 };
  if(fbRaw!=='') payload.fb = +fbRaw;
  if(unitVal==='dry') payload.dry = 1;
  else if(unitVal==='raw') payload.raw = 1;
  else if(unitVal==='ml') payload.ml = 1;
  const added = addCustomProduct(payload);
  if(!added){ alert('Перевірте назву та калорійність продукту.'); return; }
  byId('npName').value=''; byId('npK').value=''; byId('npP').value='';
  byId('npF').value=''; byId('npC').value='';
  if(byId('npFib')) byId('npFib').value='';
  if(byId('npUnit')) byId('npUnit').value='g';
  renderDay();
  alert(`Продукт «${added.n}» додано. Тепер він доступний у списках своєї категорії.`);
});

/* ---- вага: додати / видалити ---- */
byId('btnAddW').addEventListener('click', ()=>{
  const d = byId('wDate').value;
  const w = parseFloat(String(byId('wKg').value).replace(',','.'));
  const waistRaw=String(byId('wWaist').value||'').replace(',','.');
  const waist=waistRaw===''?null:parseFloat(waistRaw);
  if(!d || d>localDate() || !w || w<30 || w>300){ alert('Вкажіть дату та вагу (30–300 кг).'); return; }
  if(waist!=null&&(!Number.isFinite(waist)||waist<40||waist>250)){ alert('Талія має бути в межах 40–250 см або лишатися порожньою.'); return; }
  const ex = state.weights.find(e=>e.d===d);
  if(ex){ ex.w=w; if(waist!=null) ex.waist=waist; }
  else state.weights.push({d,w,waist});
  byId('wKg').value=''; byId('wWaist').value='';
  renderWeight(); saveLocal();
});
byId('wList').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  state.weights.splice(+b.dataset.i, 1);
  renderWeight(); saveLocal();
});

/* ---- щотижневий check-in: додати / видалити ---- */
byId('btnAddCheckin').addEventListener('click', ()=>{
  const item={d:byId('ciDate').value,adherence:+byId('ciAdherence').value,
    hunger:+byId('ciHunger').value,energy:+byId('ciEnergy').value,performance:+byId('ciPerformance').value};
  if(item.d>localDate() || !Number.isFinite(isoDay(item.d))){ alert('Вкажіть дату check-in.'); return; }
  if(![item.hunger,item.energy,item.performance].every(v=>v>=1&&v<=5)||item.adherence<0||item.adherence>100){
    alert('Перевірте оцінки check-in.'); return;
  }
  const ex=state.checkins.find(e=>e.d===item.d);
  if(ex) Object.assign(ex,item); else state.checkins.push(item);
  renderWeight(); saveLocal();
});
byId('ciList').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  state.checkins.splice(+b.dataset.i,1);
  renderWeight(); saveLocal();
});

/* ---- новий клієнт ---- */
byId('btnNewClient').addEventListener('click', ()=>{
  if(!confirm('Очистити відкриті дані (анкету, меню, записи ваги та check-in) й почати з чистої анкети?\n' +
    'Порада: перед цим можна зберегти поточну програму у файл.')) return;
  clearTimeout(saveTimer);clearUndo();localPersistenceEnabled=false;importedFromLink=false;personal=false;
  showStorageStatus(say('Нова анкета відкрита у вкладці. Попередня локальна копія зберігається до явної заміни.','New tab-only profile. Your saved copy is kept until replaced.'));
  removeCustomProducts();
  Object.assign(state, DEFAULT_STATE());
  migrateSettings(); safeGenWeek(false); syncFormFromState(); renderExcluded(); renderAll();beginWizard(false,true);
});

/* ---- тема ---- */
const THEME_KEY = 'nutri_theme';
function currentTheme(){
  const set = document.documentElement.getAttribute('data-theme');
  if(set) return set;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(mode){
  if(mode) document.documentElement.setAttribute('data-theme', mode);
  const dark = currentTheme()==='dark';
  byId('btnTheme').textContent = dark ? '☀️' : '🌙';
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', dark ? '#16201d' : '#1f6f73');
}
byId('btnMode').addEventListener('click',switchView);
byId('btnUnlock').addEventListener('click', e=>{e.preventDefault();switchView();});
byId('btnTheme').addEventListener('click', ()=>{
  const next = currentTheme()==='dark' ? 'light' : 'dark';
  applyTheme(next);
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  renderWeight();  /* графік перемальовується під нові кольори */
});
try{
  const saved = localStorage.getItem(THEME_KEY);
  if(saved) document.documentElement.setAttribute('data-theme', saved);
}catch(e){}
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ()=>{
  if(!document.documentElement.getAttribute('data-theme')) applyTheme();
});

// Single reversible menu transaction. Profile, progress and contact notes are separate.
let undoData=null, preview=null, personal=false;
function checkpoint(){
  const {days,settings,done,eaten,percent,extras,pantry,activeDay,week,profile}=state;
  undoData=JSON.stringify({days,settings,done,eaten,percent,extras,pantry,activeDay,week,diet:profile.diet});
  byId('undoPlan').disabled=false;
}
function clearUndo(){undoData=null;byId('undoPlan').disabled=true;}
byId('undoPlan').addEventListener('click',()=>{
  if(!undoData)return;
  const {diet,...prior}=JSON.parse(undoData);
  // Do not undo later nutrition changes when undoing a menu edit.
  for(const key of ['customTdee','correction','offset','gainRate','lossRate','proteinPerKg','fatPct'])
    prior.settings[key]=state.settings[key];
  Object.assign(state,prior);state.profile.diet=diet;
  clearExclusionCache();clearUndo();clearAutoFitMsg();rollWeek();
  syncFormFromState();renderExcluded();renderAll();
});
function rebuild(change){
  const pinned=state.days.flat(2).filter(c=>c.locked).length;
  if((pinned||Object.keys(state.done).length||state.extras.length) && !confirm(say(
    'Зміна перебудує меню та очистить щоденник тижня. Зафіксованих порцій - '+pinned+'. Продовжити?',
    'Rebuilding clears this week’s diary and '+pinned+' locked portions. Continue?'))){syncFormFromState();return;}
  const prior=state.days;
  checkpoint();change();
  const reason=generationBlockReason();
  if(reason){
    byId('undoPlan').click();alert(reason);return;
  }
  resetMeals();genWeek();
  if(pinned){
    const matches=[];
    for(const [di,day] of state.days.entries())for(const meal of day){
      const prev=prior[di].find(m=>m[0].mealId===meal[0].mealId);
      if(!prev)continue;
      for(const [ci,c] of meal.entries()){
        const old=prev[ci],p=prodById(old?.prodId);
        if(old?.locked&&p&&productFitsSlot(p,MEAL_COMPS[c.mealId][ci].cat))matches.push({old,c,p});
      }
    }
    if(matches.length&&confirm(say('Повернути сумісні зафіксовані порції? Кількість - ','Restore compatible locked portions? Count - ')+matches.length))
      for(const {old,c,p} of matches)if(withinLimit(p,c.prodId))Object.assign(c,old);
  }
  clearAutoFitMsg();syncFormFromState();renderExcluded();renderAll();
  return true;
}
function switchView(){
  if(wizard||state.ui.locked&&!preview)return;
  if(preview){
    state=preview;preview=null;clearExclusionCache();
  }else if(isClient())state.ui.mode='pro';
  else{
    const reason=reviewWeek().reason;if(reason){alert(reason);return;}
    if(!personal){
      clearTimeout(saveTimer);
      if(localPersistenceEnabled&&!importedFromLink)persistLocalSnapshot();
      const source=state;
      const payload=clientPayload();
      preview=source;state=JSON.parse(JSON.stringify(source));state.ui.locked=true;
      state.days=payload.d;state.issued=payload.issued;state.weights=[];state.checkins=[];state.profile.name='';resetMeals();
    }
    state.ui.mode='client';state.activeDay=weekday();
  }
  clearUndo();syncFormFromState();renderExcluded();renderAll();
  byId(isClient()?'planBar':'step3').scrollIntoView({block:'start'});
}
byId('previewPlan').onclick=()=>{personal=false;switchView();};
byId('leavePreview').onclick=switchView;
byId('selfPlan').onclick=()=>{personal=!personal;applyMode();if(typeof dishPlanner!=='undefined')dishPlanner.render();saveLocal();};
byId('openPersonal').onclick=switchView;
byId('todayLink').onclick=()=>{rollWeek();state.activeDay=weekday();renderDayTabs();renderDay();};
byId('clientNav').addEventListener('click',e=>{
  const chosen=e.target.closest('a');if(!chosen)return;
  for(const link of byId('clientNav').querySelectorAll('a'))link.removeAttribute('aria-current');
  chosen.setAttribute('aria-current','location');
  if(chosen.getAttribute('href')==='#step4')byId('shopDetails').open=true;
});
byId('quickSave').onclick=()=>byId('btnSaveBrowser').click();
function storageLabel(){
  const saved=localPersistenceEnabled&&!importedFromLink;
  byId('saveStatus').textContent=preview?say('Перегляд • зміни тимчасові','Preview • temporary changes'):
    (saved?say('Збережено на цьому пристрої','Saved on this device'):say('Лише в цій вкладці','This tab only'));
  byId('quickSave').hidden=!!preview||saved;
  byId('leavePreview').hidden=!preview;
  byId('btnSaveBrowser').hidden=!!preview;
  byId('btnForgetLocal').hidden=!!preview||!saved;
  byId('btnResetAll').hidden=!!preview;
  byId('openPersonal').hidden=!personal||isClient();
  byId('selfPlan').textContent=personal?say('Режим тренера','Coach mode'):say('Скласти для себе','Plan for myself');
}
function deltaText(x){
  const signed=n=>(Math.round(n)>0?'+':'')+Math.round(n);
  return signed(x.delta)+say(' ккал · Б ',' kcal · P ')+signed(x.protein)+say(' г',' g');
}
function renderReview(){
  const box=byId('weekReview');
  if(box.hidden||isClient())return;
  const {rows,reason,energy}=reviewWeek();
  const label={k:say('ккал','kcal'),p:say('Білок','Protein'),f:say('Жири','Fat'),c:say('Вуглеводи','Carbs'),fb:say('Клітковина','Fiber')};
  box.innerHTML='<p>'+escHtml(reason||say('План на 7 днів · ккал та БЖВ','7-day review · kcal and macros'))+'</p>'+
    (energy?'<p class="'+(energy.within?'good':'warn')+'">'+say('У середньому за добу ','Daily average ')+fmt(energy.mean)+say(' ккал',' kcal')+' · '+(energy.pct>0?'+':'')+energy.pct.toFixed(1)+'% · '+say('орієнтир ±2%','goal ±2%')+'</p>':'')+
    rows.map(({di,tot,error,gap,warn,severity})=>{
      const msg=error||(warn?label[gap.key]+' '+(gap.pct>0?'+':'')+Math.round(gap.pct)+'%':'✓ '+say('У нормі','On target'));
      return '<button type="button" data-review="'+di+'"><b>'+DAY_SHORT[di]+'</b><span>'+fmt(tot.k)+'</span><span>'+say('Б ','P ')+fmt(tot.p)+'</span><span>'+say('Ж ','F ')+fmt(tot.f)+'</span><span>'+say('В ','C ')+fmt(tot.c)+'</span><span class="'+(error?'bad':warn?severity:'good')+'">'+escHtml(msg)+'</span></button>';
    }).join('')+(reason?'':'<button class="btn primary" id="sendReviewed">'+say('Передати клієнту','Share with client')+'</button>');
}
byId('reviewPlan').onclick=()=>{const b=byId('weekReview');b.hidden=!b.hidden;renderReview();};
byId('weekReview').onclick=e=>{
  const b=e.target.closest('[data-review]');
  if(b){state.activeDay=+b.dataset.review;renderDayTabs();renderDay();byId('daySummary').scrollIntoView({block:'center'});}
  if(e.target.closest('#sendReviewed'))shareLink(true);
};
function batchNote(mi){
  const id=getPlan()[mi].id;
  if(id!=='d')return '';
  const rows=batchPair(state.activeDay);
  if(!rows)return '';
  return '<details class="nv-batch"><summary>'+say('Приготувати разом на вечерю і завтрашній обід','Prepare dinner and tomorrow’s lunch')+'</summary>'+
    rows.map(x=>escHtml(pickerProductName(x.p))+' · <b>'+x.total+' '+portionUnit(x.p)+'</b> ('+x.dinner+' + '+x.lunch+')').join('<br>')+'</details>';
}
function reportText(){
  const end=isoDay(localDate()),start=end-6;
  const date=n=>new Date(n*DAY_MS).toISOString().slice(0,10);
  const ws=normalizeWeightEntries().filter(x=>x.t<=end&&x.t>=start-7);
  const prev=ws.filter(x=>x.t<start),now=ws.filter(x=>x.t>=start);
  const avg=a=>a.reduce((v,x)=>v+x.w,0)/a.length;
  const ci=normalizeCheckins().filter(x=>x.t>=start&&x.t<=end).at(-1);
  const lines=[say('Програма ','Plan ')+state.planId.slice(-6)+' · '+date(start)+' - '+date(end),
    say('Зважувань за 7 днів - ','Weigh-ins in 7 days - ')+now.length];
  if(now.length)lines.push(say('Середня вага ','Mean weight ')+num1(avg(now))+say(' кг',' kg'));
  if(prev.length&&now.length){
    const delta=avg(now)-avg(prev);
    lines.push(say('До попередніх 7 днів ','Change vs prior 7 days ')+(delta>0?'+':'')+num1(delta)+say(' кг',' kg'));
  }
  const waist=now.filter(x=>x.waist!=null).at(-1);
  if(waist)lines.push(say('Талія ','Waist ')+num1(waist.waist)+say(' см',' cm')+' · '+waist.d);
  if(ci)lines.push(say('Дотримання ','Adherence ')+ci.adherence+'% · '+say('голод ','hunger ')+ci.hunger+'/5 · '+say('енергія ','energy ')+ci.energy+'/5 · '+say('тренування ','training ')+ci.performance+'/5');
  if(!planBlock()&&((typeof dishPlanner!=='undefined'&&dishPlanner.activeMode())||dayStructureMatchesPlan())){
    const rows=diaryWeek();
    if(rows.some(r=>r.actual.count)){
      lines.push(say('Поточний тиждень · план / факт · ккал, білки, жири, вуглеводи (г)','This week · plan / actual · kcal, protein, fat, carbs (g)'));
      rows.forEach(({plan,actual},i)=>lines.push((window.nutriLanguage==='en'?window.NUTRI_EN?.[DAY_SHORT[i]]:DAY_SHORT[i])+' · '+
        intakeMetrics().map(([k])=>fmt(plan[k])+' / '+(actual.count?fmt(actual[k]):'—')).join(' · ')));
    }
  }
  return lines.join('\n');
}
byId('coachReport').ontoggle=()=>{
  if(byId('coachReport').open){byId('reportText').value=reportText();byId('reportStatus').textContent='';}
};
byId('copyReport').onclick=async()=>{
  const field=byId('reportText');
  try{await navigator.clipboard.writeText(field.value);byId('reportStatus').textContent=say('Скопійовано','Copied');}
  catch{field.select();byId('reportStatus').textContent=say('Скопіюйте виділений текст','Copy selected text');}
};
for(const key of ['quick','budget','cold','powder']){
  byId(key).onchange=ev=>{
    if(state.ui.locked)return;
    if(typeof dishPlanner!=='undefined'&&dishPlanner.activeMode()){
      state.settings[key]=ev.target.checked;renderAll();return;
    }
    rebuild(()=>{state.settings[key]=ev.target.checked;});
  };
}
byId('strict').onchange=ev=>{
  checkpoint();state.settings.strict=ev.target.checked;if(!wizard)fixExcludedInDays();renderAll();
};
byId('ingredients').onchange=ev=>{state.settings.ingredients=ev.target.checked;renderShop();saveLocal();};
byId('shopList').onchange=e=>{
  const item=e.target.closest('.pantry');if(!item)return;
  const pantry=new Set(state.pantry);
  if(item.checked)pantry.add(item.value);else pantry.delete(item.value);
  clearUndo();state.pantry=[...pantry];saveLocal();
};
window.addEventListener('pagehide',()=>{
  if(!wizard&&!preview&&!importedFromLink&&localPersistenceEnabled){clearTimeout(saveTimer);persistLocalSnapshot();}
});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && state.week!==monday()){rollWeek();clearUndo();renderAll();}
});

function profileTargets(){
  const t=calcTargets();
  return {goal:state.profile.goal,diet:state.profile.diet,kcal:t.kcal,prot:t.prot};
}
function needsNewMenu(before,after=profileTargets()){
  return before.goal!==after.goal||before.diet!==after.diet||
    Math.abs(after.kcal/before.kcal-1)>=0.05||Math.abs(after.prot/before.prot-1)>=0.10;
}
function beginWizard(self,fresh=false){
  if(isClient())return;
  byId('btnNewClient').hidden=fresh;
  clearTimeout(saveTimer);
  if(localPersistenceEnabled&&!importedFromLink)persistLocalSnapshot();
  for(const id of ['fAge','fHeight','fWeight','fWaist']){ byId(id).setAttribute('aria-invalid','false'); byId(id+'Error').textContent=''; }
  /* Нова анкета починається з порожніх віку, зросту й ваги, щоб меню не склалося на чужі цифри. */
  if(fresh&&!importedFromLink){ state.profile.blank=[...BASIC_FIELDS]; syncFormFromState(); renderBmi(calcTargets()); }
  wizard={fresh,page:1,prior:JSON.stringify(state),before:profileTargets()};
  personal=self;
  document.body.dataset.screen='profile';
  byId('healthScreen').open=Object.values(state.profile.health||{}).some(Boolean);
  syncHealthScreen();
  byId('exclBlock').open=true;
  byId('formAlert').textContent='';
  applyMode();
  byId('wizardHeading').focus();
}
function showWizardPage(){
  const page=wizard.page;
  if(typeof dishPlanner!=='undefined')dishPlanner.wizardStock(page===3&&personal&&(wizard.fresh||dishPlanner.activeMode()));
  const sections=[['basics','bmiRow'],['activity','goalBox','actNote'],['restrictions']];
  sections.forEach((ids,i)=>ids.forEach(id=>byId(id).hidden=page!==i+1));
  const labels=[say('Основні дані','Basic details'),say('Активність і ціль','Activity and goal'),say('Харчування та здоров’я','Diet and health')];
  byId('wizardTitle').textContent=page+' / 3   ·   '+labels[page-1];
  byId('wizardProgress').value=page;
  byId('wizardNext').textContent=page<3?say('Далі','Next'):wizard.fresh?say('Скласти меню','Create menu'):say('Застосувати','Apply');
  byId('wizardCancel').hidden=wizard.fresh;
  byId('wizardBack').hidden=!wizard.fresh&&page===1;
}
function finishWizard(cancel){
  if(cancel){
    state=JSON.parse(wizard.prior);clearExclusionCache();rollWeek();
    personal=!!state.ui.personal;
  }else{
    const reason=generationBlockReason();
    if(reason){byId('formAlert').textContent=reason;return;}
    if(personal&&typeof dishPlanner!=='undefined'&&!byId('wizardStock').hidden&&!dishPlanner.validateStock())return;
    if(wizard.fresh||needsNewMenu(wizard.before)){
      if(!rebuild(()=>{}))return;
    }else{
      const affected=Object.values(state.eaten).some(meal=>meal.some(c=>{
        const p=prodById(c.prodId);
        return !p||!foodAllowed(p,excludedSet())||!dietAllows(p);
      }));
      if(affected&&!confirm(say('Нові обмеження змінять уже записані прийоми та знімуть їхні відмітки. Продовжити?',
        'New restrictions will replace logged meals and clear their checkmarks. Continue?')))return;
      fixExcludedInDays();
    }
    if(wizard.fresh&&personal){
      state.activeDay=weekday();
      if(typeof dishPlanner!=='undefined'){dishPlanner.setMode('dishes');dishPlanner.initialize();}
    }
  }
  document.body.dataset.screen=cancel&&wizard.fresh?'welcome':'menu';
  wizard=null;
  byId('step2').hidden=true;byId('toggleTargets').setAttribute('aria-expanded','false');
  clearUndo();clearAutoFitMsg();syncFormFromState();renderExcluded();renderAll();
  byId('planBar').scrollIntoView({block:'start'});
}
byId('forMe').onclick=()=>beginWizard(true,true);
byId('forClient').onclick=()=>{beginWizard(false,true);if(typeof dishPlanner!=='undefined')dishPlanner.setMode('pro');};
byId('loadStart').onclick=()=>byId('fileInput').click();
byId('editProfile').onclick=()=>beginWizard(personal);
byId('wizardCancel').onclick=()=>finishWizard(true);
byId('wizardBack').onclick=()=>{
  if(wizard.page===1)return finishWizard(true);
  wizard.page--;byId('formAlert').textContent='';showWizardPage();byId('wizardHeading').focus();
};
byId('wizardNext').onclick=()=>{
  if(wizard.page===1&&state.profile.blank?.length){
    const field=byId({age:'fAge',height:'fHeight',weight:'fWeight'}[state.profile.blank[0]]);
    byId('formAlert').textContent=byId(field.id+'Error')?.textContent||say('Укажіть вік, зріст і вагу.','Enter your age, height and weight.');
    field.focus();return;
  }
  if(wizard.page===1&&(state.profile.ageRestricted||state.profile.age==null||state.profile.age>90)){
    byId('formAlert').textContent=say('Укажіть вік від 18 до 90 років.','Enter an age between 18 and 90.');
    byId('fAge').focus();return;
  }
  if(wizard.page===3)return finishWizard(false);
  wizard.page++;byId('formAlert').textContent='';showWizardPage();byId('wizardHeading').focus();
};
byId('toggleTargets').onclick=()=>{
  const section=byId('step2');
  section.hidden=!section.hidden;
  byId('toggleTargets').setAttribute('aria-expanded',String(!section.hidden));
  if(!section.hidden)section.scrollIntoView({block:'start'});
};


/* ============ СТАРТ ============ */
(async ()=>{
const fromLink = await unpackStateFromHash();
const invalidLink=!fromLink && location.hash.startsWith('#p=');
const loaded=!fromLink && loadLocal();
let resumed=false;
if(fromLink && state.ui.locked){
  try{
    const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    if(disk?.planId===state.planId && disk.ui?.locked && confirm(say(
      'Відкрити збережену копію цієї програми з вашими відмітками? Скасувати - показати версію з посилання.',
      'Open your saved copy with checkmarks? Cancel to open the linked version.')))resumed=loadLocal();
  }catch{/* Link still works when storage is unavailable. */}
}
/* Клієнтське посилання зберігається на пристрої одразу, щоб відмітки й вага не зникали після оновлення сторінки.
   Іншу програму, вже збережену тут, не перезаписуємо: для неї лишається кнопка збереження з попередженням. */
let autoSaved=false;
if(fromLink && state.ui.locked && !resumed){
  try{ if(!localStorage.getItem(STORAGE_KEY)) autoSaved=saveLocalNow(); }catch{/* No storage: the link still works in this tab. */}
}
personal=(isClient()||!!state.ui.personal)&&!state.ui.locked;
document.body.dataset.screen=fromLink||loaded?'menu':'welcome';
migrateSettings();
sanitizeProfile();
ensureDays();
syncFormFromState();
renderExcluded();
renderAll();
if(invalidLink) showStorageStatus('Не вдалося відкрити програму. Перевірте адресу або попросіть спеціаліста створити нове посилання.',true);
if(autoSaved){
  showStorageStatus(say('Програму збережено на цьому пристрої. Відмітки, вага й check-in зберігаються автоматично. Почати з нуля можна кнопкою «Обнулити дані» внизу сторінки.',
    'The program is saved on this device. Marks, weight and check-ins save automatically. To start over, use “Reset data” at the bottom of the page.'));
}else if(fromLink&&!resumed){
  showStorageStatus('Програму відкрито з посилання без перезапису локального профілю. Щоб зберегти її на цьому пристрої, натисніть відповідну кнопку нижче.');
}
})();
/* дата за замовчуванням — сьогодні (локальний час) */
{ const t = new Date();
  const today=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
  byId('wDate').value = today; byId('ciDate').value = today; }
/* PWA: працює, коли сайт відкрито за https-посиланням */
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
