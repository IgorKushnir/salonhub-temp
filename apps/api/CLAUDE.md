# API rules

NestJS + TypeORM + PostgreSQL. These rules add to the root `CLAUDE.md`; entities and invariants are described in `docs/data-model.md`. Reference feature: `src/procedure`.

## Structure

- One folder per feature in `src/<feature>/`, kebab-case files:
  - `<feature>.controller.ts`: HTTP only
  - `<feature>.service.ts`: use cases, access checks, transactions
  - `<table>.repository.ts`: the database queries of one main table
  - `<feature>.module.ts`: imports `AuthModule` and `DomainModule`, declares the controllers
  - `dto/<feature>.dto.ts`: DTO classes, requests first, then responses
  - `types/<topic>.types.ts`: all types and interfaces of the feature
- Different audiences get different controllers (`business`, `public-business`, `admin-business`), not role checks inside one endpoint.
- Dependencies go one way: controller → service → repository → database. A service never imports a controller or anything from HTTP (request, response, headers).
- A service that other features use is registered in `domain.module.ts`. Register the feature module in `app.module.ts`, and every repository in `repositories.module.ts`.
- Pure logic without I/O (rules, planners, view builders) goes in its own file next to the service (`shift-planner.ts`, `business-view.ts`) with a unit test. Do this before a service grows past about 400 lines.
- Third-party services live in `src/providers`, settings in `src/configs` (see below), not in feature folders.

## Types

- Never declare a `type` or `interface` in a controller, service, repository, guard or helper file, even when only that file uses it. It goes to `src/<feature>/types/<topic>.types.ts`, in the feature that owns it.
- Types that no feature owns (`PageParams`, `Period`) live in `src/common/types`. Types that clients need too live in `packages/shared`.
- Look for an existing type first: derive from entities and schemas with `Pick`, `Omit` and `z.infer`, and do not repeat an object shape inline.
- A types file has no runtime code and imports only with `import type`. Import from the file itself; there is no `index.ts` and no re-export from a class file.
- Names are clear outside their file: `SuggestionResult`, not `Result`.
- Exceptions: aliases of DTOs in `dto/`, and types local to a test or a script.

## Classes

- Every method, getter and setter has an explicit `public` or `private` (`public async list(…)`). ESLint checks it, except in tests and migrations. Constructors have no modifier; their injected fields are `private readonly`.
- A method is `private` unless something outside the class calls it. Use `protected` only for a real subclass.
- Public methods stand above private ones.
- A helper that does not use `this` is a function outside the class; export it only when another file needs it.

## Providers (third-party services)

- Every external service (SMS, storage, geocoding, sign-in keys, payments, email) has its own folder `src/providers/<name>/`:
  - `<name>.provider.ts`: the only place that knows the SDK, URLs and response format of the service
  - `<name>.module.ts`: provides and exports it
- SDK imports and `fetch` to outside hosts are allowed only in `src/providers`. Feature services inject the provider.
- The injection token is an abstract class named after the capability, not the vendor (`SmsSender`, `AddressSearch`). Its methods use our types; vendor types never leave the folder.
- A provider has no business rules and does not touch the database.
- Parse every answer of the service with Zod. Every request has a timeout.
- Turn vendor errors into ours (`unavailable('ADDRESS_SEARCH_UNAVAILABLE', …)`). Never log keys, request URLs that contain them, or personal data.
- An optional service without settings is off (`enabled = false`, or 503), and the API still starts.
- Tests replace the provider or its transport and never reach the network.

## Config (environment variables)

- `src/configs/app.config.ts` (`AppConfig`) holds the settings of the app itself: environment, port, web URL, proxy hops, JWT secret.
- Every provider has its own config: `src/configs/<name>.config.ts` (`GeoapifyConfig`). It is injected only by that provider.
- A config is an injectable class with typed, read-only fields. It reads `ConfigService` in its constructor and parses the values with a Zod schema in the same file. This is the exception to "schemas live in shared": these are server settings, not contracts.
- A wrong value, or only a part of a provider's settings, stops the start of the API. The error names the variables, never their values. An empty string means "not set".
- Do not validate in `ConfigModule.forRoot({ validate })`: it runs on import, before `startApi()` sets the variables of a test.
- `ConfigService` and `process.env` are used only in `src/configs`. Exceptions: scripts that run outside Nest (`database/options.ts`, `admin/invite-command.ts`) and test setup.
- All configs are provided and exported by `src/configs/configs.module.ts`.
- Add each new variable to `.env.example` with an empty or safe local value and a comment: what it is for, and what happens without it.

