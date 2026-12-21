import { NextRequest, NextResponse } from 'next/server';

const CANONICAL_HOST = 'www.himalayanauto.com';
const APEX_HOST = 'himalayanauto.com';

export function proxy(request: NextRequest) {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = (forwardedHost || request.nextUrl.hostname).split(':')[0].toLowerCase();
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(':', '');

  if (host !== APEX_HOST && !(host === CANONICAL_HOST && protocol !== 'https')) {
    return NextResponse.next();
  }

  const canonicalUrl = new URL(request.url);
  canonicalUrl.protocol = 'https:';
  canonicalUrl.hostname = CANONICAL_HOST;
  canonicalUrl.port = '';
  return NextResponse.redirect(canonicalUrl, 308);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
