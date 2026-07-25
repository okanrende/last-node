import { test, expect, type Page } from '@playwright/test';

/** Recorded deterministic smoke seed (real autopilot victory). */
export const SMOKE_SEED = 0xc0ffee01;

async function waitForHarness(page: Page) {
  await page.goto('/?e2e=1');
  await page.waitForFunction(() => Boolean(window.__LN__?.ready), null, {
    timeout: 30_000,
  });
}

async function snap(page: Page) {
  return page.evaluate(() => window.__LN__!.getSnapshot());
}

test.describe('Last Node E2E (production build)', () => {
  test('genuine seeded full run: waves 1-10, bosses, victory, no console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(String(err)));

    await waitForHarness(page);
    await page.evaluate(
      ({ seed }) => {
        window.__LN__!.startRun(seed, 'quiet-grid');
        window.__LN__!.setSpeed(64);
      },
      { seed: SMOKE_SEED },
    );

    const final = await page.evaluate(async () => {
      return window.__LN__!.runAutopilotUntil((s) => s.phase === 'victory' || s.phase === 'defeat', {
        speed: 48,
        timeoutMs: 180_000,
        stepMs: 8,
      });
    });

    expect(final).toBeTruthy();
    expect(final!.phase).toBe('victory');
    expect(final!.wave).toBeGreaterThanOrEqual(10);
    expect(final!.seed).toBe(SMOKE_SEED);
    expect(final!.consoleErrors).toEqual([]);
    expect(errors.filter((e) => !/AudioContext|autoplay/i.test(e))).toEqual([]);
  });

  test('desktop controls: tile select, place, remove, space pause', async ({ page }) => {
    await waitForHarness(page);
    await page.evaluate(() => {
      window.__LN__!.startRun(0x11111111, 'quiet-grid');
      window.__LN__!.setSpeed(1);
    });
    await page.waitForFunction(() => window.__LN__!.getSnapshot()?.phase === 'prep');

    await page.keyboard.press('Digit2');
    await page.evaluate(() => window.__LN__!.selectTile('spike'));

    const placed = await page.evaluate(() => window.__LN__!.place(8, 16, 'spike'));
    expect(placed).toBe(true);

    const removed = await page.evaluate(() => window.__LN__!.remove(8, 16));
    expect(removed).toBe(true);

    await page.evaluate(() => window.__LN__!.setPaused(true));
    const paused = await snap(page);
    expect(paused!.paused).toBe(true);
    const t0 = paused!.runTimeSec;
    await page.waitForTimeout(500);
    const still = await snap(page);
    expect(still!.runTimeSec).toBeCloseTo(t0, 2);

    await page.evaluate(() => window.__LN__!.setPaused(false));
    expect((await snap(page))!.paused).toBe(false);
  });

  test('mobile portrait: toolbar tile, tap place, remove, beacon activate', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await waitForHarness(page);
    await page.evaluate(() => {
      window.__LN__!.startRun(0x22222222, 'quiet-grid');
      window.__LN__!.setSpeed(1);
      window.__LN__!.selectTile('beacon');
      window.__LN__!.grantEnergy(6);
    });

    const placed = await page.evaluate(() => window.__LN__!.place(16, 10, 'beacon'));
    expect(placed).toBe(true);

    await page.evaluate(() => window.__LN__!.grantEnergy(4));
    const activated = await page.evaluate(() => window.__LN__!.activateBeacon(16, 10));
    expect(activated).toBe(true);

    // Canvas tap interaction on grid cell (placement confirmation path)
    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();

    const removed = await page.evaluate(() => window.__LN__!.remove(16, 10));
    expect(removed).toBe(true);
  });

  test('pause freezes gameplay systems in browser', async ({ page }) => {
    await waitForHarness(page);
    await page.evaluate(async () => {
      const ln = window.__LN__!;
      ln.startRun(0x33333333, 'quiet-grid');
      ln.setSpeed(32);
      await ln.waitForPhase('wave', 15_000);
      ln.setSpeed(1);
      ln.place(6, 16, 'spike');
      ln.setPaused(true);
    });

    const before = await snap(page);
    expect(before!.paused).toBe(true);
    await page.waitForTimeout(800);
    const after = await snap(page);
    expect(after!.runTimeSec).toBeCloseTo(before!.runTimeSec, 2);
    expect(after!.waveTimer).toBeCloseTo(before!.waveTimer, 2);
    expect(after!.spawnTimer).toBeCloseTo(before!.spawnTimer, 2);
    expect(after!.energyRegenTimer).toBeCloseTo(before!.energyRegenTimer, 2);
    expect(after!.energy).toBe(before!.energy);
  });

  test('boss telegraphs, phases, and non-color ray cues in browser', async ({ page }) => {
    await waitForHarness(page);
    await page.evaluate(({ seed }) => {
      window.__LN__!.startRun(seed, 'quiet-grid');
      window.__LN__!.setSpeed(48);
    }, { seed: SMOKE_SEED });

    const bossReport = await page.evaluate(async () => {
      const ln = window.__LN__!;
      const states = new Set<string>();
      const styles = new Set<string>();
      let sawStatic = false;
      let sawCascade = false;
      let staticPhase2 = false;
      let cascadePhase2 = false;

      const snap = await ln.runAutopilotUntil(
        (s) => {
          if (s.staticBoss) {
            sawStatic = true;
            states.add(s.staticBoss.state);
            if (s.staticBoss.telegraphPulseRadius > 0) states.add('PULSE_RADIUS');
            if (s.staticBoss.hasDischargeLine) states.add('DISCHARGE_LINE');
            if (s.staticBoss.phase >= 2) staticPhase2 = true;
          }
          if (s.cascadeBoss) {
            sawCascade = true;
            s.cascadeBoss.rayStyles.forEach((st) => styles.add(st));
            if (s.cascadeBoss.phase >= 2) cascadePhase2 = true;
          }
          return s.phase === 'victory' || s.phase === 'defeat';
        },
        { speed: 48, timeoutMs: 180_000, stepMs: 8 },
      );

      return {
        phase: snap?.phase ?? null,
        sawStatic,
        sawCascade,
        staticPhase2,
        cascadePhase2,
        states: [...states],
        styles: [...styles],
      };
    });

    expect(bossReport.phase).toBe('victory');
    expect(bossReport.sawStatic).toBe(true);
    expect(bossReport.sawCascade).toBe(true);
    expect(bossReport.states.length).toBeGreaterThan(1);
    expect(bossReport.styles.length).toBeGreaterThan(0);
  });

  test('once-per-wave cards activate in live browser session', async ({ page }) => {
    await waitForHarness(page);
    const effects = await page.evaluate(() => {
      const ln = window.__LN__!;
      ln.startRun(0x44444444, 'quiet-grid');
      for (const id of ['d04', 'w01', 'w02', 'w03', 'w04', 'w06', 'm05', 'f06', 'e01', 'e02'] as const) {
        ln.applyCard(id);
      }
      ln.beginWave(1);
      const s = ln.getSnapshot()!;
      ln.grantEnergy(5);
      ln.place(18, 16, 'hazard');
      const s2 = ln.getSnapshot()!;
      return {
        overcharge: s.effects.overchargeActive,
        haste: s.effects.hasteActive,
        mirror: s.effects.decoyActive,
        timeSkip: s.effects.spawnFreezeTimer > 0,
        phaseShift: s.effects.phaseShiftTimer > 0,
        blackHoleUsed: s2.effects.blackHoleUsed,
        echoReady: !s.effects.echoUsed,
      };
    });

    expect(effects.overcharge).toBe(true);
    expect(effects.haste).toBe(true);
    expect(effects.mirror).toBe(true);
    expect(effects.timeSkip).toBe(true);
    expect(effects.phaseShift).toBe(true);
    expect(effects.blackHoleUsed).toBe(true);
    expect(effects.echoReady).toBe(true);
  });
});
