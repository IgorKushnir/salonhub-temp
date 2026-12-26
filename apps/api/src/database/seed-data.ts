import type { LocalizedName } from '@salonhub/shared';

interface Node {
  slug: string;
  name: LocalizedName;
}
type Group = Node & { templates: (Node & { suggested_duration_min: number })[] };
type Category = Node & { groups: Group[] };

const node = (slug: string, en: string, ua: string): Node => ({
  slug,
  name: { en, ua },
});
const template = (slug: string, en: string, ua: string, suggested_duration_min: number) => ({
  ...node(slug, en, ua),
  suggested_duration_min,
});

/** Cities themselves come from `data/cities.json`; only Kyiv has districts for now. */
export const seedDistricts: Record<string, Node[]> = {
  kyiv: [
    node('darnytskyi', 'Darnytskyi', 'Дарницький'),
    node('desnianskyi', 'Desnianskyi', 'Деснянський'),
    node('dniprovskyi', 'Dniprovskyi', 'Дніпровський'),
    node('holosiivskyi', 'Holosiivskyi', 'Голосіївський'),
    node('obolonskyi', 'Obolonskyi', 'Оболонський'),
    node('pecherskyi', 'Pecherskyi', 'Печерський'),
    node('podilskyi', 'Podilskyi', 'Подільський'),
    node('shevchenkivskyi', 'Shevchenkivskyi', 'Шевченківський'),
    node('solomianskyi', 'Solomianskyi', "Солом'янський"),
    node('sviatoshynskyi', 'Sviatoshynskyi', 'Святошинський'),
  ],
};

/** The order of this list is the order in the catalog. */
export const seedCatalog: Category[] = [
  {
    ...node('nails', 'Nail services', 'Нігтьовий сервіс'),
    groups: [
      {
        ...node('manicure', 'Manicure', 'Манікюр'),
        templates: [
          template('classic-manicure', 'Classic manicure', 'Класичний манікюр', 60),
          template('gel-manicure', 'Gel polish manicure', 'Манікюр з гель-лаком', 90),
        ],
      },
      {
        ...node('pedicure', 'Pedicure', 'Педикюр'),
        templates: [template('classic-pedicure', 'Classic pedicure', 'Класичний педикюр', 75)],
      },
    ],
  },
  { ...node('makeup', 'Makeup', 'Макіяж'), groups: [] },
  { ...node('cosmetology', 'Cosmetology', 'Косметологія'), groups: [] },
  {
    ...node('brows-and-lashes', 'Brows and lashes', 'Брови та вії'),
    groups: [
      {
        ...node('brows', 'Brows', 'Брови'),
        templates: [
          template('brow-shaping', 'Brow shaping', 'Корекція брів', 30),
          template('brow-tinting', 'Brow tinting', 'Фарбування брів', 30),
        ],
      },
      {
        ...node('lashes', 'Lashes', 'Вії'),
        templates: [
          template('lash-extensions', 'Lash extensions', 'Нарощування вій', 120),
          template('lash-lift', 'Lash lift', 'Ламінування вій', 60),
        ],
      },
    ],
  },
  { ...node('barbering', 'Barbering', 'Барберінг'), groups: [] },
  { ...node('hair-removal', 'Hair removal', 'Видалення волосся'), groups: [] },
  { ...node('tattoo-and-piercing', 'Tattoo and piercing', 'Тату та пірсинг'), groups: [] },
  { ...node('massage', 'Massage', 'Масаж'), groups: [] },
  {
    ...node('hair', 'Hairdressing', 'Перукарські послуги'),
    groups: [
      {
        ...node('haircuts', 'Haircuts', 'Стрижки'),
        templates: [
          template('womens-haircut', "Women's haircut", 'Жіноча стрижка', 60),
          template('mens-haircut', "Men's haircut", 'Чоловіча стрижка', 45),
          template('kids-haircut', "Kids' haircut", 'Дитяча стрижка', 30),
        ],
      },
      {
        ...node('coloring', 'Coloring', 'Фарбування'),
        templates: [
          template('root-coloring', 'Root coloring', 'Фарбування коренів', 90),
          template('full-coloring', 'Full coloring', 'Фарбування по всій довжині', 150),
        ],
      },
    ],
  },
  { ...node('body-care', 'Body care', 'Догляд за тілом'), groups: [] },
  {
    ...node('permanent-makeup', 'Permanent makeup', 'Перманентний макіяж (татуаж)'),
    groups: [],
  },
];
