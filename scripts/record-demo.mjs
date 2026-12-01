/**
 * Records the landing's product video from the real demo: a scripted walk
 * through the app (board, check-in, payment, repair, money) with a drawn
 * cursor and captions, captured frame by frame and encoded to mp4.
 *
 *   yarn build && yarn start -p 3200
 *   FFMPEG=/path/to/ffmpeg node scripts/record-demo.mjs
 *
 * Env: BASE_URL (default http://localhost:3200), E2E_CHROME (a Chrome binary),
 * FFMPEG (default `ffmpeg` on PATH), OUT_DIR (default public/video).
 * The demo is random relative to today, so every step picks things by meaning.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3200";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const OUT_DIR = resolve(process.env.OUT_DIR ?? "public/video");
const NAME = "obshaga-demo";
/** CSS viewport, drawn at 4/3 → 1920×1080 frames: the UI stays readable on a landing. */
const VIEWPORT = { width: 1440, height: 810 };
const SCALE = 4 / 3;
const FPS = 30;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cursor and caption, drawn into every page the walk opens. */
function overlay() {
  const install = () => {
    if (document.getElementById("rec-cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      #rec-cursor, #rec-ring, #rec-caption { inset: auto; margin: 0; border: 0; padding: 0; background: none; overflow: visible; }
      #rec-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 26px; height: 26px;
        transform: translate(var(--x, 720px), var(--y, 520px)); transition: transform 650ms cubic-bezier(.16,1,.3,1); }
      #rec-cursor svg { filter: drop-shadow(0 2px 3px rgb(0 0 0 / .25)); }
      #rec-ring { position: fixed; z-index: 2147483646; pointer-events: none; width: 36px; height: 36px; margin: -18px 0 0 -18px;
        border-radius: 50%; border: 2px solid #1b1a16; opacity: 0; background: none; }
      #rec-ring.on { animation: rec-ring 520ms ease-out; }
      @keyframes rec-ring { from { opacity: .55; transform: scale(.4); } to { opacity: 0; transform: scale(1.6); } }
      #rec-caption { position: fixed; left: 24px; bottom: 24px; z-index: 2147483645; pointer-events: none; transform: translateY(12px);
        opacity: 0; transition: opacity 300ms ease, transform 300ms cubic-bezier(.16,1,.3,1); display: flex; align-items: center; gap: 12px;
        padding: 12px 20px 12px 14px !important; border-radius: 14px; background: #1b1a16 !important; color: #f3efe6; font: 600 19px/1.2 var(--font-onest), system-ui, sans-serif;
        box-shadow: 0 12px 32px -8px rgb(27 26 22 / .45); white-space: nowrap; }
      #rec-caption.on { opacity: 1; transform: none; }
      #rec-caption i { display: grid; grid-template-columns: 8px 8px; gap: 3px; }
      #rec-caption i b { width: 8px; height: 11px; border-radius: 2px; background: #f3efe6; }
      #rec-caption i b:nth-child(3) { background: #1e8a5a; }`;
    document.head.append(style);
    const cursor = document.createElement("div");
    cursor.id = "rec-cursor";
    cursor.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5 20 11l-7 1.8L10 20z" fill="#1b1a16" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    const ring = document.createElement("div");
    ring.id = "rec-ring";
    const caption = document.createElement("div");
    caption.id = "rec-caption";
    caption.innerHTML = `<i><b></b><b></b><b></b><b></b></i><span></span>`;
    const layer = [caption, ring, cursor];
    for (const el of layer) el.setAttribute("popover", "manual");
    document.body.append(...layer);
    // a modal dialog opens in the top layer above them: put them back on top
    const raise = () => { for (const el of layer) { if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); } };
    raise();
    new MutationObserver(raise).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    const saved = sessionStorage.getItem("rec-pos");
    if (saved) {
      cursor.style.transition = "none";
      cursor.style.cssText += `;--x:${saved.split(",")[0]}px;--y:${saved.split(",")[1]}px`;
      requestAnimationFrame(() => { cursor.style.transition = ""; });
    }
    const text = sessionStorage.getItem("rec-caption");
    if (text) {
      caption.querySelector("span").textContent = text;
      caption.classList.add("on");
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
  else install();
}

async function caption(page, text) {
  await page.evaluate(async (t) => {
    const el = document.getElementById("rec-caption");
    sessionStorage.setItem("rec-caption", t ?? "");
    if (!el) return;
    if (el.classList.contains("on")) {
      el.classList.remove("on");
      await new Promise((r) => setTimeout(r, 320));
    }
    if (!t) return;
    el.querySelector("span").textContent = t;
    el.classList.add("on");
  }, text);
}

/** Glide the drawn cursor to the element's centre, hover it, then click with a ring. */
async function pointAt(page, locator, { click = true } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`not visible: ${locator}`);
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.evaluate(([px, py]) => {
    const c = document.getElementById("rec-cursor");
    c?.style.setProperty("--x", `${px - 4}px`);
    c?.style.setProperty("--y", `${py - 3}px`);
    sessionStorage.setItem("rec-pos", `${px - 4},${py - 3}`);
  }, [x, y]);
  await page.mouse.move(x, y, { steps: 8 });
  await wait(620);
  if (!click) return;
  await page.evaluate(([px, py]) => {
    const r = document.getElementById("rec-ring");
    if (!r) return;
    r.style.left = `${px}px`;
    r.style.top = `${py}px`;
    r.classList.remove("on");
    void r.offsetWidth;
    r.classList.add("on");
  }, [x, y]);
  await locator.click();
  await wait(350);
}

