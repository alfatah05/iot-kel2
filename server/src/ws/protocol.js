import { z } from 'zod';

export const PROTOCOL_VERSION = 1;

/** Kode penutupan khusus (lihat docs/PROTOCOL.md). */
export const CloseCode = {
  UNAUTHORIZED: 4001,
  PROTOCOL: 4002,
  RATE_LIMIT: 4008,
  REPLACED: 4009,
};

export const helloSchema = z.object({
  t: z.literal('hello'),
  v: z.number().int().optional(),
  fw: z.string().max(32).optional(),
  devs: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        type: z.string().max(32).optional(),
      }),
    )
    .max(32)
    .optional(),
});

export function parseJsonMessage(raw) {
  if (typeof raw !== 'string') return { ok: false, err: 'not_text' };
  if (raw.length > 4096) return { ok: false, err: 'too_large' };
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, err: 'invalid_json' };
  }
}
