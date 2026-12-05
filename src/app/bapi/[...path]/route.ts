import type { NextRequest } from 'next/server';

/**
 * Server-side proxy for the Spring Boot backend (`/bapi/**` → backend `/**`).
 *
 * The backend enforces a strict CORS origin allowlist. Browser calls that go
 * through this handler arrive WITHOUT an Origin header (it is stripped below),
 * so Spring treats them as non-CORS requests and never 403s them — regardless
 * of which origin the site is previewed from. Authorization, query params,
 * request bodies and response statuses pass through verbatim.
 */

export const dynamic = 'force-dynamic';

const BACKEND_ORIGIN = process.env.BACKEND_ORIGIN ?? 'http://127.0.0.1:8080';

async function proxy(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }): Promise<Response> {
  const { path } = await ctx.params;
  const target = `${BACKEND_ORIGIN}/${(path ?? []).join('/')}${req.nextUrl.search}`;

  const headers = new Headers(req.headers);
  for (const h of ['host', 'origin', 'referer', 'connection', 'content-length', 'x-forwarded-host', 'x-forwarded-proto']) {
    headers.delete(h);
  }

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let res: Response;
  try {
    res = await fetch(target, {
      method: req.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch {
    return Response.json(
      { success: false, error: { status: 502, code: 'BACKEND_UNREACHABLE', message: 'The showroom backend is not reachable.' } },
      { status: 502 },
    );
  }

  const out = new Headers(res.headers);
  for (const h of ['transfer-encoding', 'connection', 'content-encoding', 'content-length']) {
    out.delete(h);
  }
  return new Response(res.body, { status: res.status, headers: out });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
export const HEAD = proxy;
