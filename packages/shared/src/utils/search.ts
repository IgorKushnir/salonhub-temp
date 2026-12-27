const APOSTROPHES = /['’‘ʼ`´]/g;

/**
 * Words of letters and digits without the differences people do not type: letter case and
 * apostrophes. The SQL function `search_words` follows the same rules, and a test compares them.
 */
export const searchWords = (text: string): string[] =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(APOSTROPHES, '')
    .split(/[^\p{L}\p{Nd}]+/u)
    .filter(Boolean);
