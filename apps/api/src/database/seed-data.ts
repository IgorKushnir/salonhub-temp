import type { LocalizedName } from '@salonhub/shared';

interface Node {
  slug: string;
  name: LocalizedName;
}
type Category = Node & { groups: Node[] };

const node = (slug: string, en: string, ua: string): Node => ({
  slug,
  name: { en, ua },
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

/**
 * The order of this list is the order in the catalog. `other` is not here: the seed adds it to
 * every category.
 */
export const seedCatalog: Category[] = [
  {
    ...node('nails', 'Nail services', 'Нігтьовий сервіс'),
    groups: [
      node('manicure', 'Manicure', 'Манікюр'),
      node('pedicure', 'Pedicure', 'Педикюр'),
      node('nail-extensions', 'Nail extensions', 'Нарощування нігтів'),
      node('nail-coating-and-design', 'Nail coating and design', 'Покриття та дизайн нігтів'),
      node('podology', 'Podology', 'Подологія'),
    ],
  },
  {
    ...node('makeup', 'Makeup', 'Макіяж'),
    groups: [
      node('day-makeup', 'Day makeup', 'Денний макіяж'),
      node('evening-makeup', 'Evening makeup', 'Вечірній макіяж'),
      node('wedding-makeup', 'Wedding makeup', 'Весільний макіяж'),
      node('express-makeup', 'Express makeup', 'Експрес-макіяж'),
      node('body-art', 'Body art', 'Бодіарт'),
    ],
  },
  {
    ...node('cosmetology', 'Cosmetology', 'Косметологія'),
    groups: [
      node('facial-care', 'Facial care', 'Догляд за шкірою обличчя'),
      node('facial-cleansing', 'Facial cleansing', 'Чистка обличчя'),
      node('facial-peeling', 'Facial peeling', 'Пілінг обличчя'),
      node('injections-and-fillers', 'Injections and fillers', "Ін'єкції та філери"),
    ],
  },
  {
    ...node('brows-and-lashes', 'Brows and lashes', 'Брови та вії'),
    groups: [node('brows', 'Brows', 'Брови'), node('lashes', 'Lashes', 'Вії')],
  },
  {
    ...node('barbering', 'Barbering', 'Барберінг'),
    groups: [
      node('mens-haircuts', "Men's haircuts", 'Чоловічі стрижки'),
      node('beard-and-moustache', 'Beard and moustache', 'Борода і вуса'),
    ],
  },
  {
    ...node('hair-removal', 'Hair removal', 'Видалення волосся'),
    groups: [
      node('waxing', 'Waxing', 'Воскова епіляція'),
      node('sugaring', 'Sugaring', 'Шугаринг'),
      node('laser-hair-removal', 'Laser hair removal', 'Лазерна епіляція'),
      node('electrolysis', 'Electrolysis', 'Електроепіляція'),
    ],
  },
  {
    ...node('tattoo-and-piercing', 'Tattoo and piercing', 'Тату та пірсинг'),
    groups: [
      node('tattooing', 'Tattooing', 'Татуювання'),
      node('piercing', 'Piercing', 'Пірсинг'),
      node('tattoo-removal', 'Tattoo removal', 'Видалення тату'),
    ],
  },
  {
    ...node('massage', 'Massage', 'Масаж'),
    groups: [
      node('classic-massage', 'Classic massage', 'Класичний масаж'),
      node('relaxing-massage', 'Relaxing massage', 'Релакс-масаж'),
      node('sports-massage', 'Sports massage', 'Спортивний масаж'),
      node('lymphatic-drainage-massage', 'Lymphatic drainage massage', 'Лімфодренажний масаж'),
      node('anti-cellulite-massage', 'Anti-cellulite massage', 'Антицелюлітний масаж'),
      node('facial-massage', 'Facial massage', 'Масаж обличчя'),
      node('thai-massage', 'Thai massage', 'Тайський масаж'),
      node('childrens-massage', "Children's massage", 'Дитячий масаж'),
      node('specialized-massage', 'Specialized massage', 'Спеціальний масаж'),
    ],
  },
  {
    ...node('hair', 'Hairdressing', 'Перукарські послуги'),
    groups: [
      node('haircuts', 'Haircuts', 'Стрижки'),
      node('coloring', 'Coloring', 'Фарбування'),
      node('styling', 'Styling', 'Укладка'),
      node('hair-straightening', 'Hair straightening', 'Вирівнювання волосся'),
      node('hair-perming', 'Hair perming', 'Завивка волосся'),
      node('hair-extensions', 'Hair extensions', 'Нарощування волосся'),
      node('braids', 'Braids', 'Коси'),
      node('hair-restoration', 'Hair restoration', 'Реконструкція волосся'),
      node('hair-ozone-therapy', 'Hair ozone therapy', 'Озонотерапія волосся'),
    ],
  },
  {
    ...node('body-care', 'Body care', 'Догляд за тілом'),
    groups: [
      node('body-skin-care', 'Body skin care', 'Догляд за шкірою тіла'),
      node('body-wraps', 'Body wraps', 'Обгортання'),
      node('body-contouring', 'Body contouring', 'Корекція фігури'),
      node('device-massage', 'Device massage', 'Апаратний масаж'),
      node('thermal-treatments', 'Thermal treatments', 'Термальні процедури'),
    ],
  },
  {
    ...node('permanent-makeup', 'Permanent makeup', 'Перманентний макіяж (татуаж)'),
    groups: [
      node('permanent-brows', 'Permanent brow makeup', 'Перманентний макіяж брів'),
      node('permanent-lips', 'Permanent lip makeup', 'Перманентний макіяж губ'),
      node('permanent-eyes', 'Permanent eye makeup', 'Перманентний макіяж очей'),
      node(
        'permanent-makeup-correction',
        'Permanent makeup correction',
        'Корекція перманентного макіяжу',
      ),
      node(
        'permanent-makeup-removal',
        'Permanent makeup removal',
        'Видалення перманентного макіяжу',
      ),
      node('scalp-micropigmentation', 'Scalp micropigmentation', 'Тріхопігментація'),
    ],
  },
];

/** For procedures that fit no other group. Groups added later come before it. */
export const otherGroup = { ...node('other', 'Other', 'Інше'), sort: 1000 };
