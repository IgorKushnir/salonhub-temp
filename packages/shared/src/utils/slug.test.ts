import { describe, expect, it } from 'vitest';
import { SlugSchema } from '../schemas/common';
import { slugify, transliterate } from './slug';

describe('transliterate', () => {
  it.each([
    ['Згорани', 'Zghorany'],
    ['Розгон', 'Rozghon'],
    ['Єнакієве', 'Yenakiieve'],
    ['Їжакевич Українка', 'Yizhakevych Ukrainka'],
    ['Йосипівка Стрий', 'Yosypivka Stryi'],
    ['Юрій Крюківка', 'Yurii Kriukivka'],
    ['Яготин Костянтин', 'Yahotyn Kostiantyn'],
    ["Кам'янець-Подільський", 'Kamianets-Podilskyi'],
    ['Кам’янське', 'Kamianske'],
    ['Щастя', 'Shchastia'],
    ['Ґалаґан', 'Galagan'],
  ])('writes %s as %s', (ukrainian, latin) => {
    expect(transliterate(ukrainian)).toBe(latin);
  });
});

describe('slugify', () => {
  it.each([
    ['Салон Краси Анна', 'salon-krasy-anna'],
    ['Згорани', 'zghorany'],
    ["Anna's Café & Spa №1", 'annas-cafe-spa-1'],
    ['  -- Nails --  ', 'nails'],
    ['!!!', ''],
    ['', ''],
  ])('turns %j into %j', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it('cuts long names without a trailing hyphen', () => {
    const slug = slugify('а'.repeat(79) + ' ' + 'б'.repeat(120));
    expect(slug).toBe('a'.repeat(79));
    expect(slugify('я'.repeat(200))).toHaveLength(80);
    expect(SlugSchema.safeParse(slug).success).toBe(true);
  });
});
