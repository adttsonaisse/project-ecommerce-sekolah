// Record the real SmeCart buyer flow from the demo server as 30 fps clips.
//
// Frames come from Chrome's DevTools screencast at 3× (1170×2466), so the
// app's own animations (scroll, bottom sheets, toasts) are captured as-is.
// Every tap is logged (time + position in CSS px) to taps.json so the video
// can draw a touch indicator on top.
//
// Usage (demo server on :8010, demo DB reset with reset-demo.sh):
//   DEMO_EMAIL=buyer@educart.test DEMO_PASSWORD=password node demo/record.mjs <out-dir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const APP = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(APP, 'package.json'));
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:8010';
const OUT = path.resolve(process.argv[2] ?? 'recordings');
const VIEW = { width: 390, height: 822 };
const DPR = 3;
const FPS = 30;

const HIDE = 'button[aria-label="Kritik & saran"]{display:none!important} ::-webkit-scrollbar{display:none!important}';

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable' });
const ctx = await browser.newContext({
  viewport: VIEW,
  deviceScaleFactor: DPR,
  isMobile: true,
  hasTouch: true,
  locale: 'id-ID',
  timezoneId: 'Asia/Jakarta',
});
await ctx.addInitScript((css) => {
  const add = () => {
    const s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
  };
  if (document.head) add();
  else document.addEventListener('DOMContentLoaded', add);
}, HIDE);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const sleep = (ms) => page.waitForTimeout(ms);

// ---------- recorder ----------
let rec = null;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  if (rec) rec.frames.push({ t: metadata.timestamp, data: Buffer.from(data, 'base64') });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

async function start(name) {
  rec = { name, frames: [], taps: [], t0: Date.now() / 1000 };
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: VIEW.width * DPR,
    maxHeight: VIEW.height * DPR,
    everyNthFrame: 1,
  });
  await sleep(250);
}

async function stop() {
  await sleep(150);
  await cdp.send('Page.stopScreencast');
  const { name, frames, taps, t0 } = rec;
  rec = null;
  const dir = path.join(OUT, name);
  mkdirSync(dir, { recursive: true });
  // Resample the change-driven screencast to a constant 30 fps image sequence.
  const first = frames[0].t;
  const end = frames.at(-1).t + 0.2;
  let i = 0;
  let n = 0;
  for (let t = first; t <= end; t += 1 / FPS) {
    while (i + 1 < frames.length && frames[i + 1].t <= t) i++;
    writeFileSync(path.join(dir, `f${String(n).padStart(4, '0')}.jpg`), frames[i].data);
    n++;
  }
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-framerate', String(FPS),
    '-i', path.join(dir, 'f%04d.jpg'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-preset', 'slow',
    path.join(OUT, `${name}.mp4`),
  ]);
  const shift = first - t0; // screencast clock vs. wall clock offset is ~0; keep taps on the clip clock
  writeFileSync(
    path.join(OUT, `${name}.taps.json`),
    JSON.stringify(taps.map((tp) => ({ ...tp, frame: Math.round((tp.wall - t0 - shift) * FPS) })), null, 2),
  );
  console.log(`clip ${name}: ${n} frames (${(n / FPS).toFixed(2)} s), ${taps.length} taps`);
}

/** Tap an element: log where, pause so the viewer sees the touch, then click. */
async function tap(locator, { before = 280, after = 0 } = {}) {
  await locator.waitFor();
  const box = await locator.boundingBox();
  if (rec) rec.taps.push({ wall: Date.now() / 1000, x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await sleep(before);
  await locator.click();
  if (after) await sleep(after);
}

/** Smooth programmatic scroll so the recording shows a real, eased scroll. */
async function scrollTo(y, ms = 900) {
  await page.evaluate(
    ([target, dur]) =>
      new Promise((done) => {
        const from = window.scrollY;
        const t0 = performance.now();
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur);
          window.scrollTo(0, from + (target - from) * ease(k));
          k < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [y, ms],
  );
}

async function scrollToShow(locator, offsetTop, ms) {
  const box = await locator.boundingBox();
  const y = await page.evaluate(() => window.scrollY);
  await scrollTo(Math.max(0, y + box.y - offsetTop), ms);
}

// ---------- flow ----------
await page.goto(`${BASE}/login`);
await page.fill('input[name="email"]', process.env.DEMO_EMAIL);
await page.fill('input[name="password"]', process.env.DEMO_PASSWORD);
await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login')), page.click('[data-test="login-button"]')]);

// Clip 1: browse home, quick-add Es Kopi Susu with a note, toast.
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await sleep(800);
await start('order');
await sleep(900);
const coffeeAdd = page.getByRole('button', { name: 'Tambah Es Kopi Susu ke keranjang' }).first();
await scrollToShow(page.getByText('Populer di semua outlet').first(), 90, 1100);
await sleep(500);
await tap(coffeeAdd);
await page.getByRole('button', { name: /^Tambah · Rp/ }).waitFor();
await sleep(700);
await tap(page.getByRole('textbox').first(), { before: 200 });
await page.keyboard.type('Es-nya dikit aja ya', { delay: 55 });
await sleep(350);
await tap(page.getByRole('button', { name: 'Tambah jumlah' }));
await sleep(500);
await tap(page.getByRole('button', { name: /^Tambah · Rp/ }));
await page.getByText('Produk ditambahkan ke keranjang').first().waitFor();
await sleep(1600);
await stop();

// Clip 2: cart → checkout → choose delivery to class → confirm sheet → place order.
await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
await sleep(800);
await start('checkout');
await sleep(1100);
await tap(page.getByRole('button', { name: /Lanjut checkout/ }).or(page.getByRole('link', { name: /Lanjut checkout/ })).first());
await page.waitForURL(/checkout/);
await page.waitForLoadState('networkidle');
await sleep(700);
await scrollToShow(page.getByText('Metode pengambilan').first(), 150, 1000);
await sleep(400);
await tap(page.getByText('Diantar di area sekolah').first());
await sleep(400);
const where = page.getByPlaceholder(/Contoh: ruang piket/);
await scrollToShow(where, 260, 450);
await tap(where, { before: 200 });
await page.keyboard.type('Kelas XI RPL 2, lantai 2', { delay: 50 });
await sleep(400);
await tap(page.getByRole('button', { name: 'Buat Pesanan' }));
await page.getByRole('button', { name: 'Buat pesanan', exact: true }).waitFor();
await sleep(1700);
await tap(page.getByRole('button', { name: 'Buat pesanan', exact: true }), { after: 250 });
await stop();

// Clip 3 + 4: order tracking, before and after the outlets mark it ready.
await page.waitForURL(/orders\/\d+/);
await page.goto(`${BASE}/orders`, { waitUntil: 'networkidle' });
await sleep(1200);
await start('tracking-preparing');
await sleep(1500);
await stop();
execFileSync('php', ['artisan', 'tinker', '--execute', "App\\Models\\OrderItem::query()->update(['status' => 'sent']);"], {
  cwd: APP,
  stdio: 'ignore',
});
await page.reload({ waitUntil: 'networkidle' });
await sleep(1200);
await start('tracking-ready');
await sleep(1500);
await stop();

await browser.close();
