/* ============ БАЗА ПРОДУКТІВ (на 100 г) ============ */
/* k=ккал, p=білки, f=жири, c=вуглеводи; brk=підходить для сніданку;
   dry=вага в сухому вигляді; ml=порція вимірюється у мілілітрах;
   manualOnly=лише свідомий ручний вибір;
   core=основний повсякденний продукт: першим у списку вибору й частіше в меню;
   rare=доречний зрідка: у кінці списку й лише зрідка в автоменю */
const CATS = {
  protein:{name:'Білкові',        order:1, short:'Білок'},
  /* Окремий ключ потрібен автогенератору для практичних перекусів, але в
     ручному конструкторі це та сама категорія з тим самим набором продуктів. */
  snackProtein:{name:'Білкові', order:1.5, short:'Білок'},
  carb:   {name:'Гарніри та крупи',order:2, short:'Гарнір'},
  dairy:  {name:'Молочні',        order:3, short:'Молочне'},
  fat:    {name:'Жири та горіхи', order:4, short:'Жири'},
  veg:    {name:'Овочі та зелень',order:5, short:'Овочі'},
  fruit:  {name:'Фрукти та ягоди',order:6, short:'Фрукти'},
  sweet:  {name:'Смаколики',      order:7, short:'Смаколик'},
  dish:   {name:'Готові страви (приготувати)', order:8, short:'Страва'}
};
const PRODUCTS = [
/* --- білкові --- */
{i:'p01',c:'protein',n:'Куряче філе',core:1,k:110,p:23,f:1.2,cb:0,raw:1,excludes:['vegetarian']},
{i:'p02',c:'protein',n:'Філе індички',core:1,k:115,p:24,f:1.5,cb:0,raw:1,excludes:['vegetarian']},
{i:'p03',c:'protein',n:'Яловичина нежирна',core:1,k:158,p:22,f:7,cb:0,raw:1,excludes:['vegetarian']},
{i:'p04',c:'protein',n:'Телятина',k:131,p:20,f:5.5,cb:0,raw:1,excludes:['vegetarian']},
{i:'p05',c:'protein',n:'Свинина нежирна (вирізка)',k:142,p:20,f:7,cb:0,raw:1,excludes:['vegetarian']},
{i:'p07',c:'protein',n:'Куряча гомілка без шкіри',k:161,p:19,f:9,cb:0,raw:1,excludes:['vegetarian']},
{i:'p09',c:'protein',n:'Хек',core:1,k:86,p:17,f:2,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p10',c:'protein',n:'Минтай',core:1,k:72,p:16,f:1,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p11',c:'protein',n:'Тріска',k:78,p:17,f:0.7,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p12',c:'protein',n:'Судак',k:84,p:19,f:1,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p13',c:'protein',n:'Лосось',core:1,k:208,p:20,f:13,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p14',c:'protein',n:'Скумбрія запечена',k:262,p:23.85,f:17.81,cb:0,source:'FDC 175120',excludes:['fish','vegetarian']},
{i:'p15',c:'protein',n:'Тунець у власному соку',k:96,p:21,f:1,cb:0,maxPerWeek:2,excludes:['fish','vegetarian']},
{i:'p18',c:'protein',n:'Яйця курячі',core:1,k:155,p:12.7,f:11,cb:0.7,brk:1,u:55,un:'шт.',iw:1,gb:[50,180]},
{i:'p19',c:'protein',n:'Яєчні білки',k:48,p:11,f:0.2,cb:0.7,brk:1,manualOnly:1},
{i:'p20',c:'protein',n:'Сир кисломолочний 5%',core:1,k:121,p:17,f:5,cb:1.8,brk:1,excludes:['lactose']},
{i:'p21',c:'protein',n:'Сир кисломолочний знежирений',k:71,p:16.5,f:0.2,cb:1.3,brk:1,excludes:['lactose']},
{i:'p23',c:'protein',n:'Оселедець солоний',rare:1,k:217,p:19,f:15,cb:0,gb:[40,120],excludes:['fish','vegetarian']},
{i:'p24',c:'protein',n:'Короп',k:112,p:16,f:5.3,cb:0,raw:1,excludes:['fish','vegetarian']},
{i:'p29',c:'protein',n:'Шпроти в олії',rare:1,k:363,p:17,f:32,cb:0.4,gb:[30,100],maxPerWeek:1,excludes:['fish','vegetarian']},
{i:'p33',c:'protein',n:'Фарш яловичий',k:200,p:18,f:14,cb:0,raw:1,excludes:['vegetarian']},
{i:'p34',c:'protein',n:'Фарш індичий',k:161,p:20,f:9,cb:0,raw:1,excludes:['vegetarian']},
{i:'p35',c:'protein',n:'Шинка куряча',rare:1,k:151,p:16,f:9,cb:1.5,excludes:['vegetarian']},
{i:'p36',c:'protein',n:'Буженина запечена',rare:1,k:233,p:16,f:19,cb:1,excludes:['vegetarian']},
{i:'p37',c:'protein',n:'Куряче стегно без шкіри',k:149,p:19,f:8,cb:0,raw:1,excludes:['vegetarian']},
{i:'p38',c:'protein',n:'Сардини у власному соку',k:185,p:24.6,f:10,cb:0,maxPerWeek:2,excludes:['fish','vegetarian']},
{i:'p39',c:'protein',n:'Сир кисломолочний 9%',k:159,p:16,f:9,cb:2,brk:1,excludes:['lactose']},
{i:'p41',c:'protein',n:'Сироватковий протеїн',k:390,p:78,f:6,cb:6,brk:1,manualOnly:1,u:30,un:'мірн.',gb:[20,60],excludes:['lactose']},
{i:'p42',c:'protein',n:'Лосось слабосолений',k:202,p:21,f:13,cb:0,brk:1,gb:[40,120],maxPerWeek:2,excludes:['fish','vegetarian']},
{i:'p08',c:'protein',n:'Печінка куряча',k:136,p:19,f:6,cb:1,raw:1,maxPerWeek:1,manualOnly:1,excludes:['vegetarian']},
{i:'p30',c:'protein',n:'Печінка яловича',k:127,p:20,f:3.6,cb:4,raw:1,maxPerWeek:1,manualOnly:1,excludes:['vegetarian']},
{i:'p31',c:'protein',n:'Серця курячі',k:159,p:16,f:10,cb:0.8,raw:1,manualOnly:1,excludes:['vegetarian']},
{i:'p32',c:'protein',n:'Шлуночки курячі',k:114,p:18,f:4.2,cb:0.6,raw:1,manualOnly:1,excludes:['vegetarian']},
{i:'vp07',c:'protein',n:'Сочевиця варена',k:116,p:9,f:0.4,cb:20,fb:7.9,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[80,350]},
{i:'vp08',c:'protein',n:'Нут консервований',k:164,p:8.9,f:2.6,cb:27,fb:7.6,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[80,320]},
{i:'vp09',c:'protein',n:'Квасоля консервована',k:127,p:8.7,f:0.5,cb:23,fb:6.4,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[80,350]},
{i:'vp10',c:'protein',n:'Горохове пюре',k:118,p:8.3,f:0.4,cb:21,fb:8.3,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[100,400]},
{i:'vp11',c:'protein',n:'Хумус',k:166,p:7.9,f:9.6,cb:14.3,fb:6,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[40,180]},
{i:'vp12',c:'protein',n:'Гороховий протеїн',k:390,p:80,f:6,cb:8,fb:3,vegan:1,veganOnly:1,roles:['snackProtein'],u:30,un:'мірн.',gb:[15,45]},
/* --- гарніри та крупи --- */
{i:'c01',c:'carb',n:'Гречка',core:1,brk:1,k:343,p:12.6,f:3.3,cb:62,dry:1,fb:10},
{i:'c02',c:'carb',n:'Рис білий',core:1,k:344,p:6.7,f:0.7,cb:78,dry:1,fb:1.4},
{i:'c03',c:'carb',n:'Рис бурий',core:1,k:337,p:7.4,f:1.8,cb:73,dry:1,fb:3.5},
{i:'c04',c:'carb',n:'Вівсянка',core:1,k:352,p:12,f:6.2,cb:60,dry:1,brk:1,fb:10,excludes:['gluten']},
{i:'c05',c:'carb',n:'Булгур',core:1,k:342,p:12.3,f:1.3,cb:70,dry:1,fb:12,excludes:['gluten']},
{i:'c07',c:'carb',n:'Пшоно',core:1,k:348,p:11,f:3.3,cb:67,dry:1,brk:1,fb:3.6},
{i:'c08',c:'carb',n:'Перлова крупа',k:352,p:9.9,f:1.2,cb:74,dry:1,fb:8,excludes:['gluten']},
{i:'c09',c:'carb',n:'Кускус',k:376,p:12.8,f:0.6,cb:77,dry:1,fb:5,excludes:['gluten']},
{i:'c10',c:'carb',n:'Макарони з тв. сортів',core:1,k:350,p:12,f:1.5,cb:70,dry:1,fb:3.2,excludes:['gluten']},
{i:'c11',c:'carb',n:'Картопля варена',core:1,k:82,p:2,f:0.4,cb:17,fb:1.8},
{i:'c13',c:'carb',n:'Хліб цільнозерновий',core:1,k:230,p:8.5,f:3,cb:41,brk:1,u:35,un:'скиб.',iw:1,fb:7,excludes:['gluten']},
{i:'c14',c:'carb',n:'Хлібці житні',k:330,p:11,f:2.7,cb:58,brk:1,u:10,un:'шт.',iw:1,fb:18,gb:[10,60],excludes:['gluten']},
{i:'c15',c:'carb',n:'Лаваш тонкий',rare:1,k:275,p:9,f:1,cb:56,fb:2.2,excludes:['gluten']},
{i:'c16',c:'carb',n:'Кукурудза варена',rare:1,k:96,p:3.4,f:1.5,cb:19,fb:2.4},
{i:'c17',c:'carb',n:'Сочевиця',k:331,p:25,f:1.1,cb:53,dry:1,fb:11,roles:['protein']},
{i:'c18',c:'carb',n:'Нут',k:364,p:19,f:6,cb:61,dry:1,fb:12,roles:['protein']},
{i:'c19',c:'carb',n:'Квасоля',k:333,p:21,f:2,cb:58,dry:1,fb:12.4,roles:['protein']},
{i:'c20',c:'carb',n:'Пшенична крупа (арнаутка)',k:329,p:11.5,f:1.3,cb:68,dry:1,fb:4.6,excludes:['gluten']},
{i:'c21',c:'carb',n:'Кукурудзяна крупа (мамалига)',k:328,p:8.3,f:1.2,cb:71,dry:1,fb:4.4},
{i:'c22',c:'carb',n:'Ячна крупа',k:324,p:10,f:1.3,cb:66,dry:1,fb:8.1,excludes:['gluten']},
{i:'c23',c:'carb',n:'Манна крупа',rare:1,k:333,p:10.3,f:1,cb:70,dry:1,brk:1,fb:3.6,excludes:['gluten']},
{i:'c24',c:'carb',n:'Горох лущений',k:298,p:23,f:1.6,cb:49,dry:1,fb:11,roles:['protein']},
{i:'c25',c:'carb',n:'Хліб «Дарницький» житній',k:206,p:6.6,f:1.1,cb:41,brk:1,u:35,un:'скиб.',iw:1,fb:5.8,excludes:['gluten']},
{i:'c26',c:'carb',n:'Батон пшеничний',rare:1,k:264,p:7.5,f:2.9,cb:51,brk:1,u:25,un:'скиб.',iw:1,fb:2.3,excludes:['gluten']},
{i:'c27',c:'carb',n:'Галети',rare:1,k:392,p:9.7,f:10,cb:66,u:13,un:'шт.',iw:1,fb:3,excludes:['gluten']},
{i:'c28',c:'carb',n:'Гарбузова каша на воді',k:63,p:1.5,f:0.8,cb:12,brk:1,fb:1.3,gb:[100,400]},
{i:'c29',c:'carb',n:'Рис пропарений',core:1,k:349,p:7,f:0.6,cb:79,dry:1,fb:1.4},
{i:'c30',c:'carb',n:'Макарони звичайні',k:344,p:10.4,f:1.1,cb:71.5,dry:1,fb:3,excludes:['gluten']},
{i:'c31',c:'carb',n:'Картопля печена',core:1,k:93,p:2.5,f:0.1,cb:21,fb:2.2},
{i:'c32',c:'carb',n:'Кукурудза консервована',k:86,p:3,f:1.4,cb:16,fb:2.7,manualOnly:1,gb:[50,250]},
{i:'c33',c:'carb',n:'Лаваш цільнозерновий (тортилья)',k:260,p:9,f:2.5,cb:50,brk:1,u:60,un:'шт.',iw:1,fb:6,excludes:['gluten']},
/* --- молочні --- */
{i:'d01',c:'dairy',n:'Кефір 2,5%',core:1,k:53,p:2.9,f:2.5,cb:4,excludes:['lactose']},
{i:'d02',c:'dairy',n:'Йогурт грецький 2%',core:1,k:66,p:8,f:2,cb:4.7,brk:1,excludes:['lactose']},
{i:'d03',c:'dairy',n:'Йогурт натуральний без цукру',k:60,p:4,f:2.5,cb:6,brk:1,excludes:['lactose']},
{i:'d04',c:'dairy',n:'Ряжанка 2,5%',k:54,p:2.9,f:2.5,cb:4.2,excludes:['lactose']},
{i:'d05',c:'dairy',n:'Молоко 2,5%',k:54,p:2.8,f:2.5,cb:4.7,brk:1,excludes:['lactose']},
{i:'d06',c:'dairy',n:'Сир кисломолочний зерновий 4%',core:1,k:105,p:12,f:4.3,cb:3,brk:1,excludes:['lactose']},
{i:'d08',c:'dairy',n:'Сметана 15%',k:162,p:2.6,f:15,cb:3.6,add:1,roles:['fat'],manualOnly:1,u:20,un:'ст. л.',excludes:['lactose']},
{i:'d09',c:'dairy',n:'Сметана 20%',k:206,p:2.8,f:20,cb:3.4,add:1,roles:['fat'],manualOnly:1,u:20,un:'ст. л.',excludes:['lactose']},
{i:'d10',c:'dairy',n:'Вершки 10%',k:118,p:3,f:10,cb:4,add:1,roles:['fat'],manualOnly:1,excludes:['lactose']},
{i:'d13',c:'sweet',n:'Сиркова маса з родзинками',k:343,p:7,f:23,cb:29,brk:1,add:1,u:50,un:'шт.',iw:1,fb:0.6,gb:[50,100],excludes:['lactose']},
{i:'d14',c:'dairy',n:'Кефір 1%',k:40,p:3,f:1,cb:4,excludes:['lactose']},
{i:'d15',c:'dairy',n:'Молоко 1,5%',k:45,p:3,f:1.5,cb:4.7,brk:1,excludes:['lactose']},
{i:'d16',c:'dairy',n:'Ряжанка 4%',k:67,p:3,f:4,cb:4.2,excludes:['lactose']},
{i:'d17',c:'dairy',n:'Йогурт питний без цукру',k:63,p:3.5,f:2.5,cb:6.5,brk:1,excludes:['lactose']},
{i:'d18',c:'dairy',n:'Молоко 3,2%',k:60,p:3,f:3.2,cb:4.7,brk:1,excludes:['lactose']},
{i:'d19',c:'dairy',n:'Вівсяний напій без цукру',k:42,p:1,f:1.5,cb:6.2,brk:1,ml:1,vegan:1,manualOnly:1,fb:0.8,excludes:['gluten']},
/* --- жири та горіхи --- */
{i:'f01',c:'fat',n:'Олія оливкова',core:1,k:898,p:0,f:99.8,cb:0,oil:1,u:13,un:'ст. л.',na:2,sf:13.808,sug:0},
{i:'f02',c:'fat',n:'Олія соняшникова',k:899,p:0,f:99.9,cb:0,oil:1,u:13,un:'ст. л.'},
{i:'f03',c:'fat',n:'Масло вершкове 82%',k:744,p:0.5,f:82,cb:0.8,oil:1,excludes:['lactose']},
{i:'f04',c:'fat',n:'Горіхи волоські',core:1,k:654,p:15,f:65,cb:7,fb:6.7},
{i:'f05',c:'fat',n:'Мигдаль',core:1,k:609,p:18.6,f:53.7,cb:13,fb:12.5},
{i:'f06',c:'fat',n:'Кеш’ю',k:600,p:18,f:44,cb:27,fb:3.3},
{i:'f07',c:'fat',n:'Фундук',k:628,p:15,f:60.8,cb:16.7,fb:9.7,source:'FDC 170581'},
{i:'f08',c:'fat',n:'Арахісова паста без цукру',core:1,k:588,p:25,f:50,cb:12,brk:1,u:16,un:'ст. л.',fb:6},
{i:'f09',c:'fat',n:'Насіння гарбуза',k:559,p:24,f:46,cb:14,u:10,un:'ст. л.',fb:6},
{i:'f11',c:'fat',n:'Насіння льону',core:1,k:534,p:18.3,f:42.2,cb:28.9,source:'FDC 169414',brk:1,u:10,un:'ст. л.',fb:27},
{i:'f13',c:'fat',n:'Сир твердий',k:356,p:25,f:27,cb:0,brk:1,excludes:['lactose']},
{i:'f14',c:'fat',n:'Оливки',k:115,p:0.8,f:11,cb:6,fb:3.2},
{i:'f19',c:'fat',n:'Насіння соняшника',k:601,p:21,f:53,cb:10,u:10,un:'ст. л.',fb:8.6},
{i:'f21',c:'fat',n:'Арахіс',k:567,p:26,f:49,cb:16,fb:8.1},
{i:'f22',c:'fat',n:'Майонез',rare:1,k:627,p:1,f:67,cb:3.7,oil:1,gb:[5,30],excludes:['nonVegan']},
{i:'f23',c:'fat',n:'Бринза',k:260,p:17,f:20,cb:2,excludes:['lactose']},
{i:'f24',c:'fat',n:'Сир адигейський',k:240,p:19,f:18,cb:1.5,excludes:['lactose']},
{i:'f25',c:'fat',n:'Сир сулугуні',k:286,p:20,f:22,cb:0.4,excludes:['lactose']},
{i:'f26',c:'fat',n:'Сирок плавлений',rare:1,k:257,p:13,f:22,cb:2,excludes:['lactose']},
{i:'f27',c:'fat',n:'Масло вершкове 72,5%',rare:1,k:661,p:0.8,f:72.5,cb:1.3,oil:1,excludes:['lactose']},
{i:'f28',c:'fat',n:'Моцарела',k:280,p:22,f:21,cb:1,brk:1,excludes:['lactose']},
{i:'f29',c:'fat',n:'Сир фета',k:264,p:14,f:21,cb:4,excludes:['lactose']},
/* --- овочі та зелень --- */
{i:'v01',c:'veg',n:'Огірок',core:1,k:15,p:0.7,f:0.1,cb:2.8,fb:0.7,na:2,sf:0.037,sug:0},
{i:'v02',c:'veg',n:'Помідор',core:1,k:20,p:1.1,f:0.2,cb:3.7,fb:1.2},
{i:'v03',c:'veg',n:'Капуста білокачанна',core:1,k:27,p:1.8,f:0.1,cb:4.7,fb:2.5},
{i:'v04',c:'veg',n:'Броколі',core:1,k:34,p:2.8,f:0.4,cb:6.6,fb:2.6},
{i:'v05',c:'veg',n:'Цвітна капуста',k:25,p:1.9,f:0.3,cb:4.9,fb:2.1},
{i:'v06',c:'veg',n:'Кабачок',k:24,p:0.6,f:0.3,cb:4.6,fb:1},
{i:'v07',c:'veg',n:'Перець болгарський',core:1,k:27,p:1.3,f:0.1,cb:5.3,fb:1.7},
{i:'v08',c:'veg',n:'Морква',core:1,k:35,p:1.3,f:0.1,cb:6.9,fb:2.8},
{i:'v09',c:'veg',n:'Буряк варений',k:44,p:1.7,f:0.1,cb:9,fb:2.6},
{i:'v10',c:'veg',n:'Салат листовий (мікс)',core:1,k:16,p:1.5,f:0.2,cb:2,fb:1.3,gb:[40,150]},
{i:'v11',c:'veg',n:'Шпинат',k:23,p:2.9,f:0.4,cb:3.6,fb:2.2,source:'FDC 168462',gb:[50,200]},
{i:'v12',c:'veg',n:'Гриби печериці',k:22,p:3.1,f:0.3,cb:3.3,fb:1,source:'FDC 169251',gb:[50,250]},
{i:'v13',c:'veg',n:'Квасоля стручкова',k:24,p:2,f:0.2,cb:3.6,fb:3.4},
{i:'v14',c:'veg',n:'Баклажан',k:24,p:1.2,f:0.1,cb:4.5,fb:3},
{i:'v16',c:'veg',n:'Редис',k:20,p:1.2,f:0.1,cb:3.4,fb:1.6,gb:[50,150]},
{i:'v17',c:'veg',n:'Квашена капуста',k:19,p:1.8,f:0.1,cb:3,fb:3,gb:[50,200]},
{i:'v18',c:'veg',n:'Овочевий салат з олією',k:60,p:1,f:4.5,cb:4,fb:1.5},
{i:'v19',c:'veg',n:'Гарбуз',k:22,p:1,f:0.1,cb:4.4,fb:2},
{i:'v20',c:'veg',n:'Цибуля ріпчаста',k:41,p:1.4,f:0.2,cb:8.2,fb:1.7,season:1},
{i:'v21',c:'veg',n:'Цибуля зелена',k:19,p:1.3,f:0.1,cb:3.2,fb:1.8,season:1},
{i:'v22',c:'veg',n:'Часник',k:143,p:6.5,f:0.5,cb:30,season:1,fb:2.1},
{i:'v23',c:'veg',n:'Кріп і петрушка',k:40,p:3.2,f:0.6,cb:5,season:1,fb:3.5},
{i:'v24',c:'veg',n:'Селера коренева',k:34,p:1.3,f:0.3,cb:6.5,fb:1.8,gb:[50,200]},
{i:'v27',c:'veg',n:'Огірки солоні',rare:1,k:11,p:0.8,f:0.1,cb:1.7,fb:1.3,gb:[30,120]},
{i:'v28',c:'veg',n:'Горошок зелений',k:73,p:5,f:0.2,cb:13,fb:5.5,gb:[50,200]},
{i:'v33',c:'veg',n:'Кабачкова ікра',rare:1,k:97,p:1.2,f:7,cb:7.4,fb:2.3,gb:[30,150]},
{i:'v34',c:'veg',n:'Томатна паста',k:82,p:4.3,f:0.5,cb:15,season:1,fb:4},
{i:'v35',c:'veg',n:'Капуста пекінська',k:16,p:1.2,f:0.2,cb:2,fb:1.2},
{i:'v36',c:'veg',n:'Овочева суміш заморожена',core:1,k:45,p:2.5,f:0.5,cb:7,fb:3},
{i:'v37',c:'veg',n:'Буряк сирий',k:43,p:1.6,f:0.2,cb:9.6,fb:2.8},
{i:'v38',c:'veg',n:'Капуста червонокачанна',k:31,p:1.4,f:0.2,cb:7.4,fb:2.1},
{i:'v39',c:'veg',n:'Помідори чері',k:18,p:0.9,f:0.2,cb:3.9,fb:1.2},
{i:'v40',c:'veg',n:'Салат айсберг / рукола',k:15,p:1.2,f:0.2,cb:2.5,fb:1.2,gb:[40,150]},
/* --- фрукти та ягоди --- */
{i:'r01',c:'fruit',n:'Яблуко',core:1,k:47,p:0.4,f:0.4,cb:9.8,brk:1,fb:2.4,na:1,sf:0.028,sug:0},
{i:'r02',c:'fruit',n:'Банан',core:1,k:89,p:1.5,f:0.2,cb:21,brk:1,fb:2.6},
{i:'r03',c:'fruit',n:'Апельсин',core:1,k:43,p:0.9,f:0.2,cb:8.1,brk:1,fb:2.2},
{i:'r04',c:'fruit',n:'Мандарин',k:38,p:0.8,f:0.2,cb:7.5,brk:1,fb:1.8},
{i:'r05',c:'fruit',n:'Ківі',k:47,p:1,f:0.5,cb:10,brk:1,fb:3},
{i:'r06',c:'fruit',n:'Груша',core:1,k:42,p:0.4,f:0.3,cb:10.3,brk:1,fb:3.1},
{i:'r07',c:'fruit',n:'Грейпфрут',k:35,p:0.7,f:0.2,cb:6.5,brk:1,fb:1.8},
{i:'r08',c:'fruit',n:'Персик',k:45,p:0.9,f:0.1,cb:9.5,brk:1,fb:1.5},
{i:'r09',c:'fruit',n:'Слива',k:42,p:0.8,f:0.3,cb:9.6,brk:1,fb:1.5},
{i:'r10',c:'fruit',n:'Абрикос',k:44,p:0.9,f:0.1,cb:9,brk:1,fb:2.1},
{i:'r11',c:'fruit',n:'Виноград',k:65,p:0.6,f:0.2,cb:15.4,fb:0.9},
{i:'r12',c:'fruit',n:'Полуниця',k:33,p:0.8,f:0.4,cb:7.5,brk:1,fb:2},
{i:'r13',c:'fruit',n:'Чорниця',k:57,p:0.7,f:0.3,cb:12,brk:1,fb:3.1},
{i:'r14',c:'fruit',n:'Малина',k:46,p:0.8,f:0.5,cb:8.3,brk:1,fb:6.5},
{i:'r15',c:'fruit',n:'Кавун',k:27,p:0.6,f:0.1,cb:5.8,fb:0.4},
{i:'r16',c:'fruit',n:'Диня',k:33,p:0.6,f:0.3,cb:7.4,fb:0.9},
{i:'r17',c:'fruit',n:'Хурма',k:67,p:0.5,f:0.4,cb:15.3,fb:3.6},
{i:'r18',c:'fruit',n:'Курага',rare:1,k:215,p:5.2,f:0.3,cb:51,fb:7.3},
{i:'r19',c:'fruit',n:'Чорнослив',rare:1,k:231,p:2.3,f:0.7,cb:57.5,fb:7.1},
{i:'r20',c:'fruit',n:'Вишня',k:52,p:0.8,f:0.5,cb:10.6,brk:1,fb:1.6},
{i:'r21',c:'fruit',n:'Черешня',k:63,p:1.1,f:0.4,cb:12.2,brk:1,fb:1.8},
{i:'r22',c:'fruit',n:'Смородина чорна',k:44,p:1,f:0.4,cb:7.3,brk:1,fb:4.8},
{i:'r23',c:'fruit',n:'Смородина червона',k:43,p:0.6,f:0.2,cb:7.7,brk:1,fb:4.3},
{i:'r30',c:'fruit',n:'Родзинки',rare:1,k:281,p:2.9,f:0.6,cb:66,fb:3.7},
{i:'r31',c:'fruit',n:'Фініки',rare:1,k:277,p:2,f:0.5,cb:69,fb:6.7},
{i:'r32',c:'fruit',n:'Лимон',k:29,p:1.1,f:0.3,cb:6.5,fb:2.8,manualOnly:1,gb:[20,150]},
{i:'r33',c:'fruit',n:'Суміш ягід заморожена',core:1,k:45,p:1,f:0.4,cb:9,fb:4,brk:1},
{i:'r34',c:'fruit',n:'Лохина',k:57,p:0.7,f:0.3,cb:12,brk:1,fb:2.4},
/* --- смаколики (гнучка дієта) --- */
{i:'s01',c:'sweet',n:'Чорний шоколад 70%',k:546,p:7.9,f:38,cb:46,fb:10.9,vegan:1},
{i:'s02',c:'sweet',n:'Молочний шоколад',k:550,p:7,f:30,cb:59,fb:3.4,excludes:['lactose']},
{i:'s03',c:'sweet',n:'Зефір',k:326,p:0.8,f:0.1,cb:79,u:33,un:'шт.',iw:1},
{i:'s04',c:'sweet',n:'Мармелад',k:321,p:0.1,f:0,cb:79},
{i:'s05',c:'sweet',n:'Пастила',k:310,p:0.5,f:0,cb:80},
{i:'s06',c:'sweet',n:'Мед',k:329,p:0.8,f:0,cb:81,u:21,un:'ст. л.'},
{i:'s07',c:'sweet',n:'Халва соняшникова',k:523,p:12,f:30,cb:54,fb:4.5,vegan:1},
{i:'s08',c:'sweet',n:'Печиво вівсяне',k:437,p:6.5,f:14,cb:71,u:18,un:'шт.',iw:1,fb:3,excludes:['lactose','gluten']},
{i:'s09',c:'sweet',n:'Морозиво пломбір',k:227,p:3.7,f:15,cb:20,excludes:['lactose']},
{i:'s10',c:'sweet',n:'Круасан',k:406,p:8,f:21,cb:46,fb:2.6,excludes:['lactose','gluten']},
{i:'s11',c:'sweet',n:'Чізкейк',k:321,p:5.5,f:22,cb:25,fb:0.6,excludes:['lactose','gluten']},
{i:'s12',c:'sweet',n:'Цукерки шоколадні',k:540,p:5,f:32,cb:57,fb:2,excludes:['lactose']},
{i:'s13',c:'sweet',n:'Вафлі',k:460,p:4,f:20,cb:66,fb:1.5,excludes:['lactose','gluten']},
{i:'s15',c:'sweet',n:'Чипси картопляні',k:520,p:6,f:34,cb:50,fb:4.4},
{i:'s16',c:'sweet',n:'Сирок глазурований',k:407,p:8.5,f:26,cb:32,u:45,un:'шт.',iw:1,excludes:['lactose']},
{i:'s17',c:'sweet',n:'Згущене молоко',k:320,p:7.2,f:8.5,cb:56,gb:[15,60],excludes:['lactose']},
{i:'s18',c:'sweet',n:'Варення вишневе',k:256,p:0.5,f:0.2,cb:63,vegan:1},
{i:'s19',c:'sweet',n:'Повидло яблучне',k:250,p:0.4,f:0.2,cb:62,vegan:1},
{i:'s20',c:'sweet',n:'Пряники',k:364,p:5,f:3,cb:77,u:20,un:'шт.',iw:1,fb:1.5,excludes:['gluten']},
{i:'s21',c:'sweet',n:'Сушки',k:339,p:11,f:1.3,cb:73,u:10,un:'шт.',iw:1,fb:2.5,excludes:['gluten']},
{i:'s22',c:'sweet',n:'Бублик з маком',k:336,p:10,f:4,cb:65,fb:2.5,excludes:['gluten']},
{i:'s23',c:'sweet',n:'Печиво «Марія»',k:400,p:7.5,f:8.5,cb:74,u:7,un:'шт.',iw:1,fb:2,excludes:['gluten']},
{i:'s24',c:'sweet',n:'Ірис',k:387,p:3,f:7.7,cb:76,excludes:['lactose']},
{i:'s25',c:'sweet',n:'Торт «Київський»',k:435,p:6,f:22,cb:53,fb:2,excludes:['lactose','gluten']},
{i:'s26',c:'sweet',n:'Медовик',k:380,p:4.5,f:20,cb:45,fb:1,excludes:['lactose','gluten']},
{i:'s27',c:'sweet',n:'Торт «Наполеон»',k:420,p:5.6,f:24,cb:42,fb:1.2,excludes:['lactose','gluten']},
{i:'s28',c:'sweet',n:'Торт «Спартак»',k:390,p:5.2,f:18,cb:53,fb:2,excludes:['lactose','gluten']},
{i:'s29',c:'sweet',n:'Торт «Прага»',k:405,p:5.5,f:22,cb:47,fb:2.2,excludes:['lactose','gluten']},
{i:'s30',c:'sweet',n:'Сметанник',k:310,p:5.5,f:16,cb:36,fb:0.8,excludes:['lactose','gluten']},
{i:'s31',c:'sweet',n:'Еклер з кремом',k:330,p:5.7,f:18,cb:36,u:70,un:'шт.',fb:0.8,excludes:['lactose','gluten']},
{i:'s32',c:'sweet',n:'Трубочка зі згущеним молоком',k:430,p:6,f:24,cb:49,u:65,un:'шт.',fb:1,excludes:['lactose','gluten']},
{i:'s35',c:'sweet',n:'Донат',k:410,p:5.5,f:22,cb:48,u:55,un:'шт.',fb:1.5,excludes:['lactose','gluten']},
{i:'s36',c:'sweet',n:'Тістечко «Картопля»',k:390,p:5,f:19,cb:50,u:70,un:'шт.',fb:1.8,excludes:['lactose','gluten']},
{i:'s37',c:'sweet',n:'Snickers',k:481,p:8.6,f:22.5,cb:60.5,u:50,un:'батончик',iw:1,fb:2.3,sug:51.8,sf:7.9,na:252,excludes:['lactose']},
{i:'s38',c:'sweet',n:'Mars',k:449,p:4.4,f:16.5,cb:70.2,u:51,un:'батончик',iw:1,fb:0.8,sug:58,sf:8,na:210,excludes:['lactose']},
{i:'s39',c:'sweet',n:'Twix',k:502,p:4.9,f:24.9,cb:64.8,u:50,un:'пач.',iw:1,fb:1.4,sug:49,sf:14,na:260,excludes:['lactose','gluten']},
{i:'s40',c:'sweet',n:'KitKat',k:514,p:7.8,f:26.8,cb:59,u:42,un:'батончик',iw:1,fb:2.5,sug:45.7,sf:15,na:56,excludes:['lactose','gluten']},
{i:'s41',c:'sweet',n:'Bounty',k:488,p:3.7,f:26,cb:58,u:57,un:'батончик',iw:1,fb:3.7,sug:48,sf:21,na:125,excludes:['lactose']},
{i:'s42',c:'sweet',n:'Kinder Bueno',k:572,p:8.6,f:37.3,cb:49.5,u:43,un:'пач.',iw:1,fb:1.8,sug:41,sf:17,na:160,excludes:['lactose','gluten']},
{i:'s43',c:'sweet',n:'Oreo',k:474,p:5.3,f:19.5,cb:68.7,u:11,un:'шт.',iw:1,fb:2.5,sug:38,sf:5.6,na:430,excludes:['gluten']},
{i:'s44',c:'sweet',n:'M&M’s з арахісом',k:516,p:10.3,f:26.3,cb:56.4,u:45,un:'порц.',fb:2.8,sug:50,sf:11,na:60,excludes:['lactose']},
{i:'s45',c:'sweet',n:'Milka молочний шоколад',k:530,p:6,f:29,cb:59,u:90,un:'плитка',iw:1,fb:2.5,sug:52,sf:18,na:90,excludes:['lactose']},
{i:'s46',c:'sweet',n:'Nutella',k:539,p:6.3,f:30.9,cb:57.5,u:15,un:'ст. л.',fb:0,sug:56,sf:10.6,na:40,excludes:['lactose']},
{i:'s47',c:'sweet',n:'Попкорн солодкий',k:420,p:6,f:14,cb:68,u:30,un:'порц.',fb:6,sug:30,sf:4,na:320,vegan:1},
{i:'s48',c:'sweet',n:'Батончик мюслі',k:390,p:6,f:10,cb:68,u:35,un:'батончик',iw:1,fb:5,sug:26,sf:4,na:180,excludes:['lactose','gluten']},
{i:'s49',c:'sweet',n:'Батончик протеїновий шоколадний',k:360,p:30,f:11,cb:35,u:60,un:'батончик',iw:1,fb:7,sug:12,sf:6,na:250,excludes:['lactose']},
{i:'s50',c:'sweet',n:'Кукурудзяні палички солодкі',k:468,p:6,f:16,cb:75,u:30,un:'пач.',fb:3,sug:28,sf:3,na:250,vegan:1},
{i:'s51',c:'sweet',n:'Coca-Cola',k:43,p:0,f:0,cb:10.6,u:330,un:'банка',iw:1,ml:1,gb:[150,600],sug:10.6,sf:0,na:10,vegan:1,manualOnly:1},
{i:'s52',c:'sweet',n:'Pepsi',k:43,p:0,f:0,cb:10.7,u:330,un:'банка',iw:1,ml:1,gb:[150,600],sug:10.7,sf:0,na:5,vegan:1,manualOnly:1},
{i:'s53',c:'sweet',n:'Fanta апельсин',k:48,p:0,f:0,cb:12,u:330,un:'банка',iw:1,ml:1,gb:[150,600],sug:12,sf:0,na:6,vegan:1,manualOnly:1},
{i:'s54',c:'sweet',n:'Sprite',k:40,p:0,f:0,cb:10,u:330,un:'банка',iw:1,ml:1,gb:[150,600],sug:10,sf:0,na:7,vegan:1,manualOnly:1},
{i:'s55',c:'sweet',n:'Лимонад солодкий',k:42,p:0,f:0,cb:10.5,u:250,un:'склянка',ml:1,gb:[150,600],sug:10.5,sf:0,na:10,vegan:1,manualOnly:1},
{i:'s56',c:'sweet',n:'Холодний чай солодкий',k:30,p:0,f:0,cb:7.2,u:500,un:'пляшка',iw:1,ml:1,gb:[150,750],sug:7.2,sf:0,na:5,vegan:1,manualOnly:1},
{i:'s57',c:'sweet',n:'Сік мультифрукт',k:48,p:0.3,f:0.1,cb:11.2,u:200,un:'склянка',ml:1,gb:[100,500],sug:10.5,sf:0,na:4,vegan:1,manualOnly:1},
{i:'s58',c:'sweet',n:'Нектар фруктовий',k:52,p:0.2,f:0.1,cb:13,u:200,un:'склянка',ml:1,gb:[100,500],sug:12.5,sf:0,na:4,vegan:1,manualOnly:1},
{i:'s59',c:'sweet',n:'Енергетичний напій класичний',k:45,p:0,f:0,cb:11.2,u:250,un:'банка',iw:1,ml:1,gb:[150,500],sug:11.2,sf:0,na:80,vegan:1,manualOnly:1},
{i:'s60',c:'sweet',n:'Кава 3-в-1',k:420,p:3.5,f:10,cb:78,u:20,un:'стік',iw:1,fb:0,sug:48,sf:8,na:180,excludes:['lactose']},
{i:'s61',c:'sweet',n:'Какао готове солодке',k:76,p:3.2,f:2.6,cb:10,u:200,un:'склянка',ml:1,gb:[150,400],sug:9,sf:1.6,na:60,excludes:['lactose']},
/* --- готові страви: живуть у своїх категоріях, позначені dish:1 (КБЖВ приблизні) --- */
{i:'m01',c:'veg',n:'Борщ з яловичиною',k:58,p:3.2,f:2.8,cb:5,dish:1,fb:1.5,rc:'Бульйон на яловичині (300 г м’яса на 3 л), картопля, капуста, буряк тушкований з томатом і краплею оцту, морква з цибулею. Вихід ≈ 3,5 л.',excludes:['vegetarian']},
{i:'m02',c:'veg',n:'Борщ пісний',k:43,p:1.2,f:2.1,cb:5.2,dish:1,vegan:1,fb:1.6,rc:'Те саме без м’яса, на овочевому відварі; заправка — 2 ст. л. олії на каструлю. Вихід ≈ 3 л.'},
{i:'m03',c:'carb',n:'Вареники з картоплею',k:180,p:4.5,f:3.5,cb:33,dish:1,fb:1.5,rc:'Тісто: 300 г борошна + 150 мл води + яйце. Начинка: 700 г вареної картоплі з пасерованою цибулею. Вихід ≈ 1,2 кг (≈ 40 шт.).',excludes:['gluten']},
{i:'m04',c:'carb',n:'Вареники з сиром',k:212,p:9,f:6,cb:30,dish:1,fb:1,rc:'Тісто те саме; начинка — 500 г сиру 5% + яйце + дрібка солі. Вихід ≈ 1 кг.',excludes:['lactose','gluten']},
{i:'m05',c:'carb',n:'Вареники з вишнею',rare:1,k:165,p:3.8,f:1.5,cb:34,dish:1,fb:1.4,rc:'Тісто те саме; начинка — 600 г вишні без кісточок, цукор за смаком (враховано ≈ 40 г на всю порцію).',excludes:['gluten']},
{i:'m06',c:'carb',n:'Деруни',k:198,p:3.5,f:11,cb:22,dish:1,fb:1.8,rc:'1 кг картоплі, цибуля, яйце, 2 ст. л. борошна. Смажити на 2 ст. л. олії. Вихід ≈ 900 г.',excludes:['gluten']},
{i:'m07',c:'protein',n:'Голубці з м’ясом',k:124,p:6.5,f:6.5,cb:9.5,dish:1,fb:1.8,rc:'Качан капусти, 500 г фаршу, 150 г рису (сухого), морква з цибулею, томат. Тушкувати 40 хв. Вихід ≈ 1,8 кг.',excludes:['vegetarian']},
{i:'m08',c:'protein',n:'Сирники',k:220,p:13,f:9,cb:22,brk:1,dish:1,fb:0.8,rc:'500 г сиру 5%, 2 яйця, 3 ст. л. борошна, підсолоджувач. Смажити на сухій сковороді або запекти. Вихід ≈ 700 г.',excludes:['lactose','gluten']},
{i:'m09',c:'protein',n:'Гречаники',k:180,p:11,f:9,cb:13,dish:1,fb:1.5,rc:'400 г фаршу + 150 г вареної гречки + цибуля + яйце. Запікати 30 хв. Вихід ≈ 700 г.',excludes:['vegetarian']},
{i:'m10',c:'protein',n:'Котлета куряча парова',k:150,p:16,f:7,cb:6,dish:1,fb:0.5,rc:'500 г курячого фаршу, цибуля, 50 г вівсяних пластівців, яйце. На парі 25 хв. Вихід ≈ 600 г.',excludes:['vegetarian','gluten']},
{i:'m11',c:'carb',n:'Плов з куркою',k:165,p:8,f:5.5,cb:21,dish:1,fb:1.4,rc:'300 г рису (сухого), 400 г курки, морква, цибуля, 2 ст. л. олії, спеції. Вихід ≈ 1,4 кг.',excludes:['vegetarian']},
{i:'m12',c:'protein',n:'Печеня в горщику',k:120,p:7.5,f:5,cb:11,dish:1,fb:1.5,rc:'500 г м’яса, 700 г картоплі, морква, цибуля, 200 мл бульйону. Горщики, 180 °C, 60 хв. Вихід ≈ 1,5 кг.',excludes:['vegetarian']},
{i:'m13',c:'veg',n:'Овочеве рагу',k:75,p:1.8,f:3.8,cb:8.5,dish:1,vegan:1,fb:2.5,rc:'Кабачок, баклажан, перець, помідори, цибуля, морква — по 200–300 г, 2 ст. л. олії. Вихід ≈ 1,2 кг.'},
{i:'m14',c:'carb',n:'Млинці на молоці',k:190,p:6,f:6,cb:27,brk:1,dish:1,fb:0.8,rc:'2 яйця, 500 мл молока, 200 г борошна, 1 ст. л. олії. Вихід ≈ 800 г (≈ 12 шт.).',excludes:['lactose','gluten']},
{i:'m15',c:'protein',n:'Запіканка сирна',k:190,p:14,f:6,cb:20,brk:1,dish:1,fb:0.6,rc:'600 г сиру, 2 яйця, 60 г манки, підсолоджувач. Форма, 180 °C, 40 хв. Вихід ≈ 800 г.',excludes:['lactose','gluten']},
{i:'m16',c:'veg',n:'Салат «Вінегрет»',k:96,p:1.5,f:6,cb:9,dish:1,vegan:1,fb:2.4,rc:'Буряк, картопля, морква (по 250 г, варені), квашена капуста 200 г, огірки солоні 150 г, 2 ст. л. олії. Вихід ≈ 1,2 кг.'},
{i:'m17',c:'protein',n:'Юшка рибна',k:48,p:5.5,f:1.6,cb:2.8,dish:1,fb:0.8,rc:'400 г риби, картопля, морква, цибуля на 2,5 л води. Вихід ≈ 3 л.',excludes:['fish','vegetarian']},
{i:'m18',c:'protein',n:'Суп курячий з локшиною',k:62,p:4.5,f:2,cb:6.5,dish:1,fb:0.7,rc:'400 г курки на 2,5 л води, 80 г локшини, морква, цибуля. Вихід ≈ 3 л.',excludes:['vegetarian','gluten']},
{i:'m19',c:'protein',n:'Омлет з овочами',k:115,p:8.5,f:7.5,cb:3.5,brk:1,dish:1,fb:1,rc:'3 яйця, 50 мл молока, помідор, болгарський перець, зелень, 1 ч. л. олії. Вихід ≈ 300 г.',excludes:['lactose']},
{i:'m20',c:'protein',n:'Шакшука',k:110,p:7.5,f:6.5,cb:5.5,brk:1,dish:1,fb:1.5,rc:'3 яйця, 250 г томатів, болгарський перець, цибуля, часник, 1 ч. л. олії, спеції. Вихід ≈ 420 г.'},
{i:'m21',c:'carb',n:'Вівсяномлинець',k:185,p:10,f:6.5,cb:22,brk:1,dish:1,fb:3.2,rc:'50 г вівсяних пластівців, 2 яйця, 50 мл молока, дрібка солі. Смажити на сухій сковороді. Вихід ≈ 200 г.',excludes:['lactose','gluten']},
{i:'m22',c:'protein',n:'Ліниві вареники',k:175,p:12.5,f:4.5,cb:21,brk:1,dish:1,fb:0.8,rc:'400 г сиру 5%, 1 яйце, 90 г борошна, дрібка солі. Варити 3–4 хв після спливання. Вихід ≈ 550 г.',excludes:['lactose','gluten']},
{i:'m23',c:'carb',n:'Паста з куркою в томатному соусі',k:155,p:11,f:4,cb:18.5,dish:1,fb:1.6,rc:'200 г сухих макаронів із тв. сортів, 350 г курячого філе, 300 г томатів у власному соку, 1 ст. л. олії, часник, базилік. Вихід ≈ 1,1 кг.',excludes:['vegetarian','gluten']},
{i:'m24',c:'carb',n:'Гречка по-купецьки',k:148,p:9.5,f:5,cb:16,dish:1,fb:2.5,rc:'200 г сухої гречки, 350 г нежирної яловичини або індички, морква, цибуля, томатна паста, 1 ст. л. олії. Вихід ≈ 1,1 кг.',excludes:['vegetarian']},
{i:'m25',c:'veg',n:'Тушкована капуста з куркою',k:88,p:8.5,f:3.5,cb:5.5,dish:1,fb:2.4,rc:'700 г білокачанної капусти, 350 г курячого філе, морква, цибуля, томатна паста, 1 ст. л. олії. Вихід ≈ 1,1 кг.',excludes:['vegetarian']},
{i:'m26',c:'protein',n:'Тефтелі курячі в томаті',k:135,p:13.5,f:5.5,cb:7.5,dish:1,fb:1,rc:'500 г курячого фаршу, 80 г вареного рису, яйце, цибуля; соус із томатів і моркви. Тушкувати 30 хв. Вихід ≈ 850 г.',excludes:['vegetarian']},
{i:'m27',c:'protein',n:'Запечений хек з овочами',k:92,p:11,f:3.5,cb:4.2,dish:1,fb:1.4,rc:'500 г філе хека, кабачок, морква, помідор, цибуля, 1 ст. л. олії, лимон. Запікати 30 хв при 180 °C. Вихід ≈ 850 г.',excludes:['fish','vegetarian']},
{i:'m28',c:'protein',n:'Рибні котлети на парі',k:130,p:15,f:5,cb:6,dish:1,fb:0.6,rc:'500 г філе хека або минтаю, 50 г вівсяних пластівців, яйце, цибуля. На парі 25 хв. Вихід ≈ 600 г.',excludes:['fish','vegetarian','gluten']},
{i:'m29',c:'veg',n:'Овочевий крем-суп',k:52,p:1.8,f:2.2,cb:6.2,dish:1,vegan:1,fb:1.8,rc:'Гарбуз або кабачок 500 г, картопля 200 г, морква, цибуля, 1 ст. л. олії, вода. Збити блендером. Вихід ≈ 1,4 л.'},
{i:'m30',c:'veg',n:'Салат «Грецький»',k:95,p:3.2,f:7.5,cb:4,dish:1,fb:1.4,rc:'Помідори, огірки, болгарський перець, синя цибуля, 100 г сиру фета, 50 г оливок, 1,5 ст. л. оливкової олії. Вихід ≈ 750 г.',excludes:['lactose']},
{i:'m31',c:'protein',n:'Салат з тунцем та яйцем',k:108,p:12.5,f:5,cb:3.2,dish:1,fb:1.2,maxPerWeek:2,rc:'1 банка тунця у власному соку, 2 варені яйця, огірок, помідори, листовий салат, 1 ст. л. оливкової олії. Вихід ≈ 450 г.',excludes:['fish','vegetarian']}
];

/* Орієнтовні показники якості на 100 г. Це скринінг, а не лабораторний
   аналіз конкретного бренду: наймінливіший показник — натрій у готових
   продуктах. Явні значення для солоних/перероблених позицій мають пріоритет,
   решта оцінюється консервативно за категорією та складом. */
const SODIUM_OVERRIDES = {
  p15:300,p23:1200,p29:650,p35:900,p36:800,p38:400,p42:1200,
  c13:430,c14:450,c15:520,c25:600,c26:500,c27:600,c32:250,c33:480,
  d13:110,f13:650,f14:735,f22:635,f23:1200,f24:700,f25:1000,f26:1100,f28:520,f29:1100,
  v17:650,v27:1100,v33:450,v34:590,s15:525,s21:450,s22:430,s23:380,
  m01:320,m02:280,m03:420,m04:360,m05:180,m06:300,m07:350,m08:260,m09:330,
  m10:380,m11:300,m12:340,m13:220,m14:240,m15:230,m16:620,m17:300,m18:330,
  m19:290,m20:310,m21:240,m22:220,m23:320,m24:310,m25:340,m26:360,m27:280,
  m28:320,m29:250,m30:420,m31:380
};
const FREE_SUGAR_OVERRIDES = {
  d13:20,m05:3.5,
  s01:24,s02:50,s03:72,s04:70,s05:70,s06:81,s07:38,s08:30,s09:17,s10:12,s11:20,s12:50,
  s13:35,s15:1,s16:25,s17:55,s18:60,s19:58,s20:40,s21:12,s22:10,s23:22,s24:65,
  s25:38,s26:32,s27:28,s28:36,s29:34,s30:25,s31:24,s32:36,s35:30,s36:34
};
const QUALITY_CACHE = new Map();
function qualityNutrients(p){
  if(p && p.i && QUALITY_CACHE.has(p.i)) return QUALITY_CACHE.get(p.i);
  const n=(p.n||'').toLowerCase();
  let na = p.na!=null ? +p.na : SODIUM_OVERRIDES[p.i];
  if(na==null){
    if(p.dish) na=300;
    else if(p.c==='protein') na=/яйц/.test(n)?125:(p.vegan?25:70);
    else if(p.c==='dairy') na=55;
    else if(p.c==='carb') na=/хліб|лаваш|галет|бублик|сушк|печив/.test(n)?450:12;
    else if(p.c==='veg') na=25;
    else if(p.c==='fruit') na=5;
    else if(p.c==='fat') na=/сир|бринз|оливк|майонез|сало/.test(n)?700:5;
    else if(p.c==='sweet') na=120;
    else na=40;
  }
  let ratio=0.18;
  if(/масло вершкове/.test(n)) ratio=0.63;
  else if(/смалець|сало/.test(n)) ratio=0.40;
  else if(p.c==='dairy' || /сир|вершк|сметан|молочн/.test(n)) ratio=0.60;
  else if(p.c==='protein' && !p.vegan) ratio=/лосось|скумбр|оселед|риба|хек|минтай|тріск|судак|короп|щук|сом|тунець|кревет|кальмар|горбуш/.test(n)?0.24:0.35;
  else if(p.c==='sweet') ratio=0.48;
  else if(p.c==='fat' && p.oil) ratio=0.13;
  else if(p.c==='fat') ratio=0.16;
  const sf = p.sf!=null ? +p.sf : Math.max(0,Math.min(+p.f||0,(+p.f||0)*ratio));
  let sug = p.sug!=null ? +p.sug : FREE_SUGAR_OVERRIDES[p.i];
  if(sug==null) sug = p.c==='sweet' ? Math.max(0,(+p.cb||0)*0.5) : 0;
  const out = {na:Math.max(0,na),sf:Math.max(0,sf),sug:Math.max(0,sug),estimated:p.na==null||p.sf==null||p.sug==null};
  if(p && p.i) QUALITY_CACHE.set(p.i,out);
  return out;
}
function qualityLimits(t){
  return {na:2000, sf:t.kcal*0.10/9, sug:t.kcal*0.10/4};
}

/* USDA FoodData Central, 2026-12-15. Dry textured soy must be rehydrated. */
PRODUCTS.push(
  {i:'vp13',c:'protein',n:'Тофу твердий',k:144,p:17.3,f:8.72,cb:2.78,fb:2.3,vegan:1,veganOnly:1,roles:['snackProtein'],gb:[50,230],source:'FDC 172475',excludes:['soy']},
  {i:'vp14',c:'protein',n:'Текстурат із сої',k:327,p:51.5,f:1.2,cb:33.9,fb:17.5,dry:1,vegan:1,veganOnly:1,gb:[20,85],source:'FDC 1100465',excludes:['soy']}
);

/* USDA FoodData Central SR Legacy, read 2026-12-16 on fdc.nal.usda.gov.
   Values per 100 g of the stated basis; cb is carbohydrate by difference.
   Sources per record are in `source` and in FOOD_DATA.md. */
PRODUCTS.push(
  {i:'p43',c:'protein',n:'Тилапія',k:96,p:20.1,f:1.7,cb:0,fb:0,raw:1,na:52,sf:0.585,sug:0,source:'FDC 175176',excludes:['fish','vegetarian']},
  {i:'p44',c:'protein',n:'Форель',k:141,p:19.9,f:6.18,cb:0,fb:0,raw:1,na:51,sf:1.38,sug:0,source:'FDC 173717',excludes:['fish','vegetarian']},
  {i:'p45',c:'protein',n:'Креветки варені очищені',k:99,p:24,f:0.28,cb:0.2,na:111,sf:0.056,sug:0,gb:[60,200],source:'FDC 175180',excludes:['fish','vegetarian']},
  {i:'p46',c:'protein',n:'Кальмари',k:92,p:15.6,f:1.38,cb:3.08,fb:0,raw:1,na:44,sf:0.358,sug:0,source:'FDC 174223',excludes:['fish','vegetarian']},
  {i:'p47',c:'protein',n:'Кролик',k:136,p:20,f:5.55,cb:0,fb:0,raw:1,na:41,sf:1.66,sug:0,source:'FDC 172521',excludes:['vegetarian']},
  {i:'p48',c:'protein',n:'Сосиски',rare:1,k:290,p:10.3,f:25.8,cb:4.17,fb:0,na:1090,sf:7.67,gb:[50,150],maxPerWeek:2,source:'FDC 172968',excludes:['vegetarian']},
  {i:'c34',c:'carb',n:'Картопляне пюре',k:113,p:1.86,f:4.22,cb:16.8,fb:1.5,na:317,sf:2.61,sug:0,source:'FDC 168555',excludes:['lactose']},
  {i:'c35',c:'carb',n:'Вермішель',k:371,p:13,f:1.51,cb:74.7,fb:3.2,dry:1,na:6,sf:0.277,sug:0,source:'FDC 169736',excludes:['gluten']},
  {i:'c36',c:'carb',n:'Рисова локшина',k:364,p:5.95,f:0.56,cb:80.2,fb:1.6,dry:1,na:182,sf:0.153,sug:0,source:'FDC 169742'},
  {i:'c37',c:'carb',n:'Гречана локшина (соба)',k:336,p:14.4,f:0.71,cb:74.6,dry:1,na:792,sf:0.136,sug:0,source:'FDC 168906',excludes:['gluten']},
  {i:'c38',c:'carb',n:'Батат печений',k:90,p:2.01,f:0.15,cb:20.7,fb:3.3,na:36,sf:0.052,sug:0,source:'FDC 168483'},
  {i:'c39',c:'carb',n:'Кукурудзяні пластівці',k:384,p:5.9,f:0.91,cb:88,fb:2.7,brk:1,gb:[30,80],na:571,sf:0.227,sug:7.84,source:'FDC 174648'},
  {i:'c40',c:'carb',n:'Мюслі з сухофруктами',rare:1,k:388,p:9.5,f:6.3,cb:73.8,fb:8.5,brk:1,gb:[30,80],na:8,sf:0.711,sug:23.2,source:'FDC 169076',excludes:['gluten','nuts','lactose']},
  {i:'d20',c:'dairy',n:'Йогурт грецький 5%',k:97,p:9,f:5,cb:3.98,fb:0,brk:1,na:35,sf:2.4,sug:0,source:'FDC 171304',excludes:['lactose']},
  {i:'d21',c:'dairy',n:'Сир кисломолочний зерновий 2%',k:81,p:10.4,f:2.27,cb:4.76,fb:0,brk:1,na:308,sf:1.24,sug:0,source:'FDC 172182',excludes:['lactose']},
  {i:'f30',c:'fat',n:'Авокадо',k:160,p:2,f:14.7,cb:8.53,fb:6.7,gb:[30,150],na:7,sf:2.13,sug:0,source:'FDC 171705'},
  {i:'f31',c:'fat',n:'Фісташки',k:560,p:20.2,f:45.3,cb:27.2,fb:10.6,na:1,sf:5.91,sug:0,source:'FDC 170184',excludes:['nuts']},
  {i:'f32',c:'fat',n:'Насіння чіа',k:486,p:16.5,f:30.7,cb:42.1,fb:34.4,brk:1,u:10,un:'ст. л.',na:16,sf:3.33,sug:0,source:'FDC 170554'},
  {i:'f33',c:'fat',n:'Кунжут',k:573,p:17.7,f:49.7,cb:23.4,fb:11.8,u:10,un:'ст. л.',gb:[5,30],na:11,sf:6.96,sug:0,source:'FDC 170150'},
  {i:'f34',c:'fat',n:'Сало',rare:1,k:812,p:2.92,f:88.7,cb:0,fb:0,gb:[10,50],sf:32.2,sug:0,source:'FDC 167811',excludes:['vegetarian']},
  {i:'v41',c:'veg',n:'Томати у власному соку',k:16,p:0.79,f:0.25,cb:3.47,fb:1.9,na:115,sf:0.034,sug:0,source:'FDC 170051'},
  {i:'r35',c:'fruit',n:'Гранат',k:83,p:1.67,f:1.17,cb:18.7,fb:4,na:3,sf:0.12,sug:0,source:'FDC 169134'},
  {i:'r36',c:'fruit',n:'Ананас',k:50,p:0.54,f:0.12,cb:13.1,fb:1.4,brk:1,na:1,sf:0.009,sug:0,source:'FDC 169124'},
  {i:'r37',c:'fruit',n:'Нектарин',k:44,p:1.06,f:0.32,cb:10.6,fb:1.7,brk:1,na:0,sf:0.025,sug:0,source:'FDC 169914'},
  {i:'r38',c:'fruit',n:'Ожина',k:43,p:1.39,f:0.49,cb:9.61,fb:5.3,brk:1,na:1,sf:0.014,sug:0,source:'FDC 173946'}
);
/* Manufacturer labels, read 2026-12-16 (USDA has no matching product). */
PRODUCTS.push(
  {i:'d22',c:'dairy',n:'Айран 1%',k:29,p:1.4,f:1,cb:3.5,brk:1,sug:0,source:'Етикетка: айран «Гормолзавод №1» 1%, zakaz.ua',excludes:['lactose']},
  {i:'d23',c:'dairy',n:'Пудинг протеїновий ванільний',k:76,p:10,f:1.5,cb:5.5,brk:1,u:200,un:'шт.',iw:1,gb:[100,200],na:48,sf:1,sug:4,source:'Етикетка: Ehrmann High Protein пудинг ваніль',excludes:['lactose']},
  {i:'d24',c:'dairy',n:'Сирний десерт ванільний 7%',k:149,p:10.9,f:7,cb:11.8,brk:1,gb:[50,150],sug:5.5,source:'Етикетка: десерт «Наше» йогурт-ваніль 7%, zakaz.ua',excludes:['lactose']}
);
/* Dishes: values calculated from the listed ingredients and yield on 2026-12-16. */
PRODUCTS.push(
  {i:'m32',c:'carb',n:'Пельмені домашні',k:190,p:11.3,f:5.1,cb:24,dish:1,fb:1,maxPerWeek:2,rc:'Тісто: 350 г борошна, яйце, 150 мл води. Начинка: 250 г яловичого і 200 г свинячого фаршу, цибуля, 50 мл води. Варити 7–8 хв. Вихід ≈ 1,15 кг (≈ 60 шт.).',excludes:['vegetarian']},
  {i:'m33',c:'veg',n:'Салат «Олів’є»',rare:1,k:161,p:4.8,f:12,cb:8.1,dish:1,fb:1.6,maxPerWeek:2,rc:'400 г вареної картоплі, 150 г моркви, 4 яйця, 250 г сосисок, 200 г солоних огірків, 200 г горошку, 150 г майонезу, трохи цибулі. Вихід ≈ 1,6 кг.',excludes:['vegetarian']},
  {i:'m34',c:'protein',n:'Котлета домашня',k:222,p:15.5,f:14.7,cb:6.3,dish:1,fb:0.5,maxPerWeek:3,rc:'500 г яловичого фаршу, 60 г батона, намоченого в 80 мл молока, яйце, цибуля. Обсмажити на 20 г олії й довести під кришкою. Вихід ≈ 680 г (≈ 8 шт.).',excludes:['vegetarian']},
  {i:'m35',c:'protein',n:'Курка запечена',k:219,p:25.4,f:12.7,cb:0.4,dish:1,fb:0,rc:'1 кг курячих стегон без шкіри, 1 ст. л. олії, часник, спеції. Запікати 40 хв при 200 °C. Вихід ≈ 750 г.',excludes:['vegetarian']},
  {i:'m36',c:'protein',n:'Гуляш з яловичини',k:123,p:12.7,f:5.7,cb:4.1,dish:1,fb:0.8,rc:'600 г яловичини, 200 г цибулі, морква, 40 г томатної пасти, 1 ст. л. борошна, 20 г олії, 400 мл води. Тушкувати 1,5 год. Вихід ≈ 1,1 кг.',excludes:['vegetarian']},
  {i:'m37',c:'veg',n:'Капусняк',k:34,p:2.3,f:1.2,cb:3.2,dish:1,fb:0.7,rc:'300 г свинини на 2,5 л води, 400 г квашеної капусти, 500 г картоплі, морква, цибуля, 20 г олії. Вихід ≈ 3,5 л.',excludes:['vegetarian']},
  {i:'m38',c:'veg',n:'Гороховий суп',k:53,p:4,f:1.3,cb:6.4,dish:1,fb:1.2,rc:'250 г сухого гороху, 300 г свинини на 2,5 л води, 400 г картоплі, морква, цибуля, 15 г олії. Вихід ≈ 3,2 л.',excludes:['vegetarian']}
);
// A chocolate bar is packaging, not a serving constraint.
for(const p of PRODUCTS) if(p.un==='плитка'){ delete p.iw; delete p.u; delete p.un; }

// Approximate grocery weights per cooked yield. Values missing from the original
// recipe use typical kitchen quantities. Keep raw, dry and cooked IDs distinct.
const KITCHEN = {
  flour:['Борошно пшеничне','Wheat flour','gluten'], sugar:['Цукор','Sugar'],
  potato:['Картопля сира','Raw potatoes'], batat:['Батат сирий','Raw sweet potato'],
  mackerel:['Скумбрія сира, філе','Raw mackerel fillet','fish','vegetarian'],
  bacon:['Бекон сирий','Raw bacon','vegetarian','lactose','gluten','soy','egg'], carrot:['Морква варена','Cooked carrot'],
  noodle:['Локшина яєчна','Egg noodles','gluten','egg'], buck:['Гречка варена','Cooked buckwheat'],
  rice:['Рис варений','Cooked rice'], tomato:['Томати у власному соку','Canned tomatoes'],
  vinegar:['Оцет','Vinegar'], sweetener:['Підсолоджувач','Sweetener']
};
/* What to buy for foods that are planned cooked but sold raw or dry: [grocery id, grams to buy
   per cooked gram]. The ratio is the energy per 100 g cooked divided by raw or dry, so boiling
   water in or out never changes the food itself. Only the shopping list uses it. */
const BUY_AS = {
  c11:['potato',1.06], c31:['potato',1.21], rice:['c02',0.38], buck:['c01',0.27],
  dppasta:['c30',0.46], vp07:['c17',0.35], carrot:['v08',1], v09:['v37',1.02],
  c38:['batat',1.05], vp10:['c24',0.4],
  p14:['mackerel',1.28],
  /* Bacon leaves most of its fat in the pan, so it goes by cooked weight, not by energy. */
  dpbacon:['bacon',3.27],
  /* Dishes made of several foods: a list of the same pairs. Sources are in FOOD_DATA.md. */
  c34:[['potato',0.855],['d05',0.15],['f03',0.046]], c28:[['v19',0.47],['c07',0.15]],
  v18:[['v10',0.32],['v01',0.36],['v02',0.3],['f02',0.045]], dpfries:[['potato',2.26],['f02',0.147]]
};
/* Raw foods that exist only for the shopping list, never offered in stock search. */
const SHOP_ONLY = new Set(['batat','mackerel','bacon']);
/* Always a list of [grocery id, ratio], also for foods bought as they are. */
const buyParts=id=>!BUY_AS[id]?[[id,1]]:Array.isArray(BUY_AS[id][0])?BUY_AS[id]:[BUY_AS[id]];
/* Generic per-100 g estimates for pantry-only ingredients (USDA SR Legacy
   equivalents); sweetener here is the noncaloric recipe assumption. */
const RECIPE_PANTRY = Object.fromEntries(Object.entries({
  flour:[364,10.33,0.98,76.31,2.7,'carb',1],
  sugar:[387,0,0,99.98,0,'sweet'],
  potato:[77,2.05,0.09,17.49,2.1,'carb',0,1],
  batat:[86,1.57,0.05,20.1,3,'carb',0,1],
  mackerel:[205,18.6,13.9,0,0,'protein',0,1],
  bacon:[393,13.7,37.1,0,0,'protein',0,1],
  carrot:[35,0.76,0.18,8.22,3,'veg'],
  noodle:[384,14.16,4.44,71.27,3.3,'carb',1],
  buck:[92,3.38,0.62,19.94,2.7,'carb'],
  rice:[130,2.69,0.28,28.17,0.4,'carb'],
  tomato:[21,0.85,0.13,4.53,1.1,'veg'],
  vinegar:[21,0,0,0.93,0,'veg'],
  sweetener:[0,0,0,0,0,'veg']
}).map(([i,[k,p,f,cb,fb,c,dry,raw]])=>[i,{i,n:KITCHEN[i][0],en:KITCHEN[i][1],excludes:[...KITCHEN[i].slice(2),...(i==='noodle'?['nonVegan']:[])],vegan:!KITCHEN[i].includes('vegetarian')&&i!=='noodle',k,p,f,cb,fb,c,dry,raw}]));
function recipeValues(recipe, lookup){
  const fields=['k','p','f','cb','fb'];
  if(!recipe?.yieldG||!recipe.parts)return null;
  const per100=Object.fromEntries(fields.map(k=>[k,0]));
  for(const [id,g] of Object.entries(recipe.parts)){
    const ingredient=lookup(id);
    if(!ingredient||!Number.isFinite(g)||g<=0||fields.slice(0,4).some(k=>!Number.isFinite(ingredient[k])))return null;
    for(const k of fields)per100[k]+=(ingredient[k]||0)*g/recipe.yieldG;
  }
  return per100;
}
const BATCH_RECIPES = [
 [3500,{p03:300,potato:400,v03:400,v37:250,v34:50,v08:120,v20:100,vinegar:5}],
 [3000,{potato:400,v03:400,v37:250,v34:50,v08:120,v20:100,f02:28,vinegar:5}],
 [1200,{flour:300,p18:55,c11:700,v20:100,f02:10}],
 [1000,{flour:300,p18:110,p20:500}],
 [1100,{flour:300,p18:55,r20:600,sugar:40}],
 [900,{potato:1000,v20:100,p18:55,flour:30,f02:28}],
 [1800,{v03:900,p33:500,c02:150,v08:100,v20:100,v34:40}],
 [700,{p20:500,p18:110,flour:45,sweetener:3}],
 [700,{p33:400,buck:150,v20:100,p18:55}],
 [600,{p01:500,v20:80,c04:50,p18:55}],
 [1400,{c02:300,p01:400,v08:150,v20:100,f02:28}],
 [1500,{p03:500,potato:700,v08:150,v20:100}],
 [1200,{v06:250,v14:250,v07:250,v02:250,v20:200,v08:200,f02:28}],
 [800,{p18:110,d05:500,flour:200,f02:14}],
 [800,{p20:600,p18:110,c23:60,sweetener:3}],
 [1200,{v09:250,c11:250,carrot:250,v17:200,v27:150,f02:28}],
 [3000,{p09:400,potato:300,v08:100,v20:80}],
 [3000,{p01:400,noodle:80,v08:100,v20:80}],
 [300,{p18:165,d05:50,v02:80,v07:60,v23:5,f02:5}],
 [420,{p18:165,v02:250,v07:90,v20:60,v22:5,f02:5}],
 [200,{c04:50,p18:110,d05:50}],
 [550,{p20:400,p18:55,flour:90}],
 [1100,{c10:200,p01:350,tomato:300,f01:14,v22:5}],
 [1100,{c01:200,p03:350,v08:100,v20:100,v34:30,f02:14}],
 [1100,{v03:700,p01:350,v08:100,v20:100,v34:30,f02:14}],
 [850,{p01:500,rice:80,p18:55,v20:80,v02:180,v08:100}],
 [850,{p09:500,v06:150,v08:80,v02:120,v20:80,f01:14}],
 [600,{p09:500,c04:50,p18:55,v20:80}],
 [1400,{v06:500,potato:200,v08:100,v20:100,f02:14}],
 [750,{v02:220,v01:180,v07:120,v20:55,f29:100,f14:50,f01:21}],
 [450,{p15:150,p18:110,v01:80,v02:75,v10:30,f01:14}],
 [1150,{flour:350,p18:55,p33:250,p05:200,v20:100}],
 [1600,{c11:400,v08:150,p18:220,p48:250,v27:200,v28:200,f22:150,v20:50}],
 [680,{p33:500,c26:60,d05:80,p18:55,v20:100,f02:20}],
 [750,{p37:1000,f02:15,v22:10}],
 [1100,{p03:600,v20:200,v08:100,v34:40,flour:20,f02:20}],
 [3500,{p05:300,v17:400,potato:500,v08:120,v20:100,f02:20}],
 [3200,{c24:250,p05:300,potato:400,v08:100,v20:100,f02:15}]
];
/* Everyday options are manual, not automatic menu defaults. Pack labels take precedence. */
const EVERYDAY_FOODS = [
 ['dpcoffee','Кава чорна без цукру','Black coffee, unsweetened','veg',1,0.12,0.02,0,0,[],true,1],
 ['dptea','Чай без цукру','Unsweetened tea','veg',1,0,0,0.2,0,[],true,1],
 ['dppasta','Макарони варені','Cooked pasta','carb',157,5.8,0.9,30.9,1.8,['gluten'],true],
 ['dpwhitebread','Хліб білий','White bread','carb',266,8.8,3.3,49,2.7,['gluten','lactose','soy'],false,0,35],
 ['dpbaguette','Багет','Baguette','carb',274,9,2,55,2.3,['gluten'],true,0,35],
 ['dpgouda','Сир Гауда','Gouda','fat',356,24.9,27.4,2.2,0,['lactose']],
 ['dpedam','Сир Едам','Edam','fat',357,25,28,1.4,0,['lactose']],
 ['dpcheddar','Сир Чедер','Cheddar','fat',403,23,33,3.4,0,['lactose']],
 ['dpparm','Сир Пармезан','Parmesan','fat',392,35.8,25.8,3.2,0,['lactose']],
 ['dpcream','Крем-сир','Cream cheese','fat',350,6.2,34.4,5.5,0,['lactose']],
 ['dpsausage','Ковбаса варена (типова)','Cooked sausage (typical)','protein',250,12,22,2,0,['vegetarian','lactose','gluten','soy','egg']],
 ['dpsalami','Салямі (типова)','Salami (typical)','protein',400,22,34,2,0,['vegetarian','lactose','gluten','soy','egg']],
 ['dpham','Шинка свиняча (типова)','Pork ham (typical)','protein',140,19,6,2,0,['vegetarian','lactose','gluten','soy','egg']],
 ['dpbacon','Бекон смажений (типовий)','Fried bacon (typical)','protein',540,37,42,1,0,['vegetarian','lactose','gluten','soy','egg']],
 ['dpketchup','Кетчуп (типовий)','Ketchup (typical)','veg',110,1.5,0.2,26,0.3,[],true],
 ['dpmustard','Гірчиця столова (типова)','Prepared mustard (typical)','veg',66,4.4,4,5.8,3.3,[],true],
 ['dpsoysauce','Соєвий соус (типовий)','Soy sauce (typical)','veg',53,8.1,0.6,4.9,0.8,['soy','gluten'],false,1],
 ['dpfries','Картопля фрі (типова)','French fries (typical)','carb',312,3.4,15,41,3.8,['gluten'],true]
];
for(const [i,n,en,c,k,p,f,cb,fb,excludes,vegan,ml,u] of EVERYDAY_FOODS)
  PRODUCTS.push({i,n,en,c,k,p,f,cb,fb,excludes,vegan:!!vegan,ml:!!ml,u,un:'скиб.',iw:!!u,manualOnly:1,estimate:true});
for(const i of ['rice','buck'])PRODUCTS.push({...RECIPE_PANTRY[i],manualOnly:1,estimate:true});
const FOOD_FAMILIES = [
 ['p18','p19','noodle'],['c11','c31','c34','dpfries','potato'],['c38','batat'],['p14','mackerel'],['dpbacon','bacon'],['v09','v37'],['v08','carrot'],
 ['c01','buck'],['c02','c03','c29','rice'],['v02','v39','v34','v41','tomato'],
 ['p20','p21','p39','d06','d21'],['d05','d15','d18'],['c10','c30','c35','noodle'],
 ['vp07','c17'],['vp08','vp11','c18'],['vp09','c19'],['vp10','c24'],
 ['f08','f21'],['f03','f27'],['p03','p33']
];
const FOOD_ALIASES=new Map(FOOD_FAMILIES.flatMap(group=>group.map(id=>[id,group])));
/* Allergen tags added after the product table. Sources for branded items are
   manufacturer or UK retailer label PDFs (see FOOD_DATA.md, "Allergen tags").
   Generic sweets, cakes and processed meats use their typical recipe; brands vary,
   so for an allergy filter we exclude whenever the allergen is a usual ingredient
   or a usual "may contain" warning. A false exclusion costs one menu choice;
   a missed one can cost a reaction. */
const ALLERGEN_TAGS = {
  egg:['p18','p19','f22',
    's03','s05','s08','s10','s11','s13','s20','s21','s22','s23',
    's25','s26','s27','s28','s29','s30','s31','s32','s35','s36',
    's37','s38'],
  nuts:['f04','f05','f06','f07','f08','f21','f31',
    's01','s02','s07','s12','s13',
    's25','s26','s27','s28','s29','s30','s31','s32','s36',
    's37','s38','s39','s40','s42','s44','s45','s46','s48','s49'],
  gluten:['c39','s12','s38','s45','s49','p48'],
  soy:['vp13','vp14','p35','p41','p48',
    's01','s02','s12','s13','s16','s35',
    's37','s38','s39','s41','s42','s43','s44','s45','s46','s48','s49'],
  lactose:['p48']
};
for(const [tag,ids] of Object.entries(ALLERGEN_TAGS)) for(const id of ids){
  const p=PRODUCTS.find(x=>x.i===id);
  if(p && !p.excludes?.includes(tag)) p.excludes=[...p.excludes||[],tag];
}
for(const [index,[yieldG,parts]] of BATCH_RECIPES.entries()){
  const dish=PRODUCTS.find(p=>p.i==='m'+String(index+1).padStart(2,'0'));
  dish.recipe={yieldG,parts};
  const tags=Object.keys(parts).flatMap(id=>PRODUCTS.find(p=>p.i===id)?.excludes||KITCHEN[id]?.slice(2)||[]);
  dish.excludes=[...new Set([...(dish.excludes||[]),...tags])];
  const values=recipeValues(dish.recipe,id=>PRODUCTS.find(p=>p.i===id)||RECIPE_PANTRY[id]);
  if(values)Object.assign(dish,values);

}

/* Фільтри охоплюють і типовий склад, і можливі домішки або іншу рецептуру.
   Назви без виробника не гарантують сталого складу. */
const UNCERTAIN_TAGS = {
  egg:'s08 s10 s13 s20 s21 s22 s23 s36',
  nuts:'s01 s02 s07 s12 s13 s26 s27 s28 s29 s30 s31 s32 s36 s38 s39 s40 s48 s49',
  lactose:'p48 c40', gluten:'c39 s12 s45 s49 p48',
  soy:'p35 p41 p48 s01 s02 s12 s13 s16 s35 s48 s49'
};
for(const p of [...PRODUCTS].sort((a,b)=>Number(!!a.recipe)-Number(!!b.recipe))){
  const tags=(p.excludes||[]).filter(t=>!['vegetarian','nonVegan'].includes(t));
  const ingredients=Object.keys(p.recipe?.parts||{});
  p.mayContain=tags.filter(t=>UNCERTAIN_TAGS[t]?.split(' ').includes(p.i) ||
    (ingredients.some(id=>PRODUCTS.find(x=>x.i===id)?.mayContain?.includes(t)) &&
     !ingredients.some(id=>PRODUCTS.find(x=>x.i===id)?.contains?.includes(t)||KITCHEN[id]?.slice(2).includes(t))));
  p.contains=tags.filter(t=>!p.mayContain.includes(t));
}

/* Орієнтовні місяці українського врожаю або звичної доступності.
   Відсутність запису означає цілорічний вибір. */
const LOCAL_SEASONS = {
  r04:[11,2],r06:[8,2],r08:[7,9],r09:[7,10],r10:[6,8],r11:[8,10],
  r12:[5,7],r13:[6,8],r14:[6,9],r15:[7,9],r16:[7,9],r17:[10,2],
  r20:[6,7],r21:[5,7],r22:[6,8],r23:[6,8],r34:[6,9],r35:[10,2],
  r37:[7,9],r38:[7,9],v06:[5,10],v14:[7,10],v16:[4,6],v19:[8,3],c16:[7,9]
};
function culinaryProfile(p){
  const inGroup=ids=>ids.split(' ').includes(p.i);
  const cereal=inGroup('c04 c07 c23 c28 c39 c40 m05 m14 m21');
  const bread=inGroup('c13 c14 c15 c25 c26 c27 c33');
  const creamy=inGroup('p20 p21 p39 p41 vp12 d02 d03 d06 d13 d17 d19 d20 d21 d23 d24 m04 m08 m15 m22');
  const seed=inGroup('f04 f05 f06 f07 f08 f09 f11 f19 f21 f31 f32 f33');
  const sweet=p.c==='fruit'||p.c==='sweet'&&p.i!=='s15'||inGroup('d13 d23 d24 m05 c40');
  const neutral=bread||seed||creamy||cereal||inGroup('vp13 c01 c02 c03 c29');
  const taste=sweet?'sweet':neutral?'neutral':'savory';
  const meals=p.c==='sweet'?['sw']:p.c==='fruit'?['b','s1','s2','sw']:
    cereal||creamy?['b','s1','s2']:p.c==='veg'||p.oil?['l','d']:
    bread||seed||p.brk||p.roles?.includes('snackProtein')?['b','s1','s2','l','d']:['l','d'];
  const minutes=inGroup('c17 c18 c19 c24 m36')?90:p.dish?40:
    inGroup('c04 c09 c23 p18 p19 vp14')?10:p.raw?30:p.dry?20:5;
  const group=bread?'bread':cereal?'cereal':creamy?'creamy':seed?'seed':p.c;
  return {group,taste,meals,minutes,months:LOCAL_SEASONS[p.i]};
}
for(const p of PRODUCTS)p.cuisine=culinaryProfile(p);
