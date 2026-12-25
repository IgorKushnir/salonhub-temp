import {
  APPOINTMENT_SOURCES,
  APPOINTMENT_STATUSES,
  AppointmentSchema,
  AUTH_PROVIDERS,
  AuthIdentitySchema,
  BUSINESS_STATUSES,
  BUSINESS_TYPES,
  BusinessSchema,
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

  it('matches the entities', async () => {
    const { upQueries } = await db.driver.createSchemaBuilder().log();
    expect(upQueries.map((query) => query.query)).toEqual([]);
  });
});

/** Every entity with the contract its rows must satisfy. */
const contracts = {
  Appointment: AppointmentSchema,
  AuthIdentity: AuthIdentitySchema,
  Business: BusinessSchema,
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
    await seed(db);
    const first = await counts();
    for (const count of first) expect(count).toBeGreaterThan(0);
    await seed(db);
    expect(await counts()).toEqual(first);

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
