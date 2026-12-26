import {
  APPOINTMENT_SOURCES,
  APPOINTMENT_STATUSES,
  AppointmentSchema,
  AUTH_PROVIDERS,
  AuthIdentitySchema,
  BUSINESS_STATUSES,
  BUSINESS_TYPES,
  CATALOG_SUGGESTION_KINDS,
  CATALOG_SUGGESTION_STATUSES,
  CategorySchema,
  CitySchema,
  CreateCategorySchema,
  CreateCitySchema,
  DistrictSchema,
  EMPLOYEE_ROLES,
  EmployeeProcedureSchema,
  FavoriteSchema,
  INVITE_STATUSES,
  locales,
  LocationSchema,
  MEDIA_KINDS,
  MEDIA_OWNER_TYPES,
  MediaSchema,
  MODERATION_ACTIONS,
  ModerationEventSchema,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_STATUSES,
  NOTIFICATION_TEMPLATES,
  NotificationSchema,
  OTP_PURPOSES,
  PRICE_TYPES,
  PROCEDURE_STATUSES,
  ProcedureGroupSchema,
  ReminderSettingsSchema,
  REVIEW_STATUSES,
  ReviewSchema,
  ShiftSchema,
  ShiftTemplateSchema,
  SUPPORTED_CURRENCIES,
  TIME_OFF_TYPES,
  TimeOffSchema,
  WorkingHourSchema,
} from '@salonhub/shared';
import {
  BusinessRecordSchema,
  CatalogSuggestionRecordSchema,
  ClientRecordSchema,
  EmployeeInviteRecordSchema,
  EmployeeRecordSchema,
  OtpCodeRecordSchema,
  ProcedureRecordSchema,
  SessionRecordSchema,
  UserRecordSchema,
} from '@salonhub/shared/server';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connect, recreateDatabase, testDatabaseUrl } from '../test/database';
import * as entities from './entities';
import * as migrations from './migrations';
import { seed } from './seed.service';

// Uses its own database, because it reverts migrations.
const url = testDatabaseUrl('_test_migrations');
let db: DataSource;

const schemaDump = () =>
  db.query(`
    SELECT table_name, column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name <> 'migrations'
    ORDER BY table_name, column_name
  `) as Promise<unknown[]>;

beforeAll(async () => {
  await recreateDatabase(url);
  db = await connect(url);
});
afterAll(() => db?.destroy());

