#!/usr/bin/env node
/*
 * Съёмка скриншотов для карточки игры в Студии «Пикабу Игры».
 *
 * Требования площадки: 1280x720 и больше, 16:9, PNG/JPG/WebP, до 10 МБ.
 * Скрипт снимает кадры в 1600x900 и складывает их в screenshots/.
 *
 * Запуск:
 *   npm i puppeteer          (один раз)
 *   node tools/screenshots.js
 *
 * Скриншоты снимаются с живой игры, поэтому путь к ней можно переопределить:
 *   GAME_URL=https://example.com/ node tools/screenshots.js
 */
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const GAME_URL = process.env.GAME_URL || 'https://jokordo56ru.github.io/yolochy-dvor/';
const OUT = path.join(__dirname, '..', 'screenshots');
const W = 1600, H = 900;

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Клик по элементу по data-атрибуту (надёжнее, чем клик по координатам). */
async function click(page, selector) {
  const ok = await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (!el) return false;
    el.click();
    return true;
  }, selector);
  if (!ok) throw new Error('Не найден элемент: ' + selector);
}

async function shot(page, name) {
  const file = path.join(OUT, name + '.png');
  await page.screenshot({ path: file });
  const size = fs.statSync(file).size;
  console.log('  ✓', name + '.png', (size / 1048576).toFixed(2) + ' МБ');
  if (size > 10 * 1024 * 1024) console.log('  ! ВНИМАНИЕ: больше 10 МБ — площадка не примет');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
           '--hide-scrollbars', '--force-color-profile=srgb', '--lang=ru'],
    protocolTimeout: 180000,
  });

  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('  ! ошибка страницы:', e.message.slice(0, 120)));

  console.log('Загружаю игру…');
  await page.goto(GAME_URL, { waitUntil: 'networkidle2', timeout: 120000 });
  await page.waitForSelector('canvas#scene', { timeout: 30000 });

  // 1. Двор ------------------------------------------------------------------
  await sleep(1200);
  // если открылся приветственный экран — закрываем его кнопкой «Начать»
  const hasStart = await page.$('[data-a="start"]');
  if (hasStart) { await click(page, '[data-a="start"]'); await sleep(2500); }
  await sleep(1500);
  await shot(page, '01-yard');

  // 2. Нарядить ёлку ---------------------------------------------------------
  await click(page, '[data-a="decor"]');
  await sleep(2200);
  await shot(page, '02-decorate');
  await click(page, '[data-a="close"]');
  await sleep(900);

  // 3. Мини-игра «Пианино-плитки» -------------------------------------------
  await click(page, '[data-a="mini"]');
  await sleep(900);
  await click(page, '[data-a="mgSel"][data-i="3"]');   // Пианино-плитки
  await sleep(900);
  await click(page, '[data-a="mgStart"][data-i="1"]'); // 1-й уровень
  await sleep(4200);                                  // плитки успевают упасть
  await shot(page, '03-minigame');

  await browser.close();
  console.log('Готово. Файлы в', OUT);
})().catch(e => { console.error('ОШИБКА:', e.message); process.exit(1); });
