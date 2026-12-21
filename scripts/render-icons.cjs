#!/usr/bin/env node
// Dev-only: renders assets/trayTemplate*.png and build/icon.png with Playwright.
// The PNGs are committed, so you don't need to run this.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');

const HAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
  <path d="M10 26 L11 6 Q18 3 25 6 L26 26 Z" fill="#000"/>
  <rect x="10" y="20" width="16" height="3.4" fill="#000" opacity="0"/>
  <path d="M10.2 19.5 h15.6 v1.6 h-15.6z" fill="#fff"/>
  <ellipse cx="18" cy="27.5" rx="15.5" ry="3.6" fill="#000"/>
</svg>`;

(async () => {
  global.window = {};
  require('./icon-art.js');
  const ring = window.CHARS.ringmaster();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const shot = async (html, w, h, file) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await page.screenshot({ path: file, omitBackground: true });
  };
  for (const [s, f] of [[18, 'trayTemplate.png'], [36, 'trayTemplate@2x.png']]) {
    await shot(HAT.replace('<svg ', `<svg width="${s}" height="${s}" `), s, s, path.join(ROOT, 'assets', f));
  }
  // App icon: crimson circus-striped badge with the Ringmaster's upper body
  const bust = ring.replace('viewBox="0 0 200 300"', 'viewBox="40 0 120 150" width="700" height="875"');
  const badge = `<div style="width:1024px;height:1024px;display:grid;place-items:center">
    <div style="position:relative;width:824px;height:824px;border-radius:186px;overflow:hidden;
      background:repeating-conic-gradient(from 0deg at 50% 115%, #b8263c 0 10deg, #9a1d31 10deg 20deg);
      box-shadow: inset 0 0 0 14px rgba(255,255,255,.18)">
      <div style="position:absolute;left:50%;top:90px;transform:translateX(-50%)">${bust}</div>
    </div></div>`;
  await shot(badge, 1024, 1024, path.join(ROOT, 'build', 'icon.png'));
  await browser.close();
  console.log('icons rendered');
})();
