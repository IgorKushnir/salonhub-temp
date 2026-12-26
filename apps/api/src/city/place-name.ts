/** Name without the differences people do not type: letter case, apostrophes and hyphens. */
export const normalizePlaceName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/['’ʼ`´]/g, '')
    .replace(/[\s-]+/g, ' ')
    .trim();

/** The same in SQL. */
export const normalizedPlaceNameSql = (expression: string): string =>
  `lower(translate(${expression}, '-''’ʼ\`´', ' '))`;
