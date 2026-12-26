/** Official Ukrainian transliteration (Cabinet of Ministers resolution No. 55, 2010). */
const LETTERS: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
};
/** These letters are written differently at the beginning of a word. */
const INITIAL: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };

const APOSTROPHES = /['’ʼ`´]/g;
const MAX_SLUG_LENGTH = 80;

/** `Кам'янець-Подільський` → `Kamianets-Podilskyi`. Other characters stay as they are. */
export function transliterate(text: string): string {
  return text
    .normalize('NFC')
    .replace(/(\p{L})['’ʼ`´](?=\p{L})/gu, '$1')
    .replace(/зг/g, 'zgh')
    .replace(/З[гГ]/g, 'Zgh')
    .replace(/\p{L}/gu, (letter, index: number, whole: string) => {
      const lower = letter.toLowerCase();
      const initial = index === 0 || !/\p{L}/u.test(whole.charAt(index - 1));
      const latin = (initial ? INITIAL[lower] : undefined) ?? LETTERS[lower];
      if (latin === undefined) return letter;
      return letter === lower ? latin : latin.charAt(0).toUpperCase() + latin.slice(1);
    });
}

/** Web address made from a name; empty when the name has no usable characters. */
export function slugify(name: string): string {
  return transliterate(name)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(APOSTROPHES, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, '');
}
