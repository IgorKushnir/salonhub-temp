import { z } from 'zod';
import { defaultLocale } from '../locales';
import { isCompletePhone } from '../utils/mask';
import {
  DateSchema,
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

export const OTP_PURPOSES = ['LOGIN', 'VERIFY_CONTACT', 'BOOKING'] as const;
export const OtpPurposeSchema = z.enum(OTP_PURPOSES);
export type OtpPurpose = z.infer<typeof OtpPurposeSchema>;

export const PasswordSchema = z.string().min(8).max(128);

const UserNameSchema = textSchema(80);

export const MIN_BIRTHDAY = '1900-01-01';
export const BirthdaySchema = DateSchema.refine(
  (date) => date >= MIN_BIRTHDAY && date <= new Date().toISOString().slice(0, 10),
  'Birthday must be a past date after 1900',
);

/** Private view: returned only to the user themself. */
export const UserSchema = z.object({
  id: UuidSchema,
  email: EmailSchema.nullable(),
  phone: PhoneSchema.nullable(),
  first_name: UserNameSchema,
  /** `null` when Google or Apple did not give one. */
  last_name: UserNameSchema.nullable(),
  birthday: DateSchema.nullable(),
  /** Consent to news and offers. */
  news_subscribed: z.boolean(),
  /** Id of a media item of kind `AVATAR`. */
  avatar: UuidSchema.nullable(),
  locale: LocaleSchema,
  /** Changed only by accepting an admin invite, by another admin and by deleting the account. */
  is_admin: z.boolean(),
  created_at: DateTimeSchema,
  updated_at: DateTimeSchema,
});
export type User = z.infer<typeof UserSchema>;

/** Safe to show to other users. */
export const PublicUserSchema = UserSchema.pick({
  id: true,
  first_name: true,
  last_name: true,
  avatar: true,
});
export type PublicUser = z.infer<typeof PublicUserSchema>;

/** Any new account, also one created by a provider sign-in. */
export const CreateUserSchema = z
  .strictObject({
    email: EmailSchema.optional(),
    phone: PhoneSchema.optional(),
    first_name: UserNameSchema,
    last_name: UserNameSchema.optional(),
    birthday: BirthdaySchema.optional(),
    news_subscribed: z.boolean().default(false),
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

/** Self-registration: both contacts, both names and a password are required. */
export const RegisterUserSchema = z.strictObject({
  first_name: UserNameSchema,
  last_name: UserNameSchema,
  birthday: BirthdaySchema.optional(),
  phone: PhoneSchema,
  email: EmailSchema,
  news_subscribed: z.boolean().default(false),
  password: PasswordSchema,
  locale: LocaleSchema.default(defaultLocale),
});
export type RegisterUserInput = z.input<typeof RegisterUserSchema>;

/** The phone field of our forms takes Ukrainian numbers; a shorter one may still look like E.164. */
export const FormPhoneSchema = z.string().refine(isCompletePhone, 'Phone is incomplete');

export const PhoneLoginFormSchema = z.strictObject({ phone: FormPhoneSchema });
export type PhoneLoginFormInput = z.input<typeof PhoneLoginFormSchema>;

/** The registration form; the repeated password is never sent. */
export const RegisterFormSchema = RegisterUserSchema.extend({
  phone: FormPhoneSchema,
  password_confirmation: z.string(),
}).refine((form) => form.password === form.password_confirmation, {
  path: ['password_confirmation'],
  message: 'Passwords differ',
  // Report it together with the errors of other fields.
  when: () => true,
});
export type RegisterFormInput = z.input<typeof RegisterFormSchema>;

/** Email and phone change only through `ChangeContactSchema`. */
export const UpdateUserSchema = z
  .strictObject({
    first_name: UserNameSchema,
    last_name: UserNameSchema,
    birthday: BirthdaySchema.nullable(),
    news_subscribed: z.boolean(),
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

/** The code step of a form. */
export const OtpFormSchema = z.strictObject({ code: OtpCodeValueSchema });
export type OtpFormInput = z.input<typeof OtpFormSchema>;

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

/** Answer to registration and to every kind of sign-in. */
export const AuthResultSchema = z.object({ user: UserSchema, tokens: TokenPairSchema });
export type AuthResult = z.infer<typeof AuthResultSchema>;

/** Sign-in with Google or Apple. Identity data comes from the verified token, except the name. */
export const ProviderLoginSchema = z.strictObject({
  provider: AuthProviderSchema,
  id_token: z.string().min(1).max(8192),
  /** Apple gives the name only to the browser, and only the first time. */
  first_name: UserNameSchema.optional(),
  last_name: UserNameSchema.optional(),
  locale: LocaleSchema.default(defaultLocale),
  /** Confirms connecting the provider to an existing account. */
  password: z.string().min(1).max(128).optional(),
});
export type ProviderLoginInput = z.input<typeof ProviderLoginSchema>;
