import { test, expect, type BrowserContext } from '@playwright/test';
import type { Command, PlayerView, RoomView } from '../../src/lib/pressure';

test('entry studio, emblem selection and responsive layout', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByText('Pressure Party', { exact: false }).first()).toBeVisible();
    const soundButton = page.getByRole('button', { name: 'Mute game audio' });
    await expect(soundButton).toBeVisible();
    await expect(soundButton).toHaveAttribute('aria-pressed', 'false');
    await soundButton.click();
    const unmuteButton = page.getByRole('button', { name: 'Unmute game audio' });
    await expect(unmuteButton).toBeVisible();
    await expect(unmuteButton).toHaveAttribute('aria-pressed', 'true');
    await unmuteButton.click();
    await expect(page.getByRole('button', { name: 'Mute game audio' })).toHaveAttribute('aria-pressed', 'false');

    const picker = page.getByRole('radiogroup', { name: 'Choose your callsign emblem' });
    await expect(picker.getByRole('radio')).toHaveCount(8);
    await picker.getByRole('radio', { name: /^Forge/ }).click();
    await expect(picker.getByRole('radio', { name: /^Forge/ })).toHaveAttribute('aria-checked', 'true');
    await expect(picker.getByRole('radio', { name: /^Volt/ })).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.locator('body').innerText()).not.toMatch(/Kalmarion|AbyssIQ|\bPip\b/i);
  }
});

test('invite link pre-fills the join form', async ({ page }) => {
  await page.goto('/?room=ABC234');
  await expect(page.getByLabel('6-Character Room Code')).toHaveValue('ABC234');
  await expect(page.getByText('INVITE LINK DETECTED')).toBeVisible();
});

test('two players create, join, ready, start and pass the core', async ({ browser }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  const players: PlayerView[] = [];
  let revision = 0;
  let phase: RoomView['phase'] = 'lobby';
  let holder = 0;
  let passes = 0;
  const view = (self: number): RoomView => ({
    code: 'ABC234', revision, phase, host: self === 0,
    players: players.map((player, index) => ({ ...player, you: index === self, holding: phase === 'match' && index === holder })),
    prompt: phase === 'match' ? 'Name a country' : '', category: 'Geography', answerCount: 2,
    used: passes ? ['Italy'] : [], event: passes ? 'Host passed the pressure with Italy.' : '',
    yourTurn: phase === 'match' && self === holder, turn: phase === 'match' ? `turn-${passes}` : undefined,
    passCount: passes, matchPasses: passes, lastAction: null,
  });
  async function setup(context: BrowserContext, self: number) {
    await context.addInitScript(() => {
      class FakeEventSource {
        static readonly CONNECTING = 0;
        static readonly OPEN = 1;
        static readonly CLOSED = 2;
        readyState = 1;
        onopen: (() => void) | null = null;
        onmessage: ((event: MessageEvent) => void) | null = null;
        onerror: (() => void) | null = null;
        private timer: ReturnType<typeof setInterval>;
        constructor() {
          this.timer = setInterval(() => {
            fetch('/mock-pressure-state').then((response) => response.json()).then((data) => {
              if (data) this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
            }).catch(() => this.onerror?.());
          }, 150);
        }
        addEventListener() {}
        close() {
          this.readyState = FakeEventSource.CLOSED;
          clearInterval(this.timer);
        }
      }
      Object.defineProperty(window, 'EventSource', { value: FakeEventSource });
    });
    await context.route('**/mock-pressure-state', (route) => route.fulfill({ json: players[self] ? view(self) : null }));
    await context.route('**/api/pressure', async (route) => {
      const command = route.request().postDataJSON() as Command;
      if (command.action === 'create' || command.action === 'join') {
        players[self] = { id: self, name: command.name, avatar: command.avatar ?? 'volt', isHost: self === 0, ready: false, lives: 3, meter: 0, online: true, you: true, holding: false, winner: false };
        revision++;
      } else if (command.action === 'avatar') {
        players[self].avatar = command.avatar;
        revision++;
      } else if (command.action === 'ready') {
        players[self].ready = !players[self].ready;
        revision++;
      } else if (command.action === 'start') {
        phase = 'match';
        revision++;
      } else if (command.action === 'answer') {
        expect(command.turn).toBe('turn-0');
        expect(self).toBe(holder);
        if (command.answer !== 'Italy') {
          await route.fulfill({ status: 409, json: { error: 'That answer was not recognized.' } });
          return;
        }
        passes++;
        holder = 1;
        revision++;
      }
      await route.fulfill({ json: view(self) });
    });
  }
  try {
    await Promise.all(contexts.map(setup));
    const [host, guest] = await Promise.all(contexts.map((context) => context.newPage()));
    await host.goto('/');
    await host.getByLabel('Display Name').fill('Host');
    await host.getByRole('button', { name: 'Create Chamber' }).click();
    await expect(host.getByRole('button', { name: 'Copy room code' })).toBeVisible();
    await host.getByRole('button', { name: 'Copy room code' }).click();
    await guest.goto('/?room=ABC234');
    await guest.getByLabel('Display Name').fill('Guest');
    await guest.getByRole('button', { name: 'Join Chamber' }).click();
    await expect(host.getByText('Guest', { exact: true })).toBeVisible();
    await expect.poll(() => new URL(guest.url()).searchParams.get('room')).toBeNull();

    // Refreshing with the invite query param still present recovers the active room cleanly.
    await guest.goto('/?room=ABC234');
    await expect(guest.getByRole('heading', { name: 'Chamber ABC234' })).toBeVisible();
    await expect.poll(() => new URL(guest.url()).searchParams.get('room')).toBeNull();

    const picker = guest.getByRole('radiogroup', { name: 'Change your callsign emblem' });
    await picker.getByRole('radio', { name: /^Nova/ }).click();
    await expect(picker.getByRole('radio', { name: /^Nova/ })).toHaveAttribute('aria-checked', 'true');
    await host.getByRole('button', { name: 'Ready Up' }).click();
    await guest.getByRole('button', { name: 'Ready Up' }).click();
    await expect(host.getByRole('button', { name: 'Start Match' })).toBeEnabled();
    await host.getByRole('button', { name: 'Start Match' }).click();

    // Rejected answer keeps #party-answer mounted (same DOM node) and focused.
    const answerInput = host.getByLabel('Your Answer — Exact Unused Match');
    await expect(answerInput).toBeVisible();
    await host.evaluate(() => {
      (window as unknown as Record<string, unknown>).__answerInputEl = document.getElementById('party-answer');
    });
    await answerInput.fill('Atlantis');
    await host.getByRole('button', { name: 'Pass Pressure' }).click();
    await expect(host.getByRole('alert').filter({ hasText: 'That answer was not recognized.' })).toBeVisible();
    await expect(answerInput).toBeFocused();
    const sameInputNode = await host.evaluate(() => {
      const el = document.getElementById('party-answer');
      return el !== null && el === (window as unknown as Record<string, unknown>).__answerInputEl;
    });
    expect(sameInputNode).toBe(true);

    await answerInput.fill('Italy');
    await host.getByRole('button', { name: 'Pass Pressure' }).click();
    await expect(guest.getByLabel('Your Answer — Exact Unused Match')).toBeVisible();
    await expect(guest.getByRole('list', { name: 'Already used answers' })).toContainText('Italy');
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
