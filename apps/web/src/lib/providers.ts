const google = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const appleClientId = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
const appleRedirectUri = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI;

/** Sign-in providers that are set up in this environment. */
export const providers: {
  google: string | null;
  apple: { clientId: string; redirectUri: string } | null;
} = {
  google: google || null,
  apple:
    appleClientId && appleRedirectUri
      ? { clientId: appleClientId, redirectUri: appleRedirectUri }
      : null,
};
