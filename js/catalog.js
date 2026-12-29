// Стартові відстані, метри: [між рядами, між лунками]. Округлені з дюймів.
// Це відправна точка, а не рекомендація для конкретного сорту чи теплиці.
export const SOURCES = {
  MU: { name: 'University of Missouri Extension, G6201', url: 'https://extension.missouri.edu/publications/g6201/2' },
  USUg: { name: 'Utah State University Extension, Garlic', url: 'https://extension.usu.edu/yardandgarden/research/garlic-in-the-garden' },
  USUs: { name: 'Utah State University Extension, Strawberries', url: 'https://extension.usu.edu/yardandgarden/research/strawberries-in-the-garden' },
  KSU: { name: 'Kansas State University, MF352 (сад і ягідники)', url: 'https://bookstore.ksre.ksu.edu/pubs/mf352.pdf' },
  NCR: { name: 'North Central Regional Extension, NCR556 (багаторічні квіти)', url: 'https://sanweb.lib.msu.edu/DMC/extension_publications/NCR556/NCR556.pdf' },
  UNL: { name: 'University of Nebraska–Lincoln Extension, G1742 (цибулинні)', url: 'https://extensionpubs.unl.edu/publication/g1742/2007/html/view' },
  CSU: { name: 'Colorado State University Extension (гладіолуси)', url: 'https://extension.colostate.edu/resource/spring-planted-bulbs-corms-and-roots' },
  MSU: { name: 'Mississippi State University Extension (троянди)', url: 'https://extension.msstate.edu/lawn-and-garden/flower-gardens/site-selection-bed-preparation-and-planting-roses' },
  MT: { name: 'Montana State University Extension (циннії)', url: 'https://www.montana.edu/extension/powderriver/documents/flowers/MT199501AG.pdf' },
  RU: { name: 'Rutgers Cooperative Extension, FS129', url: 'https://extension.rutgers.edu/fs129' },
};
const c = (id, name, color, row, hole, src = 'MU', note = '') =>
  ({ id, name, color, rowSpacing: row, holeSpacing: hole, margin: hole >= 0.3 ? 0.25 : 0.1, src, note });
