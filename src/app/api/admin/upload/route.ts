// Image upload for staff (any role). Validates size and magic bytes —
// never trusts the client-declared MIME type or filename.

import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import type { NextRequest } from 'next/server';
import { json, jsonError, requireStaff } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

function detectImage(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'; // JPEG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png'; // PNG
  const riff = buf.subarray(0, 4).toString('latin1');
  const webp = buf.subarray(8, 12).toString('latin1');
  if (riff === 'RIFF' && webp === 'WEBP') return 'webp';
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) return auth.response;

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return jsonError('Expected multipart/form-data with a "file" field', 400);
    }

    const entry = form.get('file');
    if (!(entry instanceof File)) {
      return jsonError('Missing "file" field', 400);
    }
    if (entry.size > MAX_BYTES) {
      return jsonError('File too large — maximum 5MB', 400);
    }

    const buf = Buffer.from(await entry.arrayBuffer());
    const ext = detectImage(buf);
    if (!ext) {
      return jsonError('Only JPG, PNG or WebP images allowed', 400);
    }

    const filename = `${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`;
    const dir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), buf);

    return json({ url: `/uploads/${filename}` }, 201);
  } catch (error) {
    console.error('POST /api/admin/upload failed:', error);
    return jsonError('Internal server error', 500);
  }
}
