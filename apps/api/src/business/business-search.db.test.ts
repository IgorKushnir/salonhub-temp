import { searchWords } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Business, Procedure, ProcedureGroup } from '../database/entities';
import { connect } from '../test/database';
import { markets } from '../test/market';

let db: DataSource;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

const { make, market, group } = markets(() => ({ db }));

describe('search_words', () => {
  it('gives the same words as searchWords()', async () => {
    const texts = [
      'Салон АННА Beauty',
      'ҐРУНТ ЇЖАК ЄВА Івано-Франківськ',
      "Кам'янець Кам’янець Кам‘янець Камʼянець Кам`янець Кам´янець",
      'Манікюр+педикюр 2в1, 3D/4D (100%)',
      '💅Nails💇‍♀️hair❤️',
      '%_\\\'"&|!:*()<->',
      'Café Ünïcode ß ŁÓDŹ ı İ ΣΑΣ',
      'и\u0306од е\u0301',
      '\t tabs \n lines\u00a0nbsp\u2014dash_under',
      '日本語 ٣٤ ½ ² Ⅷ',
      '',
    ];
    for (const text of texts) {
      const [{ words }] = (await db.query('SELECT search_words($1) AS words', [text])) as [
        { words: string },
      ];
      expect([text, words.split(' ').filter(Boolean)]).toEqual([text, searchWords(text)]);
    }
  });
});

describe('business_search', () => {
  const read = async (business_id: string) => {
    const [row] = (await db.query(
      `SELECT "words"::text AS "words", business_words($1)::text AS "expected"
       FROM business_search WHERE business_id = $1`,
      [business_id],
    )) as { words: string; expected: string }[];
    return row!;
  };
  /** The saved words are those computed from scratch, with and without the given ones. */
  const expectWords = async (business_id: string, present: string[], absent: string[] = []) => {
    const { words, expected } = await read(business_id);
    expect(words).toBe(expected);
    for (const word of present) expect(words).toContain(`'${word}'`);
    for (const word of absent) expect(words).not.toContain(`'${word}'`);
  };

  it('follows every change that plain SQL makes', async () => {
    const { open } = await market();
    const [first, second] = [await open({ name: 'Alpha' }), await open({ name: 'Omega' })];
    const [nails, hair] = [await group('Nails', 'Нігті'), await group('Hair', 'Волосся')];
    const set = (table: string, id: string, change: string, ...values: unknown[]) =>
      db.query(`UPDATE ${table} SET ${change} WHERE id = $1`, [id, ...values]);

    await expectWords(first.id, ['alpha', 'name', 'назва']);
    await set('businesses', first.id, `name = 'Beta'`);
    await expectWords(first.id, ['beta'], ['alpha']);

    const category = await make.category();
    await set('categories', category.id, `name = '{"en": "Makeup", "ua": "Макіяж"}'`);
    await set('businesses', first.id, 'category_id = $2', category.id);
    await expectWords(first.id, ['makeup', 'макіяж']);
    await set('categories', category.id, `name = '{"en": "Visage", "ua": "Візаж"}'`);
    await expectWords(first.id, ['visage', 'візаж'], ['makeup', 'макіяж']);

    const { id } = await make.procedure(first.id, { name: 'Gel', group_id: nails.id });
    await expectWords(first.id, ['gel', 'nails', 'нігті']);
    await set('procedures', id, `name = 'Acryl'`);
    await expectWords(first.id, ['acryl'], ['gel']);
    await set('procedures', id, 'group_id = $2', hair.id);
    await expectWords(first.id, ['hair', 'волосся'], ['nails']);
    await set('procedure_groups', hair.id, `name = '{"en": "Curls", "ua": "Локони"}'`);
    await expectWords(first.id, ['curls', 'локони'], ['hair']);
    await set('procedure_groups', hair.id, 'category_id = $2', category.id);
    await expectWords(first.id, ['curls']);
    await set('procedures', id, `status = 'INACTIVE'`);
    await expectWords(first.id, ['beta'], ['acryl', 'curls']);
    await set('procedures', id, `status = 'ACTIVE'`);
    await set('procedures', id, 'business_id = $2', second.id);
    await expectWords(first.id, ['beta'], ['acryl']);
    await expectWords(second.id, ['omega', 'acryl', 'curls']);
    await db.query('DELETE FROM procedures WHERE id = $1', [id]);
    await expectWords(second.id, ['omega'], ['acryl']);
  });

  it('keeps the names of two procedures added at the same time', async () => {
    const { open } = await market();
    const { id } = await open();
    const nails = await group('Nails', 'Нігті');
    const [first, second] = [db.createQueryRunner(), db.createQueryRunner()];
    try {
      await first.startTransaction();
      await second.startTransaction();
      const add = (runner: typeof first, name: string) =>
        runner.manager.insert(Procedure, {
          business_id: id,
          group_id: nails.id,
          name,
          duration_min: 30,
          price: 100,
          price_type: 'FIXED',
          status: 'ACTIVE',
        });
      await add(first, 'Uniquefirst');
      // Waits for the row of the first transaction.
      const waiting = add(second, 'Uniquesecond');
      await first.commitTransaction();
      await waiting;
      await second.commitTransaction();
    } finally {
      await first.release();
      await second.release();
    }
    await expectWords(id, ['uniquefirst', 'uniquesecond']);
  });

  it('does not deadlock when groups with the same businesses are renamed together', async () => {
    const { open } = await market();
    const groups = [await group('A', 'А'), await group('B', 'Б')];
    for (let i = 0; i < 8; i++) {
      const { id } = await open();
      for (const { id: group_id } of i % 2 ? groups : [...groups].reverse()) {
        await make.procedure(id, { group_id });
      }
    }
    for (let round = 0; round < 5; round++) {
      const name = { en: `Round ${round}`, ua: `Коло ${round}` };
      await Promise.all(groups.map(({ id }) => db.manager.update(ProcedureGroup, id, { name })));
    }
  });
});

it('has a row for a business in every status', async () => {
  const { id } = await make.business({ name: 'Draftonly' });
  const rows = (await db.query('SELECT 1 FROM business_search WHERE business_id = $1', [
    id,
  ])) as object[];
  expect(rows).toHaveLength(1);
  await db.manager.delete(Business, id);
});