Older code does not follow these two sections yet (`sms/`, `city/geoapify-address-search.ts`, `auth/provider-token.verifier.ts`, `auth/token.service.ts`, `domain.module.ts`, `main.ts`). Write new integrations by the rules; do not copy the old layout.

## Controllers

- A method takes the validated input, calls one service method and returns its result. No conditions, queries, mapping or `try/catch`.
- Declare the return type with the response DTO: `Promise<StaffProcedureDto>`, `Promise<Paginated<StaffAppointmentDto>>`.
- Guards go on the class; put them on a method only when endpoints of one controller differ. An endpoint without `AuthGuard` is public on purpose.
- The user comes from `@CurrentUser() { user_id }: Auth`, never from the body or the query.
- Routes are plural kebab-case nouns. What belongs to a business is nested: `businesses/:business_id/procedures/:id`.
- Static routes stand above `:id` routes.
- Methods and statuses:
  - `POST` creates, 201. An action that creates nothing has `@HttpCode(200)`.
  - `PATCH` changes only the fields that were sent.
  - `PUT` replaces the whole resource or set.
  - `DELETE`, and anything else without a body, has `@HttpCode(204)`.
- Public endpoints that cost money, send messages or can be guessed have a rate limit (`RateLimitGuard`, `@Throttle`).

## Validation

Three levels, each with its own job:

1. **Shape: Zod in `packages/shared/src/schemas`.** Types, lengths, formats, and rules between fields of one request (`superRefine` with a `path`).
   - Bodies and queries are `z.strictObject`, so unknown fields are an error.
   - Reuse the building blocks of `schemas/common.ts` (`UuidSchema`, `textSchema`, `MoneySchema`, `PaginationSchema`, `uniqueIdsSchema`).
   - Numbers in queries use `z.coerce`. Every string and array has a maximum.
   - An update schema is `.partial()` without defaults; otherwise a `PATCH` would overwrite fields that were not sent.
2. **State: the service.** Whether the record exists, belongs to this business, and may change. Never query the database from a schema, pipe or DTO.
3. **Invariants: database constraints.** Whatever must hold under concurrency.

- Every `@Body()`, `@Query()` and `@Param()` is typed with a `createZodDto` class. The pipe skips other types, so `@Param('id') id: string` is **not validated**. For ids use `common/dto/id-params.dto.ts`.
- Import request DTOs as values, not with `import type`: Nest needs the class at runtime. Response DTOs may be types.

## Services

- Public methods take `user_id`, then the ids from the route, then the DTO. Time comes as a last parameter `now = new Date()` where a rule depends on it.
- Check access first: `BusinessAccessService.actor` for reads, `enter` for changes, `enterBooking` for bookings; then the role with `employee/permissions.ts`.
- Every query for data of a business filters by `business_id`, also when it has the id of the record. Another business's record is 404, not 403.
- Read and write data only through repositories. A service uses `DataSource` only to open a transaction or to pass `dataSource.manager`.
- Build responses with the response schema (`StaffProcedureSchema.parse({...})`), so that extra columns never leak. Never return an entity as it is.
- Lists that can grow are paginated and return `Paginated<T>`.
- No queries in loops: load related rows with one repository call for all ids.

### Transactions

- More than one write, or a check followed by a write, runs in `dataSource.transaction(async (manager) => …)`. Never manage a `QueryRunner` by hand in a service.
- Inside a transaction pass its `manager` to every repository call and helper, never `dataSource.manager`.
- Lock what you check before changing it. Keep the lock order of `docs/data-model.md`: business first.
- Send messages, call external services and remove files after the commit, not inside the transaction.

### Errors

- Throw with the helpers of `common/errors.ts` (`notFound`, `conflict`, `unprocessable`, `forbidden`, …), never `new XException(...)`. A missing kind is added there.
- `code` is a stable `UPPER_SNAKE_CASE` contract with clients; `message` is English text for developers.
- 400 invalid shape (only the pipe), 401 not signed in, 403 role not allowed, 404 missing or not yours, 409 conflict with the current state, 422 valid request that a rule refuses.
- `DatabaseExceptionFilter` turns unique, exclusion and foreign-key violations into 409. Catch one yourself only to give a more precise code (`violatedUnique`).
- Do not catch an error only to log and rethrow it. Never log codes, tokens, phones or emails (the only exception is `LogSmsSender`, which is for development).

