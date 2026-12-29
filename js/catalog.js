// Стартові відстані, метри: [між рядами, між лунками]. Округлені з дюймів.
// Це відправна точка, а не рекомендація для конкретного сорту чи теплиці.
export const SOURCES = {
  MU: { name: 'University of Missouri Extension, G6201', url: 'https://extension.missouri.edu/publications/g6201/2' },
  USUg: { name: 'Utah State University Extension, Garlic', url: 'https://extension.usu.edu/yardandgarden/research/garlic-in-the-garden' },
  USUs: { name: 'Utah State University Extension, Strawberries', url: 'https://extension.usu.edu/yardandgarden/research/strawberries-in-the-garden' },
  RU: { name: 'Rutgers Cooperative Extension, FS129', url: 'https://extension.rutgers.edu/fs129' },
};
const c = (id, name, color, row, hole, src = 'MU', note = '') =>
  ({ id, name, color, rowSpacing: row, holeSpacing: hole, margin: hole >= 0.3 ? 0.25 : 0.1, src, note });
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
};
/** Кнопки, що додають покриття з готовим матеріалом. */
export const PRESETS = { wild: { name: 'Необроблена', type: 'cover', after: 'cover' } };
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
export const BUILDINGS = { house: { name: 'Будинок', color: '#b5695a' }, shed: { name: 'Сарай', color: '#94785c' }, garage: { name: 'Гараж', color: '#8b919b' },
  kitchen: { name: 'Літня кухня', color: '#c08a56' }, coop: { name: 'Курник', color: '#b89b4f' }, compost: { name: 'Компост', color: '#6f6043' }, terrace: { name: 'Альтанка', color: '#a9805a' }, other: { name: 'Інша споруда', color: '#8a8f86' } };
export const PLANTS = ['Яблуня', 'Груша', 'Вишня', 'Черешня', 'Слива', 'Персик', 'Абрикос', 'Горіх', 'Виноград', 'Малина', 'Смородина', 'Аґрус', 'Лохина', 'Ожина'];
export const TANKS = { cube: { name: 'Єврокуб, прямокутний' }, round: { name: 'Кругла бочка' } };
export const PIPES = [16, 20, 25, 32, 40, 50];
