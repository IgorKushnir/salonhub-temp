import { routing } from '@salonhub/internationalization';
import createMiddleware from 'next-intl/middleware';
import { NextRequest } from 'next/server';

const intlMiddleware = createMiddleware(routing);

/**
 * Browsers send `uk` for Ukrainian, but our URL prefix is `ua`.
 * Map it so Accept-Language detection picks the right locale.
 */
export default function proxy(request: NextRequest) {
  const acceptLanguage = request.headers.get('accept-language');
  if (acceptLanguage) {
    const headers = new Headers(request.headers);
    headers.set('accept-language', acceptLanguage.replace(/\buk(?=[-;,\s]|$)/gi, 'ua'));
    return intlMiddleware(new NextRequest(request, { headers }));
  }
  return intlMiddleware(request);
}

export const config = {
  // Skip API routes, Next internals and files with an extension
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
