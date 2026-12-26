/** `LIKE` patterns for a typed text. `digits` is only set when the text can be a part of a phone. */
export function clientSearch(search: string): { text: string; digits?: string } {
  const escaped = search.replace(/\s+/g, ' ').replace(/[\\%_]/g, '\\$&');
  const digits = search.replace(/\D/g, '');
  const isPhone = digits.length >= 3 && /^[\d\s()+.-]+$/.test(search);
  return { text: `%${escaped}%`, ...(isPhone && { digits: `%${digits}%` }) };
}
