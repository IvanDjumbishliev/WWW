import { cookies } from 'next/headers';
import { db } from './db';

const GUEST = 'pressure-party-guest';

async function existingGuest() {
  const id = (await cookies()).get(GUEST)?.value;
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const player = await db.player.findUnique({ where: { id }, select: { id: true } });
  return player ? player.id : null;
}

export async function readPlayerId() {
  return existingGuest();
}

export async function playerId() {
  return await readPlayerId() ?? newGuest();
}

async function newGuest() {
  const guest = await db.player.create({ data: {} });
  (await cookies()).set(GUEST, guest.id, {
    httpOnly: true,
    secure: process.env.PRESSURE_HTTPS === '1',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return guest.id;
}