/** A sidebar link: «Шахматка» is a sub-item under «Объекты»; badges extend the others' names. */
async function menu(page, label) {
  const nav = page.getByRole("navigation", { name: "Основное меню" }).first();
  await pointAt(page, nav.getByRole("link", { name: new RegExp(`^${label}(\\W|\\d|$)`) }).first());
}

async function type(page, locator, text) {
  await pointAt(page, locator);
  await locator.pressSequentially(text, { delay: 45 });
  await wait(250);
}

async function walk(page, start) {
  // fresh demo data, opened before the recording starts
  await page.goto(`${BASE_URL}/home`);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`${BASE_URL}/demo`);
  await page.waitForURL(/\/home$/);
  await page.getByText("Занято сейчас").waitFor();
  await wait(600);
  start();

  await caption(page, "Утро: всё общежитие на одном экране");
  await wait(2100);

  await caption(page, "Шахматка — каждое место в каждой комнате");
  await menu(page, "Шахматка");
  await page.getByRole("button", { name: /^Свободно \d/ }).waitFor();
  await wait(1350);

  await caption(page, "Свободные места — одним фильтром");
  await pointAt(page, page.getByRole("button", { name: /^Свободно \d/ }));
  await wait(1000);

  await caption(page, "Заселение — пара полей");
  await pointAt(page, page.locator('button[aria-label*="свободно"]:not([aria-label*="свободно 0 "])').nth(2));
  await wait(400);
  await pointAt(page, page.getByRole("dialog").getByRole("button", { name: /^Заселить на место/ }).first());
  const form = page.getByRole("dialog", { name: /Заселить жильца|Заселение по брони/ });
  await form.waitFor();
  await type(page, form.getByLabel("Имя и фамилия"), "Ермеков Тимур");
  await type(page, form.getByLabel("Телефон (WhatsApp)"), "87015551234");
  await pointAt(page, form.locator('button[type="submit"]'));
  await page.getByText(/Заселили|Жилец заселён/).waitFor();
  await wait(1050);
  await page.keyboard.press("Escape");
  await wait(300);

  await caption(page, "Должники видны сразу — оплата в два клика");
  await menu(page, "Жильцы");
  const filter = page.getByRole("group", { name: "Фильтр" }).getByRole("button", { name: /^Долг/ });
  await filter.waitFor();
  await pointAt(page, filter);
  const row = page.locator("tbody tr").first();
  await row.waitFor();
  await wait(500);
  const name = (await row.locator("td").first().locator("span.block").first().textContent()).trim();
  await pointAt(page, row);
  const sheet = page.getByRole("dialog", { name });
  await sheet.waitFor();
  await wait(500);
  await pointAt(page, sheet.getByRole("button", { name: "Оплата", exact: true }));
  const pay = page.getByRole("dialog", { name: "Принять оплату" });
  await pay.waitFor();
  await wait(500);
  await pointAt(page, pay.getByRole("button", { name: /^Принять/ }));
  await page.getByText(/Оплата .* принята/).waitFor();
  await wait(1200);
  await page.keyboard.press("Escape");
  await wait(300);

  await caption(page, "Сломалось — квартира сразу на шахматке");
  await menu(page, "Шахматка");
  const tile = page.getByRole("button", { name: /^Квартира \d+, (мужская|женская): свободно/ }).filter({ hasNotText: "нужен ремонт" }).nth(1);
  await tile.waitFor();
  const number = (await tile.getAttribute("aria-label")).match(/^Квартира (\d+)/)[1];
  await wait(300);
  await pointAt(page, tile);
  const flat = page.getByRole("dialog", { name: `Квартира ${number}` });
  await flat.getByRole("heading", { name: "Инвентарь" }).scrollIntoViewIfNeeded();
  await wait(400);
  const state = flat.getByLabel("Шкаф: состояние").first();
  await pointAt(page, state, { click: false });
  await state.selectOption("repair");
  await wait(300);
  await type(page, flat.getByLabel("Шкаф: что случилось").first(), "Сломана дверца");
  await pointAt(page, flat.getByRole("button", { name: "Сохранить" }).first());
  await wait(700);
  await page.keyboard.press("Escape");
  await wait(300);
  await pointAt(page, page.getByRole("button", { name: /^Нужен ремонт/ }));
  await wait(1350);

  await caption(page, "Деньги за месяц — у владельца");
  await menu(page, "Деньги");
  await wait(2250);
  await caption(page, null);
  await wait(300);
}

