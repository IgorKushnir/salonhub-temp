import {
  APPOINTMENT_SOURCES,
  APPOINTMENT_STATUSES,
  AppointmentSchema,
  AUTH_PROVIDERS,
  AuthIdentitySchema,
  BUSINESS_STATUSES,
  BUSINESS_TYPES,
  CategorySchema,
  CitySchema,
  ClientSchema,
  CreateCategorySchema,
  CreateCitySchema,
  DistrictSchema,
  EMPLOYEE_ROLES,
  EmployeeProcedureSchema,
  EmployeeSchema,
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
  ProcedureSchema,
  ProcedureTemplateSchema,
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
  EmployeeInviteRecordSchema,
  OtpCodeRecordSchema,
  SessionRecordSchema,
  UserRecordSchema,
} from '@salonhub/shared/server';
import { readdirSync } from 'node:fs';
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
  Category: CategorySchema,
  City: CitySchema,
  Client: ClientSchema,
  District: DistrictSchema,
  Employee: EmployeeSchema,
  EmployeeInvite: EmployeeInviteRecordSchema,
  EmployeeProcedure: EmployeeProcedureSchema,
  EmployeeShift: ShiftSchema,
  EmployeeShiftTemplate: ShiftTemplateSchema,
  Favorite: FavoriteSchema,
  Media: MediaSchema,
  ModerationEvent: ModerationEventSchema,
  Notification: NotificationSchema,
  OtpCode: OtpCodeRecordSchema,
  Procedure: ProcedureSchema,
  ProcedureGroup: ProcedureGroupSchema,
  ProcedureTemplate: ProcedureTemplateSchema,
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
  const nodes = [
    entities.City,
    entities.District,
    entities.Category,
    entities.ProcedureGroup,
    entities.ProcedureTemplate,
  ];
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

  it('keeps what admins changed', async () => {
    const name = { en: 'Kiev city', ua: 'Місто Київ' };
    await db.manager.update(entities.City, { slug: 'kyiv' }, { name });
    await seed(db);
    expect((await db.manager.findOneByOrFail(entities.City, { slug: 'kyiv' })).name).toEqual(name);
  });
});