/** Квітка: одна відстань в обидва боки; h: висота, м. Без src відстань вибрано умовно. */
const fl = (id, name, color, step, h, src = null) => ({ id, name, color, rowSpacing: step, holeSpacing: step, margin: .1, src, note: src ? '' : 'відстань умовна', flower: true, h });
export const CROPS = [
  c('tomato', 'Томат', '#d8402a', 1.05, 0.45, 'MU', 'на опорі'),
  c('pepper', 'Перець', '#e8792b', 0.75, 0.45),
  c('eggplant', 'Баклажан', '#7b4a9e', 0.6, 0.6),
  c('cucumber', 'Огірок', '#4f9a3a', 0.9, 1.2, 'MU', 'без шпалери'),
  c('zucchini', 'Кабачок', '#86a832', 1.2, 1.2),
  c('pumpkin', 'Гарбуз', '#ea9222', 1.2, 1.5),
  c('cabbage', 'Капуста', '#79b48a', 0.6, 0.3),
  c('broccoli', 'Броколі', '#3d8463', 0.75, 0.6),
  c('cauliflower', 'Цвітна капуста', '#e3dcb4', 0.6, 0.6),
  c('onion', 'Цибуля', '#c98a4b', 0.45, 0.08),
  c('garlic', 'Часник', '#d9c9d6', 0.2, 0.1, 'USUg'),
  c('carrot', 'Морква', '#f08a24', 0.45, 0.08),
  c('beet', 'Буряк', '#a12a54', 0.45, 0.08),
  c('radish', 'Редис', '#e0507a', 0.45, 0.03),
  c('potato', 'Картопля', '#cfb173', 0.75, 0.3),
  c('batat', 'Батат', '#b8634a', 0.75, 0.3),
  c('pea', 'Горох', '#9ccc4e', 0.6, 0.05),
  c('bean', 'Квасоля кущова', '#5fae7f', 0.6, 0.08),
  c('corn', 'Кукурудза цукрова', '#f2ca3a', 0.9, 0.25),
  c('lettuce', 'Салат головчастий', '#a9d65c', 0.45, 0.15),
  c('spinach', 'Шпинат', '#2f8f4e', 0.45, 0.08),
  c('parsley', 'Петрушка', '#58b368', 0.4, 0.15, 'RU'),
  c('strawberry', 'Полуниця', '#e2304a', 0.3, 0.3, 'USUs', 'загущена посадка без вусів'),
  c('raspberry', 'Малина', '#c8324f', 1.8, 0.75, 'KSU', 'червона'),
  c('blackberry', 'Ожина', '#54407a', 2.1, 0.9, 'KSU', 'пряморосла'),
  fl('marigold', 'Чорнобривці', '#f29a1f', .25, .4), fl('petunia', 'Петунія', '#b04fc0', .3, .35), fl('zinnia', 'Цинія', '#e8476a', .45, .8, 'MT'), fl('cosmos', 'Космея', '#e58ac0', .3, 1), fl('aster', 'Айстра', '#7d6fd0', .25, .55),
  fl('snapdragon', 'Ротики', '#f0728a', .25, .5), fl('salvia', 'Сальвія', '#d3302f', .3, .4), fl('begonia', 'Бегонія', '#ef6f6c', .2, .3), fl('pansy', 'Братки', '#5a49b8', .15, .2), fl('nasturtium', 'Настурція', '#f27b2c', .3, .35), fl('sunflower', 'Соняшник', '#f0c22b', .45, 2),
  fl('tulip', 'Тюльпан', '#e23b57', .15, .5, 'UNL'), fl('narcissus', 'Нарцис', '#f3d64a', .15, .4, 'UNL'), fl('hyacinth', 'Гіацинт', '#6f7fe0', .2, .2, 'UNL'), fl('crocus', 'Крокус', '#9a6bd1', .1, .1, 'UNL'), fl('allium', 'Алліум', '#a05cc0', .3, 1, 'UNL'), fl('lily', 'Лілія', '#f4a68c', .3, .9), fl('gladiolus', 'Гладіолус', '#ea5f7e', .15, .9, 'CSU'), fl('dahlia', 'Жоржина', '#c2255c', .6, 1.1),
  fl('rose', 'Троянда', '#d6204a', .9, 1, 'MSU'), fl('peony', 'Півонія', '#e77fa8', .75, .75, 'NCR'), fl('iris', 'Ірис', '#6a5acd', .35, .7, 'NCR'), fl('daylily', 'Лілійник', '#f08c3a', .7, .8, 'NCR'), fl('lavender', 'Лаванда', '#8f7fd6', .45, .5, 'NCR'), fl('phlox', 'Флокс', '#d96fc0', .45, .9, 'NCR'), fl('mum', 'Хризантема', '#d9a21f', .6, .7, 'NCR'), fl('hosta', 'Хоста', '#5f9e6e', .8, .6, 'NCR'), fl('echinacea', 'Ехінацея', '#c9649b', .5, 1.1, 'NCR'),
  { id: 'custom', name: 'Інша культура', color: '#5b8fd0', rowSpacing: 0.5, holeSpacing: 0.3, margin: 0.25, src: null, note: '' },
];
export const cropById = id => CROPS.find(k => k.id === id) || CROPS[CROPS.length - 1];

/** Види об'єктів. layer: шар; round: круг (w = h = діаметр); inHouse: рухається разом із теплицею. */
export const TYPES = {
  bed: { name: 'Грядка', layer: 'beds', w: 4, h: 1, inHouse: true },
  greenhouse: { name: 'Теплиця', layer: 'builds', w: 4, h: 12 },
  path: { name: 'Доріжка', layer: 'paths', w: 1, h: 8, inHouse: true },
  cover: { name: 'Газон', layer: 'covers', w: 5, h: 5 },
  tree: { name: 'Дерево', layer: 'garden', w: 3, h: 3, round: true },
  bush: { name: 'Кущ', layer: 'garden', w: 1.2, h: 1.2, round: true },
  tank: { name: 'Єврокуб', layer: 'water', w: 1, h: 1.2, round: true, inHouse: true },
  note: { name: 'Виноска', layer: 'notes', w: 3, h: 0.8 },
  building: { name: 'Споруда', layer: 'builds', w: 4, h: 3 },
  pipe: { name: 'Труба', layer: 'water', w: 0, h: 0 },
  tap: { name: 'Кран', layer: 'water', w: 0.3, h: 0.3, round: true, inHouse: true },
  sprinkler: { name: 'Дощувач', layer: 'water', w: 6, h: 6, round: true, inHouse: true },
  part: { name: 'Арматура', layer: 'water', w: 0.3, h: 0.3, round: true, inHouse: true, hidden: true },
};
/** Кнопки з готовими налаштуваннями. */
export const PRESETS = { outtree: { name: 'Дерево за межею', type: 'tree', d: 5, after: 'building', stamp: true }, outbuild: { name: 'Споруда за межею', type: 'building', after: 'building' },
  wild: { name: 'Необроблена', type: 'cover', after: 'cover' },
  flowerbed: { name: 'Клумба', type: 'bed', after: 'bed', crop: 'marigold' }, flower: { name: 'Квіти поштучно', pick: 'Троянда', type: 'bush', after: 'bush', stamp: true } };
