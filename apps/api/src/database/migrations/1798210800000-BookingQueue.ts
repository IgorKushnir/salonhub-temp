import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Makes bookings of one employee wait for each other. Without it two simultaneous inserts can each
 * wait for the other in `appointments_no_overlap`, and the loser gets a deadlock, not a conflict.
 */
export class BookingQueue1798210800000 implements MigrationInterface {
  name = 'BookingQueue1798210800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION lock_appointment_employee() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        -- This lock does not block rows that only refer to the employee.
        PERFORM 1 FROM "employees" WHERE "id" = NEW."employee_id" FOR NO KEY UPDATE;
        RETURN NEW;
      END $$;
      CREATE TRIGGER "tr_appointments_lock_employee"
        BEFORE INSERT OR UPDATE OF "employee_id", "starts_at", "buffer_end_at", "status"
        ON "appointments"
        FOR EACH ROW EXECUTE FUNCTION lock_appointment_employee();
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TRIGGER "tr_appointments_lock_employee" ON "appointments";
      DROP FUNCTION lock_appointment_employee();
    `);
  }
}
