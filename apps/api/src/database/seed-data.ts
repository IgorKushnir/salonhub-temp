import type { LocalizedName } from '@salonhub/shared';

interface Node {
  slug: string;
  name: LocalizedName;
}
type City = Node & { districts?: Node[] };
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

export const seedCities: City[] = [
  {
    ...node('kyiv', 'Kyiv', 'Київ'),
    districts: [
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
  },
  node('lviv', 'Lviv', 'Львів'),
  node('odesa', 'Odesa', 'Одеса'),
  node('kharkiv', 'Kharkiv', 'Харків'),
  node('dnipro', 'Dnipro', 'Дніпро'),
];

export const seedCatalog: Category[] = [
  {
    ...node('hair', 'Hair', 'Волосся'),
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
  {
    ...node('nails', 'Nails', 'Нігті'),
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
];
