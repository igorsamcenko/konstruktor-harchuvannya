(()=>{'use strict';
const LANG_KEY='nutri_language', E=window.NUTRI_EN||{};
let language='uk', observer=null, busy=false, scheduled=false;
const texts=new WeakMap(), attrs=new WeakMap();
const hasUk=s=>/[А-Яа-яІіЇїЄєҐґ]/.test(s||'');
const exactExtra={
  'ІМТ не розрізняє м’язи та жир, тому ярлик надлишкової ваги не застосовується. Білок і жири рахуються зі скоригованої ваги з більшою поправкою на м’язову масу. Для контролю орієнтуйтесь на талію відносно зросту та, за можливості, вимір складу тіла.':'BMI does not distinguish muscle from fat, so no excess-weight label is applied. Protein and fat use an adjusted weight with a larger allowance for muscle mass. Monitor waist-to-height ratio and, when available, body composition.',
  'ІМТ не розрізняє м’язи та жир, тому ярлик надлишкової ваги не застосовується. Білок і жири рахуються зі скоригованої ваги з більшою поправкою на м’язову масу. Водночас співвідношення талії до зросту вище 0,5 — оцініть склад тіла та кардіометаболічні фактори окремо.':'BMI does not distinguish muscle from fat, so no excess-weight label is applied. Protein and fat use an adjusted weight with a larger allowance for muscle mass. The waist-to-height ratio is above 0.5, so assess body composition and cardiometabolic factors separately.',
  'ІМТ не розрізняє м’язи та жир, тому ярлик надлишкової ваги не застосовується. Норми білка й жирів рахуються від фактичної ваги. Для контролю орієнтуйтесь на талію відносно зросту та, за можливості, вимір складу тіла.':'BMI does not distinguish muscle from fat, so no excess-weight label is applied. Protein and fat targets use actual body weight. Monitor waist-to-height ratio and, when available, body-composition measurements.',
  'ІМТ не розрізняє м’язи та жир, тому ярлик надлишкової ваги не застосовується. Норми білка й жирів рахуються від фактичної ваги. Водночас співвідношення талії до зросту вище 0,5 — оцініть склад тіла та кардіометаболічні фактори окремо.':'BMI does not distinguish muscle from fat, so no excess-weight label is applied. Protein and fat targets use actual body weight. The waist-to-height ratio is above 0.5, so assess body composition and cardiometabolic factors separately.',
  'ІМТ — скринінговий показник, а не діагноз: він не відрізняє жир від м’язів. Інтерпретуйте його разом із талією відносно зросту, анамнезом і, за можливості, складом тіла.':'BMI is a screening measure, not a diagnosis: it does not distinguish fat from muscle. Interpret it alongside waist-to-height ratio, medical history and, when available, body composition.',
  'Вага утримується на поточному рівні.':'Weight is expected to remain stable.',
  'Білок за прийомами:':'Protein per meal:',
  'для синтезу м’язового білка основні прийоми бажано наповнювати на 20–40 г (≈0,25–0,4 г/кг).':'main meals ideally provide 20–40 g (≈0.25–0.4 g/kg) to support muscle-protein synthesis.',
  'Продукти в межах однієї категорії взаємозамінні — можна міняти місцями, зберігаючи вказану порцію.':'Foods within the same category are interchangeable; swap them while keeping the listed portion.',
  'Програма має рекомендаційний характер і не замінює консультацію лікаря.':'This plan is for guidance and does not replace medical advice.'
};
Object.assign(E,exactExtra);
/* Продукти, додані пізніше, мають англійську назву у власному записі. */
for(const p of [...PRODUCTS,...Object.values(RECIPE_PANTRY)])if(p.en&&!E[p.n])E[p.n]=p.en;
Object.assign(E,{
  'Налаштуйте план під себе':'Personalize your plan',
  'Оберіть комфортний режим харчування. Після зміни параметрів калорійність, порції та список покупок перерахуються автоматично.':'Choose a comfortable eating routine. Calories, portions and the shopping list recalculate automatically when you change these settings.',
  'Для підтримки ваги темп не задається — раціон орієнтується на ваші добові витрати.':'No rate is needed for maintenance — the plan follows your estimated daily expenditure.',
  '↺ Повернути рекомендовані значення':'↺ Restore recommended settings',
  'Професійні норми білка та жирів залишаться без змін.':'Professional protein and fat targets will remain unchanged.',
  'Професійні параметри розрахунку':'Professional calculation settings',
  'Ці коефіцієнти впливають на розподіл макронутрієнтів. Їх змінює спеціаліст з урахуванням стану здоров’я, цілі та складу тіла.':'These coefficients affect macronutrient distribution. A professional adjusts them for health status, goals and body composition.'
});
Object.assign(E,{
  'Продукти в кожному списку — рівноцінні за калорійністю: змінюйте будь-який, а грами перерахуються автоматично. Грами можна відредагувати вручну (кнопка ↺ повертає авторозрахунок). У кінці кожного списку є група «Страви» — борщ і рагу серед овочів, вареники й деруни серед гарнірів, голубці й сирники серед білкових; їхні калорії приблизні (≈), бо залежать від рецепта.':'Foods in each list are calorie-equivalent: choose any item and portions recalculate automatically. You can edit grams manually; ↺ restores the automatic portion. The “Dishes” group contains prepared recipes whose calories are approximate (≈) because they depend on the recipe.'
});
Object.assign(E,{
  'Торт «Наполеон»':'Napoleon cake',
  'Торт «Спартак»':'Spartak cake',
  'Торт «Прага»':'Prague cake',
  'Сметанник':'Smetannik sour-cream cake',
  'Еклер з кремом':'Cream eclair',
  'Трубочка зі згущеним молоком':'Wafer tube with condensed milk',
  'Пахлава':'Baklava',
  'Макарон':'Macaron',
  'Донат':'Donut',
  'Тістечко «Картопля»':'Kartoshka cake pop'
});
Object.assign(E,{
  'M&M’s з арахісом':'Peanut M&M’s',
  'Milka молочний шоколад':'Milka milk chocolate',
  'Попкорн солодкий':'Sweet popcorn',
  'Батончик мюслі':'Muesli bar',
  'Батончик протеїновий шоколадний':'Chocolate protein bar',
  'Кукурудзяні палички солодкі':'Sweet corn puffs',
  'Fanta апельсин':'Fanta orange',
  'Лимонад солодкий':'Sweet lemonade',
  'Холодний чай солодкий':'Sweet iced tea',
  'Сік мультифрукт':'Multifruit juice',
  'Нектар фруктовий':'Fruit nectar',
  'Енергетичний напій класичний':'Classic energy drink',
  'Кава 3-в-1':'3-in-1 coffee',
  'Какао готове солодке':'Sweet ready-to-drink cocoa',
  'батончик':'bar',
  'пач.':'pack',
  'порц.':'serving',
  'плитка':'bar',
  'банка':'can',
  'пляшка':'bottle',
  'склянка':'glass',
  'стік':'stick',
  '(напій)':'(drink)'
});
Object.assign(E,{
  'Підказки балансу':'Balance hints',
  'Вирівняти БЖВ дня':'Balance day macros',
  'Підкоригувати порції або замінити окремі позиції базовими продуктами, щоб день точніше влучив у норму':'Adjust portions or swap individual items with everyday staples to bring the day closer to targets',
  'Баланс дня вирівняно.':'Day macros balanced.',
  'День уже збалансований.':'The day is already balanced.',
  'Порції вже близькі до норми — точкові правки не дадуть відчутно кращого результату без зміни всього дня.':'Portions are already close to targets — small tweaks will not meaningfully improve the balance without rebuilding the day.',
  'Найбільше відхилення:':'Largest deviation:',
  'Порція':'Portion',
  'Баланс дня тримається красиво':'The day is nicely balanced',
  'День майже зібраний, залишились дрібні штрихи':'The day is almost set; just small tweaks left',
  'Є що підкрутити, але день легко врівноважити':'There is something to tune, but the day is easy to balance',
  'в нормі':'on target',
  'бракує':'low',
  'надлишок':'high',
  'Білкова опора дня зібрана добре.':'Protein support is set up well.',
  'Білку ще не вистачає для ситості й відновлення. Додай курку, рибу, яйця, сир або грецький йогурт.':'Protein is still low for satiety and recovery. Add chicken, fish, eggs, cottage cheese or Greek yogurt.',
  'Білка понад ~2,2 г/кг: більше вже не додає користі для м’язів. Якщо калорії тиснуть, зменш м’ясо, сир або порцію протеїнового продукту.':'Protein is above ~2.2 g/kg: more adds no further muscle benefit. If calories are tight, reduce meat, cottage cheese or another protein portion.',
  'з запасом':'generous',
  'Жири в безпечному коридорі (20–35% калорій).':'Fats are within the safe range (20–35% of calories).',
  'Жирів малувато для гормонів і засвоєння вітамінів. Додай 5–10 г олії, горіхів, авокадо або жирної риби.':'Fats are a bit low for hormones and vitamin absorption. Add 5–10 g oil, nuts, avocado or fatty fish.',
  'Жири дають понад 35% калорій дня. Зменш олію, горіхи, сир, майонез або жирніше м’ясо.':'Fats provide over 35% of today’s calories. Reduce oil, nuts, cheese, mayonnaise or fattier meat.',
  'Енергія дня зібрана рівно.':'Daily energy is lined up well.',
  'Вуглеводів малувато для енергії. Додай крупу, картоплю, хліб, фрукти або трохи збільш гарнір.':'Carbs are a bit low for energy. Add grains, potatoes, bread, fruit or slightly increase the side dish.',
  'Вуглеводи вийшли вперед. Підріж гарнір, хліб, солодке або обери менш вуглеводний перекус.':'Carbs are running ahead. Trim the side dish, bread or sweets, or choose a lower-carb snack.',
  'Клітковина закриває мінімум дня.':'Fiber covers the daily minimum.',
  'Клітковини бракує для ситості й травлення. Додай овочі, ягоди, бобові або цільнозерновий продукт.':'Fiber is low for satiety and digestion. Add vegetables, berries, legumes or a whole-grain food.',
  'Клітковини достатньо. Якщо є здуття, піднімай її поступово й не забувай про воду.':'Fiber is sufficient. If bloating appears, increase it gradually and keep fluids up.'
});
Object.assign(E,{
  "крупи, макарони й бобові — сухими; м'ясо, рибу та субпродукти — сирими (після готування маса меншає на 25–30% у м'яса та ~20% у риби); овочі й фрукти — очищеними.":"grains, pasta and legumes — dry; meat, fish and offal — raw (cooking reduces meat weight by 25–30% and fish by about 20%); vegetables and fruit — after trimming.",
  "— рахуються всі напої (вода, чай, кава, компот, юшка); ще ≈0,5 л надходить із їжею.":"— all drinks count (water, tea, coffee, compote and broth); about 0.5 L also comes from food."
});
Object.assign(E,{
  'Стільки ви витрачаєте за добу — раціон утримує вагу та форму на місці.':'This matches your daily expenditure, keeping weight and body composition stable.',
  'Перетворіть профіцит калорій на м’язовий прогрес':'Turn a calorie surplus into muscle progress',
  'Профіцит працює найкраще разом із послідовним силовим стимулом. Після звернення Ігор сформує програму з прогресією навантаження під ваш рівень і можливості.':'A surplus works best with consistent resistance training. After you get in touch, Ihor will build a progressive program around your level and capabilities.',
  '— співвідношення вище рекомендованого':'— ratio above the recommended range',
  'врахована':'considered',
  'Норма клітковини':'Fiber target',
  '— нарощуйте її поступово (по 5 г на тиждень) і збільшуйте воду, інакше буде здуття.':'— increase it gradually (about 5 g per week) and drink more fluids to limit bloating.',
  'Ваша програма харчування':'Your nutrition program',
  'Норми, меню на тиждень і список покупок. Продукти в межах одного рядка рівноцінні — можна міняти місцями, зберігаючи вказану порцію.':'Targets, weekly menu and shopping list. Foods in the same row are interchangeable — swap them while keeping the listed portion.',
  "з'їдено":'eaten'
});
Object.assign(E,{
  'Сьогодні':'Today','Покупки':'Shopping','Прогрес':'Progress','Перегляд клієнта':'Client preview',
  'До редактора':'Back to editor','Зберегти на пристрої':'Save on device','Скласти для себе':'Plan for myself',
  'Продукти, яких уникаю':'Foods to avoid','Без яєць':'No eggs','Без сої':'No soy',
  'Без горіхів та арахісу':'No tree nuts or peanuts',
  'Обережний добір без власних продуктів, солодощів і частини сумішей':'Use a narrower selection without custom items, sweets and some blends',
  'Враховуємо відомі складники рецептів. За алергії завжди перевіряйте етикетку, склад та можливі сліди. Фільтри не гарантують відсутності алергенів.':'Known recipe ingredients are checked. For allergies, verify the label, ingredients and possible traces. Filters cannot guarantee the absence of allergens.',
  'Десерт окремо від основних прийомів':'Separate dessert',
  'Прості бюджетні продукти':'Budget staples','Менше готування':'Less cooking',
  'Обід без підігріву':'Lunch without reheating','Дозволити гороховий протеїн':'Allow pea protein powder',
  'Ці побажання враховуються при генерації. Виключення мають пріоритет.':'Preferences guide selection. Exclusions take priority.',
  'Як редагувати меню':'How to edit meals',
  'Зірочка додає продукт до улюблених. Ручна вага фіксує порцію під час вирівнювання. Кнопка ↺ повертає автоматичну порцію. Після заміни перевірте підсумок дня.':'Star favorite foods. Enter a weight to lock it when balancing. Use ↺ to reset a portion. Check daily totals after a swap.',
  '↶ Скасувати':'↶ Undo','Перевірити тиждень':'Review week','Відкрити мій день':'Open my day',
  'Дії з меню':'Menu actions','Передати клієнту':'Share with client',
  'Розкласти домашні страви на інгредієнти':'Show ingredients for homemade dishes',
  'Кількості для рецептів орієнтовні. Позначте, що вже є вдома. Ці позиції не потраплять до скопійованого списку.':'Recipe amounts are approximate. Check items already at home to omit them from the copied list.',
  'Звіт тренеру за 7 днів':'7-day coach report','Скопіювати звіт':'Copy report','Звіт тренеру':'Coach report',
  'Тофу твердий':'Firm tofu','Текстурат із сої':'Textured soy protein',
  'Поправка +8% до оцінки обміну є припущенням застосунку. Вказана вручну підтримка має пріоритет.':'The +8% adjustment is an app assumption. Your manually entered maintenance takes priority.',
  'Індивідуальний розрахунок калорійності та БЖВ і побудова тижневого меню з гнучкими замінами. Виберіть продукт зі списку, і грами перерахуються автоматично.':'Set calorie and macro targets and build a weekly plan. Select a food to recalculate portions.',
  'Норми, меню на тиждень і список покупок. Якщо доступна заміна продукту, застосунок покаже її порцію.':'Your targets, weekly meals and groceries. Each available swap includes its portion.',
  'Вносьте вагу 3–7 разів на тиждень в однакових умовах, бажано зранку після туалету. Застосунок згладить добові коливання. Для збереження після закриття вкладки увімкніть локальну копію.':'Record your weight 3–7 times a week under consistent conditions. Enable local saving to keep entries after closing this tab.',
  'Смаколики — це запланований десерт у межах денної норми: частка калорій виділяється на солодке/улюблене, а основні прийоми пропорційно зменшуються. За 0% десерт вимкнено.':'Dessert uses part of the daily budget and reduces other meals proportionally. Set 0% to disable.',
  'Програму відкрито з посилання без перезапису локального профілю. Щоб зберегти її на цьому пристрої, натисніть відповідну кнопку нижче.':'The linked plan has not overwritten your local copy. Use Save on device to keep it.'
});
function core(value){
  const key=String(value).replace(/\s+/g,' ').trim();
  if(!key)return key;
  if(E[key])return E[key];
  const suffix=key.match(/^(.*?) \((суха|сира) вага\)$/);
  if(suffix)return (E[suffix[1]]||suffix[1])+(suffix[2]==='суха'?' (dry weight)':' (raw weight)');
  if(key.startsWith('💡 ')&&E[key.slice(3)])return '💡 '+E[key.slice(3)];
  /* «Порція · Обід · Lemon»: назва продукту вже перекладена, підпис і прийом їжі ще ні. */
  const field=key.match(/^(Вибрати продукт|Порція) · (.+)$/);
  if(field){
    const meals={'Сніданок':'Breakfast','Обід':'Lunch','Вечеря':'Dinner','Перекус':'Snack','Перекус 1':'Snack 1','Перекус 2':'Snack 2','Смаколик':'Treat'};
    return (field[1]==='Порція'?'Portion':'Choose a food')+' · '+field[2].split(' · ').map(x=>meals[x]||E[x]||x).join(' · ');
  }
  const state=key.match(/^(Білки|Жири|Вуглеводи|Клітковина|Калорії): (.+)$/);
  if(state){
    const left={'Білки':'Protein','Жири':'Fat','Вуглеводи':'Carbohydrates','Клітковина':'Fiber','Калорії':'Calories'}[state[1]];
    const right={'в нормі':'on target','бракує':'too low','надлишок':'too high','з запасом':'above target'}[state[2]]||(/^[\d.,]+ ?%$/.test(state[2])?state[2]:null);
    if(right)return left+': '+right;
  }
  let s=key;
  const pairs=[
    ['Автоматичне складання призупинено.','Automatic generation is paused.'],
    ['Позначено:','Selected:'],['Потрібне індивідуальне погодження з лікарем або профільним дієтологом.','Individual review by a physician or qualified dietitian is required.'],
    ['вагітність або грудне вигодовування','pregnancy or breastfeeding'],['захворювання нирок','kidney disease'],
    ['Розлад харчової поведінки (РХП) зараз або в анамнезі','current or previous eating disorder'],['баріатрична операція','bariatric surgery'],
    ['діабет або цукрознижувальна терапія','diabetes or glucose-lowering medication'],['препарати GLP-1','GLP-1 medication'],
    ['вік до 18 років','age under 18'],['ІМТ нижче 18,5 при цілі схуднення','BMI below 18.5 with a fat-loss goal'],
    ['Меню не генерується:','The menu cannot be generated:'],['немає дозволених продуктів у категоріях','there are no allowed foods in these categories'],
    ['Виключення не будуть обійдені автоматично.','Exclusions will never be bypassed automatically.'],
    ['Мало варіантів для ротації:','Few options for rotation:'],
    ['Веганський профіль використовує лише явно позначені рослинні продукти.','The vegan profile uses only explicitly tagged plant foods.'],
    ['Окремо перевірте B12, кальцій, йод, залізо, цинк та омега-3: цей конструктор не підтверджує їх повне покриття.','Review B12, calcium, iodine, iron, zinc and omega-3 separately: this builder does not confirm complete coverage.'],
    ['Розрахована калорійність нижча за оцінений BMR','Calculated intake is below estimated BMR'],
    ['BMR не використовується як жорстка межа, але це сигнал переглянути активність, заданий темп і переносимість раціону.','BMR is not used as a hard floor, but this is a prompt to review activity, the selected rate and plan tolerance.'],
    ['Запитаний темп схуднення автоматично зменшено: діють межі до 1% маси тіла на тиждень і до 25% добових витрат.','The requested loss rate was reduced automatically: limits of 1% body weight per week and 25% of daily expenditure apply.'],
    ['Білок обмежено до','Protein was capped at'],['не більше 35% енергії','no more than 35% of energy'],
    ['щоб надмірна норма не витіснила жири та вуглеводи.','so an excessive target does not displace fats and carbohydrates.'],
    ['Коефіцієнт активності:','Activity factor:'],['рух протягом дня і тренування рахуються окремо','daily movement and training are calculated separately'],['(діапазон 1,25–2,10)','(range 1.25–2.10)'],[', з +8% поправкою на виражену м’язову масу',', with a +8% adjustment for high muscle mass'],['Якщо ви вже знаєте свою реальну підтримку з досвіду, її можна вказати в «Налаштуйте план під себе», або через 2–3 тижні відкалібрувати за трендом ваги в розділі «Прогрес».','If you already know your actual maintenance calories, you can enter them in “Personalize your plan”, or calibrate after 2–3 weeks from your weight trend in “Progress”.'],['підтримка відкалібрована:','calibrated maintenance:'],['(+8% м’яз.)','(+8% muscle)'],['Застосувати','Apply'],
    ['розрахункової ваги','calculation weight'],['м’язова статура врахована','athletic build considered'],['М’язова статура','Athletic build'],['Розрахункова вага','Calculation weight'],['Норми білка та жирів рахуються на скориговану вагу:','Protein and fat targets use an adjusted weight:'],
    ['Талія','Waist'],['до зросту','height ratio'],['ІМТ','BMI'],['Калорії та БЖВ у нормі','Calories and macros are on target'],['Невелике відхилення:','Small deviation:'],['Значне відхилення:','Large deviation:'],
    ["З'їдено",'Eaten'],['вчорашня вечеря, лише розігріти',"yesterday's dinner, reheat only"],['Страви (≈)','Dishes (≈)'],['г сух.','g dry'],['г сир.','g raw'],['мл','ml'],['(суха вага)','(dry weight)'],['(сира вага)','(raw weight)'],['(напій)','(drink)'],
    ['Ціль:','Goal:'],['схуднення','fat loss'],['у референсі','within reference'],['Розподіл калорій:','Calorie distribution:'],['очікуваний темп','expected rate'],['Рідина:','Fluids:'],['на день','per day'],[' р.',' y.o.'],['за весь час','overall'],['Зараз:','Current:'],['Початок:','Start:'],['Додайте перший запис ваги — і тут з’явиться графік динаміки.','Add your first weight entry to see a trend chart.'],['Додайте ще один запис — і побачите графік динаміки.','Add one more entry to see the trend chart.'],
    ['Як приготувати:','How to prepare:'],['Повернути авторозрахунок','Restore automatic calculation'],['Повернути продукт','Restore food'],['Видалити запис','Delete entry'],['будь-коли','any time'],['ст. л.','tbsp'],['скиб.','slices'],['шт.','pcs'],["(позначка «g dry»); м'ясо, рибу та субпродукти —",'(marked “g dry”); meat, fish and offal —']
  ];
  for(const [a,b] of pairs)s=s.split(a).join(b);
  s=s.replace(/— рахуються всі напої \(вода, чай, кава, компот, юшка\); ще ≈(.*?) л надходить із їжею\./,'— all drinks count (water, tea, coffee, compote and broth); about $1 L also comes from food.');
  const letters='А-Яа-яІіЇїЄєҐґ';
  const words=[['Понеділок','Monday'],['Вівторок','Tuesday'],['Середа','Wednesday'],['Четвер','Thursday'],['П’ятниця','Friday'],['Субота','Saturday'],['Неділя','Sunday'],['калорії','calories'],['білки','protein'],['білок','protein'],['жири','fat'],['вуглеводи','carbohydrates'],['клітковина','fiber'],['ціль','target'],['із','of'],['прийомів','meals'],['прийоми','meals'],['мінімум','minimum'],['підтримка','maintenance'],['дефіцит','deficit'],['профіцит','surplus'],['складено','created'],['чоловік','male'],['жінка','female'],['Продукти','Foods'],['Грами','Grams'],['Витрати','Expenditure'],['активність','activity'],['смаколики','treats']];
  for(const [a,b] of words)s=s.replace(new RegExp('(?<!['+letters+'])'+a+'(?!['+letters+'])','g'),b);
  s=s.replace(/кг\/тиждень/g,'kg/week').replace(/ккал/g,'kcal');
  s=s.replace(/(?<![А-Яа-яІіЇїЄєҐґ])кг(?![А-Яа-яІіЇїЄєҐґ])/g,'kg');
  s=s.replace(/(?<![А-Яа-яІіЇїЄєҐґ])г(?![А-Яа-яІіЇїЄєҐґ])/g,'g');
  s=s.replace(/(?<![А-Яа-яІіЇїЄєҐґ])мл(?![А-Яа-яІіЇїЄєҐґ])/g,'ml');
  s=s.replace(/(?<![А-Яа-яІіЇїЄєҐґ])л(?![А-Яа-яІіЇїЄєҐґ])/g,'L');
  s=s.replace(/(?<![А-Яа-яІіЇїЄєҐґ])см(?![А-Яа-яІіЇїЄєҐґ])/g,'cm');
  s=s.replace(/Це на (.*?) kcal менше за ваші добові витрати — темп, за якого вага знижується поступово, без втрати м’язів\./,'This is $1 kcal below daily expenditure — a gradual rate designed to preserve muscle.');
  s=s.replace(/Це на (.*?) kcal більше за ваші добові витрати — помірний surplus для росту м’язів без зайвого жиру\./,'This is $1 kcal above daily expenditure — a moderate surplus for muscle gain without unnecessary fat.');
  s=s.replace(/Випивати (.*?) L рідини (?:на день|per day)/,'Drink $1 L of fluids per day');
  s=s.replace(/— сюди входять вода, чай, кава, компот, юшка\./,'— this includes water, tea, coffee, compote and broth.');
  s=s.replace(/Загальна потреба (.*?) L \(30–35 мл\/kg\), ще ≈(.*?) L організм отримує з їжі\. У спеку та після тренувань — більше\./,'Total fluid need: $1 L (30–35 ml/kg); about $2 L comes from food. Drink more in hot weather and after training.');
  s=s.replace(/Загальна потреба (.*?) L \(30–35 ml\/kg\), ще ≈(.*?) L організм отримує з їжі\. У спеку та після тренувань — більше\./,'Total fluid need: $1 L (30–35 ml/kg); about $2 L comes from food. Drink more in hot weather and after training.');
  s=s.replace(/Це на (.*?) kcal менше за ваші добові витрати — темп, за якого вага знижується поступово, за умови відповідності розрахункових витрат фактичним\./,'This is $1 kcal below your daily expenditure, a gradual rate of loss if the estimate matches your actual expenditure.');
  s=s.replace(/Це на (.*?) kcal більше за ваші добові витрати — орієнтовний профіцит для набору маси\./,'This is $1 kcal above your daily expenditure, an estimated surplus for gaining mass.');
  s=s.replace(/Для першої оцінки потрібно щонайменше 3 зважування за 14 днів\./,'The first estimate needs at least 3 weigh-ins across 14 days.');
  s=s.replace(/^Авто \(≈ (.*?) kcal\)$/,'Auto (≈ $1 kcal)').replace(/([\d,]+) мг(?![А-Яа-яІіЇїЄєҐґ])/g,'$1 mg');
  s=s.replace(/^\((\d[\d.,½¼¾]*) (батончик|плитка|банка|пляшка|стік|пач\.|порц\.)\)$/,(_,n,u)=>'('+n+' '+{'батончик':'bar','плитка':'bar','банка':'can','пляшка':'bottle','стік':'stick','пач.':'pack','порц.':'serving'}[u]+(n==='1'||n==='½'?'':'s')+')');
  s=s.replace(/^Формула Міффліна–Сан Жеора · activity/,'Mifflin–St Jeor equation · activity');
  s=s.replace(/^За темпу$/,'At a rate of');
  s=s.replace(/фактично/g,'actual').replace(/очікувано/g,'expected');
  s=s.replace(/Залишилось:/g,'Remaining:').replace(/запис\(и\)/g,'entries').replace(/дн\./g,'days');
  s=s.replace(/Орієнтир для спеціаліста:/g,'Professional review:').replace(/підвищити калорійність приблизно на/g,'increase calories by about').replace(/знизити калорійність приблизно на/g,'reduce calories by about');
  s=s.replace(/потім спостерігати ще 2–3 тижні\./g,'then observe for another 2–3 weeks.').replace(/см талія/g,'cm waist');
  s=s.replace(/\((.*?)% маси тіла\), орієнтовний коридор:/,'($1% of body weight), estimated range:');
  s=s.replace(/(\d+) тиж\./g,'$1 wk');
  s=s.replace(/Темп понад 1% маси тіла на тиждень — високий ризик втрати м'язів\. Клінічний коридор: 0,5–1%\./,'A rate above 1% of body weight per week increases the risk of muscle loss. Clinical range: 0.5–1%.');
  s=s.replace(/Дефіцит обмежено 25% добових витрат; заданий швидший темп не використано\./,'The deficit is capped at 25% of daily expenditure; the faster selected rate was not used.');
  s=s.replace(/Темп обмежено 1% поточної маси тіла на тиждень\./,'The rate is capped at 1% of current body weight per week.');
  s=s.replace(/Фактичний темп нижчий за заданий: калорійність підняли до безпечного мінімуму\./,'The effective rate is lower than selected because calories were raised to the protective floor.');
  s=s.replace(/\((.*?)% маси тіла\) через 4 \/ 8 \/ 12 тижнів:/,'($1% of body weight), projected weight after 4 / 8 / 12 weeks:');
  s=s.replace(/Білок за прийомами: (.*?) — для синтезу м'язового білка основні meals бажано наповнювати на 20–40 g \(≈0,25–0,4 g\/kg\)\./,'Protein per meal: $1 — main meals ideally provide 20–40 g (≈0.25–0.4 g/kg) to support muscle-protein synthesis.');
  s=s.replace(/^Білки —$/,'Protein —').replace(/^Жири —$/,'Fat —').replace(/^Вуглеводи —$/,'Carbohydrates —');
  s=s.replace(/([·/]) Б /g,'$1 P ').replace(/([·/]) Ж /g,'$1 F ').replace(/([·/]) В /g,'$1 C ');
  s=s.replace(/ · Б$/,' · P').replace(/^\/ Ж /,'/ F ').replace(/ \/ В /,' / C ');
  s=s.replace(/^г$/,'g').replace(/^кг$/,'kg').replace(/^л$/,'L').replace(/^ІС$/,'IS');
  return s;
}
function translated(value){
  const str=String(value),lead=(str.match(/^\s*/)||[''])[0],tail=(str.match(/\s*$/)||[''])[0];
  return lead+core(str.trim())+tail;
}
function walk(root=document.documentElement){
  if(busy)return;busy=true;if(observer)observer.disconnect();
  try{
    const nodes=[];
    if(root.nodeType===3)nodes.push(root);else{
      const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
      while((n=w.nextNode()))if(!/^(SCRIPT|STYLE)$/.test(n.parentElement?.tagName||'')&&!n.parentElement?.closest('.pnote'))nodes.push(n);
    }
    for(const n of nodes){
      if(language==='en'){
        if(hasUk(n.nodeValue))texts.set(n,n.nodeValue);
        const next=translated(texts.get(n)||n.nodeValue);if(next!==n.nodeValue)n.nodeValue=next;
      }else{const original=texts.get(n);if(original!=null&&n.nodeValue!==original)n.nodeValue=original}
    }
    const els=root.nodeType===1?[root,...root.querySelectorAll('*')]:[];
    for(const el of els){
      const names=['title','aria-label','alt','placeholder'];let saved=attrs.get(el);
      if(!saved){saved={};attrs.set(el,saved)}
      for(const name of names){if(!el.hasAttribute(name))continue;const value=el.getAttribute(name);
        if(language==='en'){if(hasUk(value))saved[name]=value;const next=core(saved[name]||value);if(next!==value)el.setAttribute(name,next)}
        else if(saved[name]!=null)el.setAttribute(name,saved[name]);
      }
    }
    document.title=language==='en'?'Nutrition Program Builder':'Конструктор програми харчування';
    const desc=document.querySelector('meta[name="description"]');if(desc)desc.content=language==='en'?'Personalized calorie and macro calculation with a weekly menu of interchangeable foods.':'Індивідуальний розрахунок калорійності та БЖВ і побудова тижневого меню з рівноцінних продуктів.';
    for(const a of document.querySelectorAll('a[href^="mailto:"]')){
      if(!a.__ukMailHref)a.__ukMailHref=a.getAttribute('href');
      if(language==='en'){
        const subject=a.closest('.training-actions')?'Training program access request':a.classList.contains('training-email')?'Nutrition consultation':'Personalized nutrition program';
        a.setAttribute('href','mailto:igsamchenko@gmail.com?subject='+encodeURIComponent(subject));
      }else if(a.__ukMailHref)a.setAttribute('href',a.__ukMailHref);
    }
    const b=document.getElementById('btnLang');if(b){b.textContent=language==='en'?'UA':'EN';b.title=language==='en'?'Українська':'English';b.setAttribute('aria-label',language==='en'?'Перейти на українську':'Switch to English')}
  }finally{busy=false;if(observer)observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true})}
}
function scheduleWalk(){
  if(scheduled || busy) return;
  scheduled=true;
  const run=()=>{scheduled=false;walk()};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(run);
  else setTimeout(run,0);
}
function setLanguage(lang,persist=true){
  language=lang==='en'?'en':'uk';window.nutriLanguage=language;document.documentElement.lang=language;
  if(persist)try{localStorage.setItem(LANG_KEY,language)}catch(e){}
  if(typeof dishPlanner!=='undefined')dishPlanner.render();
  walk();
}
window.nutriT=(uk,en)=>language==='en'?en:uk;
window.nutriTranslate=walk;
window.nutriProductName=p=>language==='en'?(E[p.n]||p.n):p.n;
try{language=localStorage.getItem(LANG_KEY)==='en'?'en':'uk'}catch(e){}
observer=new MutationObserver(()=>scheduleWalk());
document.getElementById('btnLang').addEventListener('click',()=>{
  setLanguage(language==='en'?'uk':'en');
  if(typeof renderAll==='function')renderAll();
  if(typeof renderExcluded==='function')renderExcluded();
  if(typeof syncFormFromState==='function')syncFormFromState();
  queueMicrotask(()=>scheduleWalk());
});
const nativeAlert=window.alert.bind(window),nativeConfirm=window.confirm.bind(window),nativePrompt=window.prompt.bind(window),nativePrint=window.print.bind(window);
window.alert=m=>nativeAlert(language==='en'?core(m):m);
window.confirm=m=>nativeConfirm(language==='en'?core(m):m);
window.prompt=(m,v)=>nativePrompt(language==='en'?core(m):m,v);
window.print=()=>{if(language==='en')walk(document.getElementById('printView'));nativePrint()};
setLanguage(language,false);
if(typeof renderAll==='function')renderAll();
if(typeof renderExcluded==='function')renderExcluded();
queueMicrotask(()=>scheduleWalk());
})();
