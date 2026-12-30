import { DefaultNamingStrategy, type Table } from 'typeorm';

/** Readable constraint names, so hand-written migrations match what TypeORM expects. */
export class NamingStrategy extends DefaultNamingStrategy {
  public override primaryKeyName(table: Table | string) {
    return this.named('pk', table, []);
  }

  public override uniqueConstraintName(table: Table | string, columns: string[]) {
    return this.named('uq', table, columns);
  }

  public override foreignKeyName(table: Table | string, columns: string[]) {
    return this.named('fk', table, columns);
  }

  public override indexName(table: Table | string, columns: string[]) {
    return this.named('ix', table, columns);
  }

  private named(prefix: string, table: Table | string, columns: string[]) {
    return [prefix, this.getTableName(table), ...columns].join('_');
  }
}
