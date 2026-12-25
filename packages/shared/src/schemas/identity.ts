import { z } from 'zod';
import { defaultLocale } from '../locales';
import {
  DateTimeSchema,
  EmailSchema,
  LocaleSchema,
  PhoneSchema,
  textSchema,
  UuidSchema,
} from './common';

export const AUTH_PROVIDERS = ['GOOGLE', 'APPLE'] as const;
export const AuthProviderSchema = z.enum(AUTH_PROVIDERS);
export type AuthProvider = z.infer<typeof AuthProviderSchema>;

export const OTP_PURPOSES = ['LOGIN', 'VERIFY_CONTACT'] as const;
export const OtpPurposeSchema = z.enum(OTP_PURPOSES);
export type OtpPurpose = z.infer<typeof OtpPurposeSchema>;

export const PasswordSchema = z.string().min(8).max(128);

/** Private view: returned only to the user themself. */
export const UserSchema = z.object({
  id: UuidSchema,
  email: EmailSchema.nullable(),
  phone: PhoneSchema.nullable(),
  name: textSchema(120),
  /** Id of a media item of kind `AVATAR`. */
  avatar: UuidSchema.nullable(),
  locale: LocaleSchema,
  created_at: DateTimeSchema,
  updated_at: DateTimeSchema,
});
export type User = z.infer<typeof UserSchema>;

/** Safe to show to other users. */
export const PublicUserSchema = UserSchema.pick({ id: true, name: true, avatar: true });
export type PublicUser = z.infer<typeof PublicUserSchema>;

export const CreateUserSchema = z
  .strictObject({
    email: EmailSchema.optional(),
    phone: PhoneSchema.optional(),
    name: textSchema(120),
    locale: LocaleSchema.default(defaultLocale),
    /** Absent when the user signs in with a one-time code or a provider. */
    password: PasswordSchema.optional(),
  })
  .superRefine((user, ctx) => {
    if (user.email || user.phone) return;
    for (const field of ['email', 'phone']) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Email or phone is required' });
    }
  });
export type CreateUserInput = z.input<typeof CreateUserSchema>;

/** Email and phone change only through `ChangeContactSchema`. */
export const UpdateUserSchema = z
  .strictObject({
    name: textSchema(120),
    avatar: UuidSchema.nullable(),
    locale: LocaleSchema,
  })
  .partial();
export type UpdateUserInput = z.input<typeof UpdateUserSchema>;

export const AuthIdentitySchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema,
  provider: AuthProviderSchema,
  provider_subject: z.string().min(1).max(255),
  email: EmailSchema.nullable(),
  created_at: DateTimeSchema,
});
export type AuthIdentity = z.infer<typeof AuthIdentitySchema>;

const OtpDestinationSchema = z.union([PhoneSchema, EmailSchema], {
  error: 'Must be an E.164 phone or an email',
});
export const OtpCodeValueSchema = z.string().regex(/^\d{6}$/, 'Code must be 6 digits');

export const RequestOtpSchema = z.strictObject({
  destination: OtpDestinationSchema,
  purpose: OtpPurposeSchema,
});
export type RequestOtpInput = z.input<typeof RequestOtpSchema>;

export const VerifyOtpSchema = RequestOtpSchema.extend({ code: OtpCodeValueSchema });
export type VerifyOtpInput = z.input<typeof VerifyOtpSchema>;

/** A new contact plus the code that was sent to it. */
export const ChangeContactSchema = z.strictObject({
  destination: OtpDestinationSchema,
  code: OtpCodeValueSchema,
});
export type ChangeContactInput = z.input<typeof ChangeContactSchema>;

/** A login session as shown in the user's device list. */
export const SessionSchema = z.object({
  id: UuidSchema,
  user_id: UuidSchema,
  device: textSchema(255).nullable(),
  created_at: DateTimeSchema,
  expires_at: DateTimeSchema,
  revoked_at: DateTimeSchema.nullable(),
});
export type Session = z.infer<typeof SessionSchema>;

export const RefreshSessionSchema = z.strictObject({ refresh_token: z.string().min(1).max(512) });
export type RefreshSessionInput = z.input<typeof RefreshSessionSchema>;

export const TokenPairSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  /** Hard expiry of the session. */
  expires_at: DateTimeSchema,
});
export type TokenPair = z.infer<typeof TokenPairSchema>;
