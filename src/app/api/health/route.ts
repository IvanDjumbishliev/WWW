import { db } from '../../../lib/db';
import { logError } from '../../../lib/logging';

export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: 'ok' }, { headers });
  } catch (error) {
    logError('health.database_unavailable', error);
    return Response.json({ status: 'unavailable' }, { status: 503, headers });
  }
}
