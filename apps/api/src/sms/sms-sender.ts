import { Logger } from '@nestjs/common';

/** Sends one text message. To add a provider, write one class and give it a value of `SMS_SENDER`. */
export abstract class SmsSender {
  /** Without it, nothing that needs a code is offered. */
  abstract readonly enabled: boolean;
  /** Throws when the message could not be sent. */
  public abstract send(phone: string, text: string): Promise<void>;
}

export class DisabledSmsSender extends SmsSender {
  readonly enabled = false;
  public send(): Promise<void> {
    return Promise.reject(new Error('No SMS sender is configured'));
  }
}

/** For development: the message, with its code, is in the log of the API. */
export class LogSmsSender extends SmsSender {
  readonly enabled = true;
  private readonly logger = new Logger('SMS');
  public send(phone: string, text: string): Promise<void> {
    this.logger.log(`${phone}: ${text}`);
    return Promise.resolve();
  }
}

/** The sender that `SMS_SENDER` names. A wrong value stops the start of the API. */
export function createSmsSender(name: string | undefined, node_env: string | undefined): SmsSender {
  if (!name) return new DisabledSmsSender();
  if (name !== 'log') throw new Error(`Unknown SMS_SENDER "${name}": use "log" or leave it empty`);
  if (node_env === 'production') {
    throw new Error('SMS_SENDER=log writes codes to the log, so it cannot be used in production');
  }
  return new LogSmsSender();
}
