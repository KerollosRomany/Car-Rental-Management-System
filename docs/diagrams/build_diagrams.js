// Builds the Wayfare system design diagrams: SVG, PNG, one PDF, and editable
// draw.io files and links. The numbers 1 to 7 follow the course activity.
// Run: node docs/diagrams/build_diagrams.js
// Needs Chrome or Edge for the PNG and PDF files. No packages to install.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const drawio = require('./drawio');
const { FONT, INK, esc } = require('./svg');
const usecases = require('./usecases');
const { contextDiagram, processAccounts, processRentals, processAdministration } = require('./behaviour');
const { associationSheets, modelSheets, classCount } = require('./classes');

const OUT = __dirname;

// [file, title, make]
const diagrams = () => [
  ['1-use-case-diagram', '1. Use case diagram: all use cases', usecases.useCaseDiagram],
  ...usecases.useCaseSheets(),
  ['4-context-diagram', '4. Context diagram', contextDiagram],
  ['5a-process-accounts', '5. Process model: accounts and license verification', processAccounts],
  ['5b-process-rentals', '5. Process model: a rental from search to return', processRentals],
  ['5c-process-administration', '5. Process model: fleet, payments, dashboard and profile', processAdministration],
  ...associationSheets(),
  ...modelSheets(),
];

function findBrowser() {
  const found = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('Chrome or Edge not found. Set CHROME_PATH.');
  return found;
}

// Minimal DevTools client: one headless page used for screenshots and the PDF.
async function openBrowser(profileDir) {
  const child = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('Browser did not start')), 30000);
    child.stderr.on('data', (chunk) => {
      log += chunk;
      const m = log.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    child.on('error', reject);
  });
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const waiting = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (waiting.has(msg.method)) {
      waiting.get(msg.method)();
      waiting.delete(msg.method);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  await page('Page.enable');
  return {
    page,
    async goto(file) {
      const loaded = new Promise((resolve) => waiting.set('Page.loadEventFired', resolve));
      await page('Page.navigate', { url: pathToFileURL(file).href });
      await loaded;
    },
    async close() {
      const gone = new Promise((resolve) => child.once('exit', resolve));
      await send('Browser.close').catch(() => {});
      await gone;
    },
  };
}

async function main() {
  const built = diagrams().map(([file, title, make]) => {
    const svg = make();
    fs.writeFileSync(path.join(OUT, `${file}.svg`), svg.toString());
    return { file, title, w: svg.w, h: svg.h, page: svg.d.page(file, title, svg.w, svg.h) };
  });

  // Editable draw.io file (one tab per diagram) and a page of links that open them.
  const all = drawio.mxfile(built.map((d) => d.page));
  fs.writeFileSync(path.join(OUT, 'Wayfare-Diagrams.drawio'), all);
  fs.writeFileSync(path.join(OUT, 'Wayfare-drawio-links.html'), drawio.linksPage([
    { title: 'All diagrams (one tab each)', url: drawio.link('Wayfare-Diagrams.drawio', all) },
    ...built.map((d) => ({ title: d.title, url: drawio.link(`${d.file}.drawio`, drawio.mxfile([d.page])) })),
  ]));

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfare-diagrams-'));
  const browser = await openBrowser(path.join(work, 'profile'));
  try {
    for (const d of built) {
      await browser.page('Emulation.setDeviceMetricsOverride', { width: d.w, height: d.h, deviceScaleFactor: 2, mobile: false });
      await browser.goto(path.join(OUT, `${d.file}.svg`));
      const shot = await browser.page('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: d.w, height: d.h, scale: 1 } });
      fs.writeFileSync(path.join(OUT, `${d.file}.png`), Buffer.from(shot.data, 'base64'));
    }

    const sections = built.map((d) => {
      const kind = d.w > d.h ? 'land' : 'port';
      return `<section class="${kind}"><h1>${esc(d.title)}</h1><img src="${pathToFileURL(path.join(OUT, `${d.file}.svg`)).href}" alt=""></section>`;
    });
    const at = built.findIndex((d) => d.file.startsWith('4-'));
    sections.splice(at, 0, `<section class="tables"><h1>3. Tabular description of the use cases</h1>${usecases.tables()}</section>`);
    const html = `<!DOCTYPE html><meta charset="utf-8"><title>Wayfare diagrams</title><style>
      @page land { size: A4 landscape; margin: 12mm; }
      @page port { size: A4 portrait; margin: 12mm; }
      body { margin: 0; font-family: ${FONT}; color: ${INK}; }
      section { break-after: page; } section:last-child { break-after: auto; }
      .land { page: land; } .port { page: port; } .tables { page: port; }
      h1 { font-size: 14pt; margin: 0 0 4mm; }
      img { display: block; object-fit: contain; object-position: top center; }
      .land img { width: 272mm; height: 170mm; } .port img { width: 185mm; height: 255mm; }
    ${usecases.tableStyle}
    </style>${sections.join('\n')}`;
    const htmlFile = path.join(work, 'diagrams.html');
    fs.writeFileSync(htmlFile, html);
    await browser.page('Emulation.clearDeviceMetricsOverride');
    await browser.goto(htmlFile);
    const pdf = await browser.page('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    fs.writeFileSync(path.join(OUT, 'Wayfare-Diagrams.pdf'), Buffer.from(pdf.data, 'base64'));
  } finally {
    await browser.close();
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
  built.forEach((d) => console.log(`${d.file}  ${d.w}x${d.h}`));
  console.log(`${usecases.count} use cases, ${classCount} classes`);
}

main().catch((error) => { console.error(error); process.exit(1); });
