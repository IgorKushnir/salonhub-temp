import { describe, expect, it } from 'vitest';
import { searchWords } from './search';

describe('searchWords', () => {
  it.each([
    ['Салон АННА', ['салон', 'анна']],
    ["Кам'янець-Подільський", ['камянець', 'подільський']],
    ['Кам’янець камʼянець кам`янець', ['камянець', 'камянець', 'камянець']],
    ['  100% nails_&_brows  ', ['100', 'nails', 'brows']],
    ["%_'\\", []],
    ['💅 Манікюр💅3D', ['манікюр', '3d']],
    // "й" written as two characters.
    ['и\u0306од', ['йод']],
    ['', []],
  ])('%s', (text, words) => {
    expect(searchWords(text)).toEqual(words);
  });
});