## Repositories

- One repository per main table, in the folder of the feature that owns it. Small tables that are only used together share one (`schedule`, `catalog`, `city`). Any service may inject any repository; do not write the same query twice.
- A repository is an `@Injectable()` class without constructor dependencies. It is the only place with `find*`, `save`, query builders and SQL. Exceptions: `database/`, scripts and tests.
- The first parameter of every method is `manager: EntityManager`. It is required, so that a call inside a transaction cannot leave it by mistake. A repository never opens a transaction.
- Name a method after its purpose, not after TypeORM, and do not accept `where` or `relations` of the caller:
  - `find…` returns `null` or a list, `get…` throws when the row is missing
  - `lock…` and `share…` take a row lock until the end of the transaction
  - `exists…`, `count…`, `create`, `update`, `remove`
  - `…Page` returns `[rows, total]`, with an order that ends with `id`
- `…InBusiness` and `…OfBusiness` filter by `business_id` and skip deleted rows. A method that also returns deleted rows says so in its comment.
- No business rules, access checks, HTTP errors or response views: a repository returns entities or plain rows, and the service decides what a missing row means.
- Service fields have the full name (`procedureRepository`), so that they differ from services (`procedures`).

## Database

### Entities (`src/database/entities`)

- One `<name>.entity.ts` per table, exported from `entities/index.ts`. The class is singular, the table plural `snake_case`. No logic and no HTTP or validation decorators.
- Put each decorator and the property name on its own line, with an empty line between properties.
- Always give the column `type`. Use `uuid` keys, `text` (not `varchar`), `timestamptz` for instants, `date` and `time` for local values, `integer` for money. `jsonb` only for data that belongs to one row, such as localized names, and never for links to other tables.
- Enums are `text` with `@CheckIn(table, column, VALUES)` and the values array from shared, not PostgreSQL enums.
- Declare both the foreign key column and the relation: `@Column() business_id` and `@BelongsTo(() => Business, 'business_id', 'CASCADE')`. No `@OneToMany`, eager or lazy relations.
- Choose `onDelete` on purpose: `CASCADE` for parts of the owner, `RESTRICT` for history, `SET NULL` for optional links. Index foreign keys, unless a composite index already begins with the column.
- A nullable column is `T | null`, never optional.
- Constraint names: `pk_`, `fk_`, `uq_`, `ix_`, `ck_` + table + columns or rule.
- Rules between columns are `@Check`. Add a comment only when the reason is not obvious.
- Rows are really deleted unless history refers to them. Then set `deleted_at`, remove personal data, and filter with `deleted_at: IsNull()`; TypeORM does not do it, because `@DeleteDateColumn` is not used.

### Migrations

- Generate them (`migration:generate`), then review the SQL. Write by hand what TypeORM does not see: expression indexes, triggers, changed `CHECK` and `EXCLUDE`.
- A migration is self-contained: write values out instead of importing constants or entities, which change later.
- `down` restores the schema. If data cannot be restored, say so in a comment.
- Never edit a migration that is already in `main`; add a new one.
- A new required column on a table with rows: add it nullable, fill it, then set `NOT NULL`.
- Change data with set-based SQL, not loops.

### Raw SQL

- Only when the query builder cannot express it clearly. Always pass values as parameters (`$1`, `:name`); interpolate only constants from the code.

## Tests

- `*.test.ts`: pure rules. `*.db.test.ts`: constraints, triggers and concurrency. `*.http.db.test.ts`: endpoints through `startApi()`.
- Every new endpoint has HTTP tests for success, invalid input, no sign-in, another business, and a role that is not allowed.
- Build a service without the HTTP application with `createService(db, XService)` from `test/services.ts`. Do not mock repositories: test the service against the database.
- Create data with `test/factories.ts` and `test/people.ts`. A test does not depend on what else is in the database.

## New endpoint checklist

1. Schemas and types in `packages/shared/src/schemas`, with tests
2. Entity, migration, export from both `index.ts` files
3. For a third-party service: config, provider, `.env.example`
4. DTOs → repository → service → controller → module
5. Tests: `test`, `test:db`, `typecheck`, `lint`
6. `docs/data-model.md`, if an entity or an invariant changed
