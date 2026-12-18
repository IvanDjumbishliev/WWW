import { readPlayerId } from '../../../../lib/player';
import { logError } from '../../../../lib/logging';
import { pressure, PressureError } from '../../../../lib/pressure';

export const dynamic = 'force-dynamic';

const headers = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache, no-transform',
  'X-Accel-Buffering': 'no',
};

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get('code') ?? '';
  if (!/^[A-Z2-9]{6}$/.test(code)) return new Response('Invalid room code.', { status: 400 });
  let player;
  try {
    player = await readPlayerId();
  } catch (error) {
    logError('pressure.session_failed', error);
    return Response.json({ error: 'Pressure Party is temporarily unavailable.' }, { status: 503 });
  }
  if (!player) return new Response('event: unavailable\ndata: Session expired\n\n', { headers });

  const encoder = new TextEncoder();
  let interval: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  function stop() {
    closed = true;
    clearInterval(interval);
  }
  const stream = new ReadableStream({
    start(controller) {
      function safeClose() {
        if (closed) return;
        stop();
        try {
          controller.close();
        } catch {
          // The reader may already have canceled the stream.
        }
      }
      function safeEnqueue(chunk: string) {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          stop();
        }
      }
      if (request.signal.aborted) {
        safeClose();
        return;
      }
      request.signal.addEventListener('abort', safeClose, { once: true });
      let loading = false;
      let previous = '';
      let lastSent = 0;
      const update = async () => {
        if (closed || loading || (controller.desiredSize ?? 0) <= 0) return;
        loading = true;
        try {
          const state = JSON.stringify(await pressure(player, { action: 'heartbeat', code }));
          if (state !== previous) {
            safeEnqueue(`data: ${state}\n\n`);
            previous = state;
            lastSent = Date.now();
          } else if (Date.now() - lastSent >= 15_000) {
            safeEnqueue(': heartbeat\n\n');
            lastSent = Date.now();
          }
        } catch (error) {
          if (closed) return;
          if (error instanceof PressureError && [403, 404].includes(error.status)) {
            safeEnqueue('event: unavailable\ndata: Room unavailable\n\n');
          } else {
            logError('pressure.stream_interrupted', error);
          }
          safeClose();
        } finally { loading = false; }
      };
      const poll = () => { void update().catch(safeClose); };
      interval = setInterval(poll, 750);
      poll();
    },
    cancel: stop,
  });
  return new Response(stream, { headers });
}