/** Знизу догори. */
export const LAYERS = { covers: 'Покриття', paths: 'Доріжки', builds: 'Споруди', beds: 'Грядки', garden: 'Сад', water: 'Полив', notes: 'Виноски' };
export const LAYER_COLOR = { covers: '#a6c98c', paths: '#c8ba9b', builds: '#84bcc1', beds: '#b18c63', garden: '#4f9461', water: '#6da7c4', notes: '#c8ac5e' };
/** mow: цю поверхню косять. */
export const MATERIALS = {
  lawn: { name: 'Газон', color: '#b5d197', mow: true }, grass: { name: 'Трава', color: '#cbd9a6', mow: true },
  soil: { name: 'Ґрунт', color: '#c9ac86' }, mulch: { name: 'Мульча', color: '#a88361' }, gravel: { name: 'Гравій', color: '#d1c3a9' },
  paving: { name: 'Бруківка', color: '#b3aca3' }, sand: { name: 'Пісок', color: '#e2d09f' }, boards: { name: 'Дошки', color: '#c79c67' },
  wild: { name: 'Необроблена земля', color: '#d3c9a4', hatch: '#8c7f4d' },
};
/** Косарки: ширина захвату, м; рекомендована площа, м²; травозбірник, л. */
export const MOWERS = {
  lme180: { name: 'Tatra Garden LME 180', width: .4, area: 600, bag: 35, url: 'https://hotline.ua/ua/dacha_sad-gazonokosilki/tatragarden-lme-180/' },
  own: { name: 'Інша косарка' },
};
export const BUILDINGS = { house: { name: 'Будинок', color: '#b5695a' }, shed: { name: 'Сарай', color: '#94785c' }, garage: { name: 'Гараж', color: '#8b919b' },
  kitchen: { name: 'Літня кухня', color: '#c08a56' }, coop: { name: 'Курник', color: '#b89b4f' }, compost: { name: 'Компост', color: '#6f6043' }, terrace: { name: 'Альтанка', color: '#a9805a' }, other: { name: 'Інша споруда', color: '#8a8f86' } };
/** Сад: метри між рядами, у ряді та діаметр крони (крона вибрана умовно, щоб сусіди не змикалися). */
const f = (name, type, row, step, d, note = '', color = '', src = 'KSU') => ({ name, type, row, step, d, note, color, src });
export const FRUIT = [
  f('Яблуня', 'tree', 6, 4.5, 3.5, 'напівкарликова'), f('Груша', 'tree', 4.5, 4.5, 3.5, 'карликова'), f('Вишня', 'tree', 4.5, 4.5, 3.5, 'карликова'), f('Черешня', 'tree', 7.5, 7.5, 5),
  f('Слива', 'tree', 4.5, 4.5, 3.5, 'карликова'), f('Персик', 'tree', 6, 6, 4.5), f('Абрикос', 'tree', 7.5, 7.5, 5), f('Горіх', 'tree', 10, 10, 8, '', '', null),
  f('Виноград', 'bush', 2.4, 2.4, 1.5, '', '#6b4a8f'), f('Малина', 'bush', 1.8, 0.75, 0.7, 'червона', '#c8324f'), f('Ожина', 'bush', 2.1, 0.9, 0.8, 'пряморосла', '#3d2f5c'),
  f('Смородина', 'bush', 1.5, 1.5, 1.2, '', '#8f2438'), f('Аґрус', 'bush', 1.8, 1.5, 1.2, '', '#a9b84a'), f('Лохина', 'bush', 3, 1.2, 1.1, 'високоросла', '#4a5fa5'),
  ...[['Троянда', .9, .8, '#d6204a', 'MSU'], ['Півонія', .75, .7, '#e77fa8', 'NCR'], ['Гортензія', 1.5, 1.3, '#8fa6e8', null], ['Лаванда', .45, .4, '#8f7fd6', 'NCR'], ['Жоржина', .6, .55, '#c2255c', null], ['Лілійник', .7, .6, '#f08c3a', 'NCR'], ['Хоста', .8, .75, '#a9cf9c', 'NCR'], ['Хризантема', .6, .55, '#d9a21f', 'NCR']]
    .map(([n, s, d, color, src]) => ({ ...f(n, 'bush', s, s, d, '', color, src), flower: true })),
];
export const PLANTS = FRUIT.map(k => k.name);
export const fruitByName = n => FRUIT.find(k => n.startsWith(k.name));
export const TANKS = { cube: { name: 'Єврокуб, прямокутний' }, round: { name: 'Кругла бочка' } };
export const PIPES = [16, 20, 25, 32, 40, 50];

