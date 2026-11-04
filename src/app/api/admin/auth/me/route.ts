// Current session introspection. Returns { staff: null } (200) when
// not logged in so the dashboard can probe cheaply.

import type { NextRequest } from 'next/server';
import { getSessionStaff } from '@/lib/auth';
import { json, jsonError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const staff = await getSessionStaff(req);
    return json({ staff });
  } catch (error) {
    console.error('GET /api/admin/auth/me failed:', error);
    return jsonError('Internal server error', 500);
  }
}
