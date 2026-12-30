import { Injectable } from '@nestjs/common';
import type { OtpPurpose } from '@salonhub/shared';
import { type EntityManager, In, IsNull, MoreThan } from 'typeorm';
import { OtpCode } from '../database/entities';

@Injectable()
export class OtpRepository {
  /** Skips what another request is removing, so that the two never wait for each other. */
  public async removeExpired(manager: EntityManager, before: Date): Promise<void> {
    await manager.query(
      `DELETE FROM otp_codes WHERE id IN
         (SELECT id FROM otp_codes WHERE expires_at < $1 FOR UPDATE SKIP LOCKED)`,
      [before],
    );
  }

  /** Until the end of the transaction. There may be no row to lock yet. */
  public async lockDestination(
    manager: EntityManager,
    destination: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `otp:${purpose}:${destination}`,
    ]);
  }

  public findSentAfter(
    manager: EntityManager,
    destination: string,
    purpose: OtpPurpose,
    after: Date,
  ): Promise<OtpCode[]> {
    return manager.find(OtpCode, {
      where: { destination, purpose, created_at: MoreThan(after) },
    });
  }

  public lockLatest(
    manager: EntityManager,
    destination: string,
    purpose: OtpPurpose,
  ): Promise<OtpCode | null> {
    return manager.findOne(OtpCode, {
      where: { destination, purpose },
      order: { created_at: 'DESC' },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public create(manager: EntityManager, values: Partial<OtpCode>): Promise<OtpCode> {
    return manager.save(manager.create(OtpCode, values));
  }

  public async countAttempt(manager: EntityManager, id: string): Promise<void> {
    await manager.increment(OtpCode, { id }, 'attempts', 1);
  }

  /** `false` when the code was used already or is gone. */
  public async consume(manager: EntityManager, id: string, now: Date): Promise<boolean> {
    const { affected } = await manager.update(
      OtpCode,
      { id, consumed_at: IsNull() },
      { consumed_at: now },
    );
    return Boolean(affected);
  }

  public async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(OtpCode, id);
  }

  public async removeByDestinations(manager: EntityManager, destinations: string[]): Promise<void> {
    await manager.delete(OtpCode, { destination: In(destinations) });
  }
}
