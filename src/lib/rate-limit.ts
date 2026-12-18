import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { db } from './db';

export function requestAddress(headers: Headers | Record<string, unknown>) {
  if (process.env.PRESSURE_TRUST_PROXY !== '1') return 'direct';
  const address = headers instanceof Headers ? headers.get('x-real-ip') : headers['x-real-ip'];
  return typeof address === 'string' && isIP(address) ? address : 'direct';
}

export async function allowAttempt(key: string, limit = 8) {
  const digest = createHash('sha256').update(key).digest('hex');
  const stored = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateBucket" ("key", "window", "count")
    VALUES (${digest}, date_trunc('minute', CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), 1)
    ON CONFLICT ("key", "window") DO UPDATE SET "count" = "RateBucket"."count" + 1
    WHERE "RateBucket"."count" < ${limit}
    RETURNING "count"
  `;
  return stored.length === 1;
}
