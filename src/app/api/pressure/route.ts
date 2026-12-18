import { z } from 'zod';
import { sameSite } from '../../../lib/auth';
import { AVATAR_IDS } from '../../../lib/avatars';
import { allowAttempt, requestAddress } from '../../../lib/rate-limit';
import { logError } from '../../../lib/logging';
import { playerId, readPlayerId } from '../../../lib/player';
import { pressure, PressureError } from '../../../lib/pressure';

const code = z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/);
const avatar = z.enum(AVATAR_IDS);
const name = z.string().trim().min(1).max(24).regex(/^[\p{L}\p{N} _.-]+$/u);
const command = z.union([
  z.object({ action: z.literal('create'), name, avatar: avatar.optional() }),
  z.object({ action: z.literal('join'), name, code, avatar: avatar.optional() }),
  z.object({ action: z.literal('avatar'), code, avatar }),
  z.object({ action: z.enum(['ready', 'start', 'heartbeat', 'rematch', 'leave']), code }),
  z.object({ action: z.literal('answer'), code, turn: z.uuid(), answer: z.string().trim().min(1).max(160) }),
]);

export async function POST(request: Request) {
  if (!sameSite(request)) return Response.json({ error: 'Forbidden.' }, { status: 403 });
  const result = command.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: 'Check your room code, display name, or avatar.' }, { status: 400 });
  try {
    const entering = result.data.action === 'create' || result.data.action === 'join';
    if (entering && !await allowAttempt('pressure-room:' + requestAddress(request.headers), 30)) {
      return Response.json({ error: 'Too many room requests. Wait a moment.' }, { status: 429 });
    }
    const player = entering ? await playerId() : await readPlayerId();
    if (!player) return Response.json({ error: 'Join this room first.' }, { status: 403 });
    if (result.data.action === 'answer' && !await allowAttempt('pressure:' + player, 60)) {
      return Response.json({ error: 'Too many answers submitted. Try again shortly.' }, { status: 429 });
    }
    return Response.json(await pressure(player, result.data));
  } catch (error) {
    if (error instanceof PressureError) return Response.json({ error: error.message }, { status: error.status });
    logError('pressure.action_failed', error);
    return Response.json({ error: 'Pressure Party is unavailable.' }, { status: 503 });
  }
}
