// Genera los PNG de la PWA a partir de public/favicon.svg usando Playwright (Chromium).
const { chromium } = require('playwright')
const { readFileSync } = require('node:fs'); const path = require('node:path');(async () => {
const svg = readFileSync(path.join(__dirname, '../public/favicon.svg'), 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()
const jobs = [
  ['pwa-192.png', 192, 0], ['pwa-512.png', 512, 0], ['apple-touch-icon.png', 180, 0], ['pwa-512-maskable.png', 512, 0.12],
]
for (const [name, size, pad] of jobs) {
  await page.setViewportSize({ width: size, height: size })
  const inner = Math.round(size * (1 - pad * 2))
  const bg = pad ? '#4d7c6b' : 'transparent'
  await page.setContent(`<html><body style="margin:0;background:${bg};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`)
  await page.screenshot({ path: path.join(__dirname, '../public', name), omitBackground: !pad })
}
await browser.close()
console.log('Iconos generados')})()
