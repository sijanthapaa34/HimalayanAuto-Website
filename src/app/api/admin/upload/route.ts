// Staff image upload: multipart POST → /public/uploads. Authenticated staff
// only (any role that can reach the dashboard editors). Returns the public
// URL to store in motorcycle/product media lists.

import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import type { NextRequest } from 'next/server';
import { jsonError, requireStaff } from '@/lib/api-utils';
import { invalidatePublicCache } from '@/lib/cache';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) return auth.response;

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return jsonError('No file uploaded', 400);
    if (!ALLOWED.has(file.type)) return jsonError('Only image files (JPEG, PNG, WebP, GIF, AVIF) are allowed', 400);
    if (file.size > MAX_BYTES) return jsonError('Image is too large — maximum 8 MB', 400);

    const ext = EXT[file.type] ?? 'png';
    const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${ext}`;
    const dir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));

    // Uploaded media can end up on the public site immediately.
    invalidatePublicCache();

    return json({ url: `/uploads/${name}` }, 201);
  } catch (error) {
    console.error('POST /api/admin/upload failed:', error);
    return jsonError('Internal server error', 500);
  }
}
