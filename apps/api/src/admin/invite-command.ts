import { CreateAdminInviteSchema, defaultLocale, isLocale, type Locale } from '@salonhub/shared';
import { createRequire } from 'node:module';
import type { DataSource } from 'typeorm';
import { UserRepository } from '../user/user.repository';
import { AdminInviteRepository } from './admin-invite.repository';
import { AdminInviteService } from './admin-invite.service';

export const USAGE = `Creates a link that makes a person an admin of SalonHub.

  admin:invite <email> [en|ua]

The link works once, for 48 hours, and only for an account with this email.`;

export class UsageError extends Error {}

// Loaded at runtime like the texts of notifications: that package is not built.
const paths = createRequire(__filename)(
  '@salonhub/internationalization/paths/admin-invite.json',
) as Record<Locale, string>;

/** Checks the arguments of the command; nothing is created before they are right. */
export function parseArguments(args: string[], site_url = process.env.NEXT_PUBLIC_SITE_URL) {
  const [email, locale = defaultLocale, ...rest] = args;
  const input = CreateAdminInviteSchema.safeParse({ email });
  if (!input.success) throw new UsageError('The first argument must be a valid email');
  if (!isLocale(locale) || rest.length) throw new UsageError('The language must be en or ua');
  if (!site_url || !URL.canParse(site_url)) {
    throw new UsageError('NEXT_PUBLIC_SITE_URL is not set to the address of the web app');
  }
  const link = (token: string) =>
    new URL(`/${locale}${paths[locale].replace('[token]', token)}`, site_url).toString();
  return { email: input.data.email, link };
}

/** For the first admin, and for the case that none is left. */
export async function inviteAdmin(
  dataSource: DataSource,
  { email, link }: ReturnType<typeof parseArguments>,
): Promise<string> {
  const { token, expires_at } = await new AdminInviteService(
    dataSource,
    new AdminInviteRepository(),
    new UserRepository(),
  ).create(email, null);
  return `Send this link to ${email}. It is valid until ${expires_at} and is shown only once:\n${link(token)}`;
}