async function main() {
  const frames = mkdtempSync(join(tmpdir(), "obshaga-rec-"));
  // Russian UI language: date inputs read дд.мм.гггг, not mm/dd/yyyy
  const browser = await chromium.launch({ executablePath: process.env.E2E_CHROME || undefined, args: ["--lang=ru-RU"],
    env: { ...process.env, LANG: "ru_RU.UTF-8", LANGUAGE: "ru" } });
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE, locale: "ru-RU", timezoneId: "Asia/Almaty", reducedMotion: "no-preference" });
  await context.addInitScript(overlay);
  const page = await context.newPage();
  // a working morning in Almaty on today's date (the demo is built around today)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(new Date());
  await page.clock.setFixedTime(new Date(`${today}T10:15:00+05:00`));

  const cdp = await context.newCDPSession(page);
  const shots = [];
  let recording = false;
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    if (recording) shots.push({ data, ts: metadata.timestamp });
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

  try {
    await walk(page, () => { recording = true; });
    recording = false;
  } finally {
    await cdp.send("Page.stopScreencast").catch(() => {});
    await browser.close();
  }

  // the screencast sends a frame only when the page changes: hold each until the next one
  const list = [];
  shots.forEach((s, i) => {
    const file = join(frames, `${String(i).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(s.data, "base64"));
    const next = shots[i + 1]?.ts ?? s.ts + 0.5;
    list.push(`file '${file}'`, `duration ${Math.max(next - s.ts, 1 / FPS).toFixed(4)}`);
  });
  list.push(list[list.length - 2]); // concat demuxer needs the last file twice
  const listFile = join(frames, "frames.txt");
  writeFileSync(listFile, list.join("\n"));

  mkdirSync(OUT_DIR, { recursive: true });
  const mp4 = join(OUT_DIR, `${NAME}.mp4`);
  const run = (args) => {
    const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(" ")}`);
  };
  run(["-f", "concat", "-safe", "0", "-i", listFile, "-vf", `fps=${FPS},scale=1920:1080:flags=lanczos,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-tune", "animation", "-movflags", "+faststart", "-an", mp4]);
  run(["-ss", "6", "-i", mp4, "-frames:v", "1", "-q:v", "7", join(OUT_DIR, `${NAME}.jpg`)]);
  rmSync(frames, { recursive: true, force: true });
  console.log(`${shots.length} frames → ${mp4}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
