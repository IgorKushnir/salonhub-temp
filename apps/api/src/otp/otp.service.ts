import { Injectable, Logger } from '@nestjs/common';
import {
  checkOtp,
  type Locale,
  OTP_MAX_ATTEMPTS,
  otpExpiresAt,
  type OtpPurpose,
  otpRetryAfterSeconds,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { createOtpCode, hashSecret, verifySecret } from '../common/crypto/hash';
import { tooManyRequests, unavailable, unprocessable } from '../common/errors';
import { renderCode } from '../notification/templates';
import { SmsSender } from '../sms/sms-sender';
import { OtpRepository } from './otp.repository';

const HOUR = 3_600_000;

/** One-time codes sent to a phone. Only the latest code of a phone and purpose counts. */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly sms: SmsSender,
    private readonly otpRepository: OtpRepository,
  ) {}

  /** Whether codes can be sent at all. */
  public get enabled(): boolean {
    return this.sms.enabled;
  }

  public async request(
    phone: string,
    purpose: OtpPurpose,
    locale: Locale,
    now = new Date(),
  ): Promise<void> {
    await this.otpRepository.removeExpired(
      this.dataSource.manager,
      new Date(now.getTime() - 24 * HOUR),
    );
    const code = createOtpCode();
    const code_hash = await hashSecret(code);
    const { id } = await this.dataSource.transaction(async (manager) => {
      await this.otpRepository.lockDestination(manager, phone, purpose);
      const hour_ago = new Date(now.getTime() - HOUR);
      const sent = await this.otpRepository.findSentAfter(manager, phone, purpose, hour_ago);
      const retry_after_seconds = otpRetryAfterSeconds(
        sent.map(({ created_at }) => created_at),
        now,
      );
      if (retry_after_seconds) {
        throw tooManyRequests('CODE_ALREADY_SENT', 'A code was sent already', {
          retry_after_seconds,
        });
      }
      return this.otpRepository.create(manager, {
        destination: phone,
        purpose,
        code_hash,
        created_at: now,
        expires_at: otpExpiresAt(now),
      });
    });
    // After the commit, because a slow provider must not keep a transaction open.
    try {
      await this.sms.send(phone, renderCode(locale, code));
    } catch (error) {
      await this.otpRepository.remove(this.dataSource.manager, id);
      // The message of a provider may repeat the text with the code.
      this.logger.warn(`A code was not sent: ${error instanceof Error ? error.name : 'unknown'}`);
      throw unavailable('CODE_NOT_SENT', 'The code could not be sent');
    }
  }

  /**
   * Checks a code and counts a wrong try. It has a transaction of its own: a refused booking must
   * not take the counted try back. Returns the id for `consume`.
   */
  public async verify(
    phone: string,
    purpose: OtpPurpose,
    code: string,
    now = new Date(),
  ): Promise<string> {
    const result = await this.dataSource.transaction(async (manager) => {
      const latest = await this.otpRepository.lockLatest(manager, phone, purpose);
      if (!latest || checkOtp(latest, true, now)) return { rejection: 'EXPIRED' as const };
      if (checkOtp(latest, await verifySecret(latest.code_hash, code), now)) {
        await this.otpRepository.countAttempt(manager, latest.id);
        return { rejection: 'WRONG_CODE' as const };
      }
      return { id: latest.id };
    });
    if (result.rejection === 'WRONG_CODE') {
      throw unprocessable('CODE_WRONG', `The code is wrong (at most ${OTP_MAX_ATTEMPTS} tries)`);
    }
    if (!result.id) throw expired();
    return result.id;
  }

  /** Uses a code up together with what it was needed for: a rollback makes it valid again. */
  public async consume(manager: EntityManager, id: string, now = new Date()): Promise<void> {
    if (!(await this.otpRepository.consume(manager, id, now))) throw expired();
  }
}

const expired = () => unprocessable('CODE_EXPIRED', 'Request a new code');
