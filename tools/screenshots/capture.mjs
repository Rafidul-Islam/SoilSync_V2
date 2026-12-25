/**
 * SoilSync Demo Screenshot Capture
 *
 * Captures the full demo path as described in NEXT_AGENT_PROMPT.md §10:
 *   1. Language gate → choose English
 *   2. Field tab — select Tanore
 *   3. Answer field-reality checks: low / dry / shallow-tube
 *   4. Plot Twin card visible — full view
 *   5. "Why this?" drawer open — prior / adjustments / posterior
 *   6. Switch to Bangla — all labels translated
 *   7. Explore tab
 *   8. Rotations tab
 *   9. Brief tab
 *  10. Guide tab
 *
 * Usage:
 *   BASE_URL=http://localhost:3099 node capture.mjs
 *
 * Outputs PNGs into ./out/
 */

import puppeteer from 'puppeteer';
import { mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT_DIR || join(__dirname, 'out');
mkdirSync(OUT, { recursive: true });

const BASE = process.env.BASE_URL || 'http://localhost:3099';
const VIEWPORT = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844 };

let seq = 0;
async function shot(page, name) {
  seq++;
  const file = join(OUT, `${String(seq).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`  ✓ ${file}`);
  return file;
}

async function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function main() {
  console.log(`\nSoilSync demo capture → ${OUT}\nBase URL: ${BASE}\n`);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-web-security',
      '--allow-running-insecure-content',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport(VIEWPORT);

  // Log browser console for debugging
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('  [browser error]', msg.text().slice(0, 120));
  });
  page.on('pageerror', err => console.log('  [page error]', err.message.slice(0, 120)));

  // ── 1. Language gate ───────────────────────────────────────────────────
  console.log('1. Language gate');
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 30000 });
  await wait(600);
  await shot(page, 'language-gate');

  // Choose English
  const buttons = await page.$$('button');
  for (const btn of buttons) {
    const txt = await btn.evaluate(el => el.textContent?.trim() ?? '');
    if (/english/i.test(txt)) {
      await btn.click();
      break;
    }
  }
  await wait(800);

  // ── Pre-seed localStorage with Tanore + filled checks, then reload ──────
  // This bypasses the need to drive React state from outside.
  await page.evaluate(() => {
    const workspace = {
      fieldId: 'tanore',
      acre: 1.25,
      boundary: [],
      boundarySource: 'sample',
      priorities: { water: 85, soil: 75, erosion: 70, nitrogen: 65, forage: 35, income: 55 },
      constraints: { irrigation: 'limited', equipment: ['seed-drill','sprayer','thresher','shallow-pump'], marketAccess: 'district' },
      scenario: { rainfallDeltaPct: 0, tempDeltaC: 0 },
      farmerName: '',
      farmerPhone: '',
      checks: {},
      realityChecks: {
        elevationPosition: 'low',
        moistureFeel: 'dry',
        waterSource: 'shallow-tube',
      },
    };
    localStorage.setItem('soilsync-workspace-v2', JSON.stringify(workspace));
    localStorage.setItem('cropwise-lang', 'en');
  });

  // Reload so the app picks up the pre-seeded state
  await page.reload({ waitUntil: 'networkidle0' });
  await wait(800);
  await shot(page, 'field-tab-initial');

  // ── 2. Field tab — Tanore pre-selected ─────────────────────────────────
  console.log('2. Tanore field (pre-selected via localStorage)');
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'tanore-selected');

  // ── 3. Field Reality Checks (pre-filled) ────────────────────────────────
  console.log('3. Field Reality Checks');
  await page.evaluate(() => {
    const el = document.querySelector('fieldset');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  await wait(500);
  await shot(page, 'reality-checks-empty'); // actually filled, label for context

  // Helper stub — no longer needed (checks pre-seeded via localStorage)
  async function selectRadio(_value) { /* no-op */ }

  // Show the checks in their filled state
  await page.evaluate(() => {
    const fieldsets = Array.from(document.querySelectorAll('fieldset'));
    if (fieldsets[0]) fieldsets[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  await wait(400);
  await shot(page, 'reality-checks-filled');

  // ── 4. Wait for Plot Twin card ───────────────────────────────────────────
  console.log('4. Plot Twin card');
  // Checks are pre-seeded so the useEffect fires on mount.
  // With sample fallback it completes in <2s; allow up to 25s for a live fetch.
  await wait(2500);
  try {
    await page.waitForFunction(
      () => document.body.innerText.includes('PLOT TWIN · MODELED STATE'),
      { timeout: 25000 }
    );
    console.log('  Plot Twin found!');
  } catch {
    console.log('  (Plot Twin text not found — screenshotting anyway)');
  }
  await wait(800);

  // Scroll to Plot Twin card
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'));
    const el = els.find(e => e.textContent?.trim() === 'PLOT TWIN · MODELED STATE');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await wait(500);
  await shot(page, 'plot-twin-card');

  // Full-page shot of field tab with Plot Twin — scroll up slightly to show card header
  await shot(page, 'field-tab-with-plot-twin');

  // ── 5. Source chips row ─────────────────────────────────────────────────
  console.log('5. Source status chips');
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('div'));
    const el = els.find(e => /climate:/i.test(e.textContent ?? '') && e.textContent?.includes('forecast:') && e.children.length > 3 && e.children.length < 15);
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await wait(400);
  await shot(page, 'source-status-chips');

  // ── 6. Open "Why this?" drawer ──────────────────────────────────────────
  console.log('6. Why this? drawer');

  // First scroll to Plot Twin card
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'));
    const el = els.find(e => e.textContent?.trim() === 'PLOT TWIN · MODELED STATE');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await wait(400);

  // Open the details/summary
  await page.evaluate(() => {
    const summaries = Array.from(document.querySelectorAll('summary'));
    const s = summaries.find(el => /why this/i.test(el.textContent ?? ''));
    if (s) {
      s.scrollIntoView({ behavior: 'instant', block: 'center' });
      s.click();
    }
  });
  await wait(700);

  // Scroll the summary into view so it's visible at top
  await page.evaluate(() => {
    const summaries = Array.from(document.querySelectorAll('summary'));
    const s = summaries.find(el => /why this/i.test(el.textContent ?? ''));
    if (s) s.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await wait(300);
  await shot(page, 'why-this-drawer-open');

  // Scroll to "Prior (coarse grid)" heading inside the drawer
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('p, div, span'));
    const el = els.find(e => /prior.*coarse/i.test(e.textContent ?? '') && e.children.length < 3);
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await wait(300);
  await shot(page, 'prior-adjustments-posterior');

  // Scroll to Evidence section
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('p'));
    const el = els.find(e => e.textContent?.trim() === 'Evidence');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await wait(300);
  await shot(page, 'evidence-cards');

  // ── 7. Switch to Bangla ─────────────────────────────────────────────────
  console.log('7. Bangla language switch');
  // The header language toggle button contains 'অ আ' or 'EN'/'BN' text
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    // Try aria-label first, then text content patterns
    const btn =
      btns.find(b => /toggle.*lang|switch.*lang|language/i.test(b.getAttribute('aria-label') ?? '')) ||
      btns.find(b => /বাং/.test(b.textContent ?? ''));
    if (btn) btn.click();
    else console.warn('lang toggle not found');
  });
  await wait(900);

  // Scroll to Plot Twin card in Bangla
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'));
    const el = els.find(e => e.textContent?.trim() === 'PLOT TWIN · MODELED STATE' || e.textContent?.includes('প্লট টুইন'));
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await wait(400);
  await shot(page, 'bangla-plot-twin');

  // Reality checks in Bangla
  await page.evaluate(() => {
    const fieldsets = Array.from(document.querySelectorAll('fieldset'));
    if (fieldsets[0]) fieldsets[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  await wait(300);
  await shot(page, 'bangla-reality-checks');

  // ── 8. Explore tab ─────────────────────────────────────────────────────
  console.log('8. Explore tab');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent?.trim() === 'Explore');
    btn?.click();
  });
  await wait(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'explore-tab');

  // ── 9. Rotations tab ────────────────────────────────────────────────────
  console.log('9. Rotations tab');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent?.trim() === 'Rotations');
    btn?.click();
  });
  await wait(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'rotations-tab');

  // ── 10. Brief tab ───────────────────────────────────────────────────────
  console.log('10. Brief tab');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent?.trim() === 'Brief');
    btn?.click();
  });
  await wait(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'brief-tab');

  // ── 11. Guide tab ───────────────────────────────────────────────────────
  console.log('11. Guide tab');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent?.trim() === 'Guide');
    btn?.click();
  });
  await wait(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'guide-tab');

  // ── 12. Mobile viewport — Field tab + Plot Twin ─────────────────────────
  console.log('12. Mobile viewport');
  await page.setViewport(MOBILE);
  // Go back to Field tab
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent?.trim() === 'Guide') // we're on guide — click Field
      || btns.find(b => /Field|জমি/.test(b.textContent ?? ''));
    // Find the Field tab button specifically
    const fieldBtn = btns.find(b => b.textContent?.trim() === 'Field');
    fieldBtn?.click();
  });
  await wait(1000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  await shot(page, 'mobile-field-tab');

  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*'));
    const el = els.find(e => e.textContent?.includes('PLOT TWIN') || e.textContent?.includes('প্লট টুইন'));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  await wait(500);
  await shot(page, 'mobile-plot-twin');

  await browser.close();

  console.log(`\n✅  ${seq} screenshots saved to ${OUT}/\n`);
  console.log('Files:');
  const { readdirSync } = await import('fs');
  readdirSync(OUT).sort().forEach(f => console.log(`  ${OUT}/${f}`));
}

main().catch(err => {
  console.error('\n❌ Capture failed:', err.message);
  process.exit(1);
});
