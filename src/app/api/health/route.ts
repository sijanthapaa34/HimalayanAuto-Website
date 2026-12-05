// Minimal health endpoint for the sandbox dev server.
export function GET() {
  return Response.json({ ok: true });
}