describe('migrations', () => {
  it('lists every migration file', () => {
    const files = readdirSync(join(__dirname, 'migrations')).filter((file) => /^\d+/.test(file));
    expect(Object.keys(migrations)).toHaveLength(files.length);
  });

  it('creates, reverts and re-creates the schema', async () => {
    await db.runMigrations();
    const created = await schemaDump();
    expect(await db.runMigrations()).toEqual([]);

    // Each `down` restores the state before its `up`.
    for (let i = Object.keys(migrations).length; i > 0; i--) await db.undoLastMigration();
    const tables = await db.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'
       AND tablename NOT IN ('migrations', 'spatial_ref_sys')`,
    );
    expect(tables).toEqual([]);

    await db.runMigrations();
    expect(await schemaDump()).toEqual(created);
  });

  it('splits user names and joins them back', async () => {
    const names = Object.keys(migrations);
    const steps = names.length - names.indexOf('UserProfile1798207200000');
    const undo = async () => {
      for (let i = 0; i < steps; i++) await db.undoLastMigration();
    };
    const read = (columns: string) => db.query(`SELECT ${columns} FROM users ORDER BY email`);

    await undo();
    await db.query(`INSERT INTO users (email, name) VALUES
      ('a@example.com', 'Anna Maria Koval'), ('b@example.com', 'Anna')`);
    await db.runMigrations();
    expect(await read('first_name, last_name')).toEqual([
      { first_name: 'Anna', last_name: 'Maria Koval' },
      { first_name: 'Anna', last_name: null },
    ]);

    await db.query(`INSERT INTO users (first_name, deleted_at) VALUES ('Deleted user', now())`);
    await undo();
    expect(await read('name')).toEqual([
      { name: 'Anna Maria Koval' },
      { name: 'Anna' },
      { name: 'Deleted user' },
    ]);
    await db.query('DELETE FROM users');
    await db.runMigrations();
  });

  it('renames and reorders the first categories, and frees the slugs of deleted businesses', async () => {
    const names = Object.keys(migrations);
    const undo = async () => {
      const last = names.length - names.indexOf('BusinessManagement1798293600000');
      for (let i = 0; i < last; i++) await db.undoLastMigration();
    };
    const read = () =>
      db.query(`SELECT id, slug, name, sort FROM categories ORDER BY sort, slug`) as Promise<
        { id: string; slug: string; name: { en: string }; sort: number }[]
      >;
    await undo();
    await db.query(`
      INSERT INTO categories (slug, name, sort) VALUES
        ('hair', '{"en": "Hair care", "ua": "Догляд за волоссям"}', 0),
        ('nails', '{"en": "Nails", "ua": "Нігті"}', 1),
        ('brows-and-lashes', '{"en": "Brows and lashes", "ua": "Брови та вії"}', 2);
      INSERT INTO cities (slug, name) VALUES
        ('kyiv', '{"en": "Kiev", "ua": "Київ"}'), ('lviv', '{"en": "Lviv", "ua": "Львів"}'),
        ('odesa', '{"en": "Odesa", "ua": "Одеса"}'), ('kharkiv', '{"en": "Kharkiv", "ua": "Харків"}'),
        ('dnipro', '{"en": "Dnipro", "ua": "Дніпро"}');
      INSERT INTO districts (city_id, slug, name)
        SELECT id, 'podilskyi', '{"en": "Podil", "ua": "Поділ"}' FROM cities WHERE slug = 'kyiv'`);
    const before = await read();
    const cities = () => db.manager.find(entities.City, { order: { slug: 'ASC' } });
    const first = (await db.query('SELECT id, slug, name FROM cities ORDER BY slug')) as object[];
    const district = await db.manager.findOneByOrFail(entities.District, { slug: 'podilskyi' });

    await db.runMigrations();
    await seed(db);
    const after = await read();
    expect(after.map(({ slug, name }) => [slug, name.en])).toEqual([
      ['nails', 'Nail services'],
      ['makeup', 'Makeup'],
      ['cosmetology', 'Cosmetology'],
      ['brows-and-lashes', 'Brows and lashes'],
      ['barbering', 'Barbering'],
      ['hair-removal', 'Hair removal'],
      ['tattoo-and-piercing', 'Tattoo and piercing'],
      ['massage', 'Massage'],
      // Renamed by an admin, so the name stays.
      ['hair', 'Hair care'],
      ['body-care', 'Body care'],
      ['permanent-makeup', 'Permanent makeup'],
    ]);
    for (const { id, slug } of before) {
      expect(after.find((category) => category.slug === slug)?.id).toBe(id);
    }
    const known = (await cities()).filter((city) =>
      first.some((old) => (old as { id: string }).id === city.id),
    );
    expect(known).toMatchObject(first);
    for (const city of known) {
      expect(city.katottg_code).toMatch(/^UA/);
      expect(city.region).not.toBeNull();
      expect(city.center).not.toBeNull();
    }
    expect(await db.manager.findOneByOrFail(entities.District, { id: district.id })).toEqual(
      district,
    );

    // A deleted and a live business share a slug, which the old constraint does not allow.
    const [user] = (await db.query(
      `INSERT INTO users (email, first_name) VALUES ('owner@example.com', 'Anna') RETURNING id`,
    )) as { id: string }[];
    const add = (deleted: boolean) =>
      db.query(
        `INSERT INTO businesses (owner_id, type, name, slug, category_id, status, deleted_at)
         VALUES ($1, 'SALON', 'Anna', 'anna', $2, $3, $4)`,
        [user!.id, before[0]!.id, deleted ? 'HIDDEN' : 'DRAFT', deleted ? new Date() : null],
      );
    await add(true);
    await add(true);
    await add(false);
    await undo();
    const slugs = (await db.query(`SELECT slug, status FROM businesses ORDER BY status`)) as {
      slug: string;
    }[];
    expect(slugs[0]).toEqual({ slug: 'anna', status: 'DRAFT' });
    expect(slugs[1]!.slug).toMatch(/^anna-[0-9a-f-]{36}$/);
    expect(new Set(slugs.map(({ slug }) => slug)).size).toBe(3);
    const old = (await read()).filter(({ slug }) => ['hair', 'nails'].includes(slug));
    expect(old).toMatchObject([
      { slug: 'hair', name: { en: 'Hair care' }, sort: 0 },
      { slug: 'nails', name: { en: 'Nails' }, sort: 1 },
    ]);

    await db.query('TRUNCATE businesses, users, cities, categories CASCADE');
    await db.runMigrations();
  });

  it('names procedures, activates pending ones and keeps the newest invite', async () => {
    const names = Object.keys(migrations);
    const undo = async () => {
      const last = names.length - names.indexOf('ProcedureAndStaffManagement1798297200000');
      for (let i = 0; i < last; i++) await db.undoLastMigration();
    };
    const id = async (sql: string, values: unknown[] = []) =>
      ((await db.query(`${sql} RETURNING id`, values)) as { id: string }[])[0]!.id;
    await undo();
    const category = await id(
      `INSERT INTO categories (slug, name) VALUES ('nails', '{"en": "Nails", "ua": "Нігті"}')`,
    );
    const group = await id(
      `INSERT INTO procedure_groups (category_id, slug, name)
       VALUES ($1, 'manicure', '{"en": "Manicure", "ua": "Манікюр"}')`,
      [category],
    );
    const template = await id(
      `INSERT INTO procedure_templates (group_id, slug, name)
       VALUES ($1, 'classic', '{"en": "Classic", "ua": "Класичний"}')`,
      [group],
    );
    const business = async (locale: string) => {
      const owner = await id(
        `INSERT INTO users (email, first_name, locale) VALUES ($1, 'Anna', $2)`,
        [`${locale}@example.com`, locale],
      );
      return id(
        `INSERT INTO businesses (owner_id, type, name, slug, category_id)
         VALUES ($1, 'SALON', 'Anna', $2, $3)`,
        [owner, `anna-${locale}`, category],
      );
    };
    const [english, ukrainian] = [await business('en'), await business('ua')];
    const procedure = (
      business_id: string,
      from: string | null,
      custom: string | null,
      status = 'ACTIVE',
    ) =>
      id(
        `INSERT INTO procedures (business_id, group_id, template_id, custom_name, status, duration_min, price_type)
         VALUES ($1, $2, $3, $4, $5, 60, 'FREE')`,
        [business_id, group, from, custom, status],
      );
    const ids = [
      await procedure(english, template, null),
      await procedure(ukrainian, template, null, 'INACTIVE'),
      await procedure(ukrainian, template, 'Own name'),
      await procedure(ukrainian, null, 'Waiting', 'PENDING'),
    ];
    const employee = await id(
      `INSERT INTO employees (business_id, first_name, last_name, role)
       VALUES ($1, 'Olha', 'Koval', 'EMPLOYEE')`,
      [english],
    );
    const invite = (hash: string, created_at: string) =>
      id(
        `INSERT INTO employee_invites (employee_id, email, token_hash, expires_at, created_at)
         VALUES ($1, 'olha@example.com', $2, now(), $3)`,
        [employee, hash, created_at],
      );
    const newest = await invite('b', '2026-02-01');
    const oldest = await invite('a', '2026-01-01');
    const read = async (columns: string) => {
      const rows = (await db.query(`SELECT id, ${columns} FROM procedures`)) as { id: string }[];
      return ids.map((key) => {
        const row = rows.find(({ id: found }) => found === key)!;
        return Object.values(row).filter((value) => value !== key);
      });
    };

    await db.runMigrations();
    const after = [
      ['Classic', 'ACTIVE'],
      ['Класичний', 'INACTIVE'],
      ['Own name', 'ACTIVE'],
      ['Waiting', 'ACTIVE'],
    ];
    expect(await read('name, status')).toEqual(after);
    const invites = await db.manager.find(entities.EmployeeInvite);
    expect(Object.fromEntries(invites.map((row) => [row.id, row.status]))).toEqual({
      [newest]: 'PENDING',
      [oldest]: 'REVOKED',
    });

    await db.query(`UPDATE procedures SET status = 'INACTIVE', deleted_at = now() WHERE id = $1`, [
      ids[3],
    ]);
    await undo();
    after[3] = ['Waiting', 'INACTIVE'];
    expect(await read('custom_name, status')).toEqual(after);
    await db.runMigrations();
    expect(await read('name, status')).toEqual(after);
    await db.query('TRUNCATE businesses, users, categories CASCADE');
  });

  it('splits client names and marks the ones that were anonymized', async () => {
    const names = Object.keys(migrations);
    const undo = async () => {
      const last = names.length - names.indexOf('ClientManagement1798300800000');
      for (let i = 0; i < last; i++) await db.undoLastMigration();
    };
    const id = async (sql: string, values: unknown[] = []) =>
      ((await db.query(`${sql} RETURNING id`, values)) as { id: string }[])[0]!.id;
    const read = (columns: string) =>
      db.query(`SELECT ${columns} FROM clients ORDER BY created_at`) as Promise<object[]>;
    await undo();
    const category = await id(
      `INSERT INTO categories (slug, name) VALUES ('nails', '{"en": "Nails", "ua": "Нігті"}')`,
    );
    const owner = await id(
      `INSERT INTO users (email, first_name) VALUES ('owner@example.com', 'Anna')`,
    );
    const business = await id(
      `INSERT INTO businesses (owner_id, type, name, slug, category_id)
       VALUES ($1, 'SALON', 'Anna', 'anna', $2)`,
      [owner, category],
    );
    const add = (name: string, day: number, phone: string | null = null) =>
      db.query(
        `INSERT INTO clients (business_id, name, phone, created_at) VALUES ($1, $2, $3, $4)`,
        [business, name, phone, `2026-01-0${day}`],
      );
    const long = 'Я'.repeat(120);
    await add('Ira', 1);
    await add('Anna Maria Koval', 2);
    await add(long, 3);
    await add('Deleted client', 4);
    // A person who was given this name still has contacts.
    await add('Deleted client', 5, '+380501234567');
    await add(`Ira ${'b'.repeat(100)}`, 6);

    await db.runMigrations();
    const split = [
      { first_name: 'Ira', last_name: null, deleted: false },
      { first_name: 'Anna', last_name: 'Maria Koval', deleted: false },
      { first_name: long.slice(0, 80), last_name: null, deleted: false },
      { first_name: 'Deleted client', last_name: null, deleted: true },
      { first_name: 'Deleted', last_name: 'client', deleted: false },
      { first_name: 'Ira', last_name: 'b'.repeat(80), deleted: false },
    ];
    const columns = 'first_name, last_name, deleted_at IS NOT NULL AS deleted';
    expect(await read(columns)).toEqual(split);

    await undo();
    expect(await read('name')).toEqual([
      { name: 'Ira' },
      { name: 'Anna Maria Koval' },
      { name: long.slice(0, 80) },
      { name: 'Deleted client' },
      { name: 'Deleted client' },
      { name: `Ira ${'b'.repeat(80)}` },
    ]);
    await db.runMigrations();
    expect(await read(columns)).toEqual(split);
    await db.query('TRUNCATE businesses, users, categories CASCADE');
  });

  it('matches the entities', async () => {
    const { upQueries } = await db.driver.createSchemaBuilder().log();
    expect(upQueries.map((query) => query.query)).toEqual([]);
  });
});

/** Every entity with the contract its rows must satisfy. */
const contracts = {
  Appointment: AppointmentSchema,
  AuthIdentity: AuthIdentitySchema,
  Business: BusinessRecordSchema,
  BusinessLocation: LocationSchema,
  BusinessWorkingHour: WorkingHourSchema,
  CatalogSuggestion: CatalogSuggestionRecordSchema,
  Category: CategorySchema,
  City: CitySchema,
  Client: ClientRecordSchema,
  District: DistrictSchema,
  Employee: EmployeeRecordSchema,
  EmployeeInvite: EmployeeInviteRecordSchema,
  EmployeeProcedure: EmployeeProcedureSchema,
  EmployeeShift: ShiftSchema,
  EmployeeShiftTemplate: ShiftTemplateSchema,
  Favorite: FavoriteSchema,
  Media: MediaSchema,
  ModerationEvent: ModerationEventSchema,
  Notification: NotificationSchema,
  OtpCode: OtpCodeRecordSchema,
  Procedure: ProcedureRecordSchema,
  ProcedureGroup: ProcedureGroupSchema,
  ReminderSettings: ReminderSettingsSchema,
  Review: ReviewSchema,
  Session: SessionRecordSchema,
  TimeOff: TimeOffSchema,
  User: UserRecordSchema,
};

describe('schema matches the contracts', () => {
  it('covers every entity', () => {
    expect(Object.keys(contracts).sort()).toEqual(Object.keys(entities).sort());
  });

  it.each(Object.entries(contracts))('%s', (name, contract) => {
    const { columns } = db.getMetadata(entities[name as keyof typeof entities]);
    const stored = columns.map((c) => [c.databaseName, c.isNullable ? 'null' : 'not null']);
    const shape = contract.shape as Record<
      string,
      { safeParse(value: unknown): { success: boolean } }
    >;
    const expected = Object.entries(shape).map(([field, schema]) => [
      field,
      schema.safeParse(null).success ? 'null' : 'not null',
    ]);
    expect(stored.sort()).toEqual(expected.sort());
  });

  it.each([
    ['users', 'locale', locales],
    ['auth_identities', 'provider', AUTH_PROVIDERS],
    ['otp_codes', 'purpose', OTP_PURPOSES],
    ['businesses', 'type', BUSINESS_TYPES],
    ['businesses', 'status', BUSINESS_STATUSES],
    ['businesses', 'currency', SUPPORTED_CURRENCIES],
    ['media', 'kind', MEDIA_KINDS],
    ['media', 'owner_type', MEDIA_OWNER_TYPES],
    ['moderation_events', 'action', MODERATION_ACTIONS],
    ['procedures', 'price_type', PRICE_TYPES],
    ['procedures', 'status', PROCEDURE_STATUSES],
    ['catalog_suggestions', 'kind', CATALOG_SUGGESTION_KINDS],
    ['catalog_suggestions', 'status', CATALOG_SUGGESTION_STATUSES],
    ['employees', 'role', EMPLOYEE_ROLES],
    ['employee_invites', 'status', INVITE_STATUSES],
    ['time_off', 'type', TIME_OFF_TYPES],
    ['appointments', 'status', APPOINTMENT_STATUSES],
    ['appointments', 'source', APPOINTMENT_SOURCES],
    ['appointments', 'currency', SUPPORTED_CURRENCIES],
    ['notifications', 'locale', locales],
    ['notifications', 'channel', NOTIFICATION_CHANNELS],
    ['notifications', 'status', NOTIFICATION_STATUSES],
    ['notifications', 'template', NOTIFICATION_TEMPLATES],
    ['reviews', 'status', REVIEW_STATUSES],
  ])('allows exactly the shared values in %s.%s', async (table, column, values) => {
    // TypeORM compares checks by name only, so a changed enum would otherwise go unnoticed.
    const [check] = (await db.query(
      `SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname = $1`,
      [`ck_${table}_${column}`],
    )) as { definition: string }[];
    const allowed = [...(check?.definition ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(allowed.sort()).toEqual([...values].sort());
  });
});

describe('seed', () => {
  const nodes = [entities.City, entities.District, entities.Category, entities.ProcedureGroup];
  const counts = () => Promise.all(nodes.map((node) => db.manager.count(node)));

  it('is idempotent and fully translated', async () => {
    const started = performance.now();
    await seed(db);
    expect(performance.now() - started).toBeLessThan(10_000);
    const first = await counts();
    for (const count of first) expect(count).toBeGreaterThan(0);
    // `xmin` changes with every write to a row.
    const versions = () => db.query('SELECT id, xmin::text FROM cities ORDER BY id');
    const before = (await versions()) as unknown[];
    expect(before).toHaveLength(2442);
    await seed(db);
    expect(await counts()).toEqual(first);
    expect(await versions()).toEqual(before);

    const cities = await db.manager.find(entities.City);
    expect(cities.map((city) => city.slug)).toEqual(
      expect.arrayContaining(['kyiv', 'lviv', 'odesa', 'kharkiv', 'dnipro']),
    );
    for (const { slug, name } of cities) CreateCitySchema.parse({ slug, name });
    for (const node of nodes) {
      for (const { slug, name } of await db.manager.find<entities.Category>(node)) {
        expect(CreateCategorySchema.safeParse({ slug, name }).success, slug).toBe(true);
      }
    }
  });

  it('gives every category the groups of the spec, with "other" as the last one', async () => {
    const spec = readFileSync(join(__dirname, 'starter-groups.fixture.txt'), 'utf8');
    const lines = (await db.query(`
      SELECT category.slug AS category, "group".slug, "group".name
      FROM procedure_groups AS "group" JOIN categories AS category ON category.id = "group".category_id
      ORDER BY category.sort, "group".sort
    `)) as { category: string; slug: string; name: { en: string; ua: string } }[];
    const listed = lines.map(
      ({ category, slug, name }) => `${category}/${slug}: ${name.en} / ${name.ua}`,
    );
    expect(listed).toEqual(spec.trim().split('\n'));

    // A group added later comes before it.
    const nails = await db.manager.findOneByOrFail(entities.Category, { slug: 'nails' });
    await db.manager.insert(entities.ProcedureGroup, {
      category_id: nails.id,
      slug: 'later',
      name: { en: 'Later', ua: 'Пізніше' },
    });
    const groups = await db.manager.find(entities.ProcedureGroup, {
      where: { category_id: nails.id },
      order: { sort: 'ASC', slug: 'ASC' },
    });
    expect(groups.at(-1)?.slug).toBe('other');
    await db.manager.delete(entities.ProcedureGroup, { slug: 'later' });
  });

  it('keeps the first six groups and what refers to them', async () => {
    const first = {
      hair: ['haircuts', 'coloring'],
      nails: ['manicure', 'pedicure'],
      'brows-and-lashes': ['brows', 'lashes'],
    };
    await db.query('TRUNCATE procedure_groups CASCADE');
    for (const [category, slugs] of Object.entries(first)) {
      const { id: category_id } = await db.manager.findOneByOrFail(entities.Category, {
        slug: category,
      });
      for (const [sort, slug] of slugs.entries()) {
        const name = { en: `Old ${slug}`, ua: `Старі ${slug}` };
        await db.manager.insert(entities.ProcedureGroup, { category_id, slug, name, sort });
      }
    }
    const before = await db.manager.find(entities.ProcedureGroup);
    expect(before).toHaveLength(6);
    await seed(db);
    const after = await db.manager.find(entities.ProcedureGroup, { order: { sort: 'ASC' } });
    expect(after).toEqual(expect.arrayContaining(before));
    for (const { category_id, slug } of before) {
      const order = after.filter((group) => group.category_id === category_id).map((g) => g.slug);
      expect(order.indexOf(slug)).toBeLessThan(2);
    }
  });

  it('keeps what admins changed', async () => {
    const name = { en: 'Kiev city', ua: 'Місто Київ' };
    await db.manager.update(entities.City, { slug: 'kyiv' }, { name });
    await seed(db);
    expect((await db.manager.findOneByOrFail(entities.City, { slug: 'kyiv' })).name).toEqual(name);
  });
});