/* ---------- водопровід ---------- */
/** Труби: sizes у мм; для шланга внутрішній діаметр. fam: як з'єднують. emit: труба сама поливає (крок м, витрата л/год). */
export const PIPE_KINDS = {
  pe: { name: 'Труба ПЕ', sizes: [16, 20, 25, 32, 40, 50, 63], d: 25, color: '#3a84b5', stiff: true },
  drip: { name: 'Крапельна трубка', sizes: [16, 20], d: 16, color: '#8a5a33', emit: { step: 0.33, flow: 2 } },
  tape: { name: 'Крапельна стрічка', sizes: [16, 22], d: 16, color: '#3d3d3d', emit: { step: 0.2, flow: 1.5 } },
  hose: { name: 'Шланг', sizes: [13, 19, 25], d: 19, color: '#3f9b62' },
  ppr: { name: 'Поліпропілен (пайка)', sizes: [20, 25, 32, 40, 50, 63], d: 25, color: '#7d8a92', stiff: true },
};
export const THREADS = ['1/2', '3/4', '1', '1 1/4', '1 1/2', '2'];
/** Різьби, з якими зазвичай продають фітинги на цей діаметр; перша є типовою. */
export const FIT_THREADS = { 13: ['1/2', '3/4'], 16: ['1/2', '3/4'], 19: ['3/4', '1/2', '1'], 20: ['1/2', '3/4'], 22: ['3/4', '1/2'], 25: ['3/4', '1/2', '1'], 32: ['1', '3/4', '1 1/4'], 40: ['1 1/4', '1', '1 1/2'], 50: ['1 1/2', '1 1/4', '2'], 63: ['2', '1 1/2'] };
/** ВР: внутрішня різьба, ЗР: зовнішня. */
export const ENDS = { ff: 'ВР – ВР', mm: 'ЗР – ЗР', fm: 'ВР – ЗР', comp: 'Затискний на трубу ПЕ' };
/** Арматура, що стоїть на трубі. d: шлях значка у квадраті 24 × 24. */
export const PARTS = {
  valve: { name: 'Кран кульовий', d: 'M4 8v9l8-4.500zM20 8v9l-8-4.500zM12 12.500V6M8 6h8' },
  solenoid: { name: 'Електроклапан', d: 'M4 11v9l8-4.500zM20 11v9l-8-4.500zM12 15.500V10M8 4h8v6H8z' },
  filter: { name: 'Фільтр', d: 'M3 8h18M6 8l2 11h8l2-11M10 12v3M14 12v3M12 8V4' },
  regulator: { name: 'Редуктор тиску', d: 'M3 16h18M7 16a5 5 0 0 1 10 0M12 11V5M9 7l3-3 3 3' },
  check: { name: 'Зворотний клапан', d: 'M3 12h4M17 12h4M7 6l10 6-10 6zM17 6v12' },
  meter: { name: 'Лічильник', d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 12l3-4M8 15h8' },
  pump: { name: 'Насос', d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 8l7 4-7 4z' },
  fit: { name: 'Фітинг', d: 'M4 12h16M8 8v8M16 8v8' },
};
/** Що саме поставити у вузлі замість автоматичного вибору. */
export const VARIANTS = {
  coupler: 'Муфта', endf: 'Муфта з ВР', endm: 'Муфта з ЗР', elbowf: 'Кутик з ВР', elbowm: 'Кутик з ЗР', teef: 'Трійник з ВР', teem: 'Трійник з ЗР', saddle: 'Сідло (врізка) з ВР',
};
export const TANK_OUT = { s60: 'Кран єврокуба S60×6', bsp: 'Врізка з ВР' };
