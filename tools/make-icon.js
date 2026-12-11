// tools/make-icon.js: draws the app icon (the arc reactor) and saves it as
//   build/icon.ico  the Windows icon (exe, desktop shortcut, taskbar)
//   build/icon.png  a big copy, for anything that wants a PNG
//
// It uses the real reactor drawing code from renderer/reactor.js, so the
// icon always matches the one in the app. Run it with:
//   npm run icon
// You only need to run it again if you change how the reactor looks.
//
// How: Electron opens an invisible window, draws the reactor at each icon
// size, and sends the pictures back here as PNG files. An .ico file is just
// several PNGs in a row with a small table of contents in front.

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'build');

// Windows picks the closest size for each place it shows the icon.
// Small sizes use the reactor's simpler "mini" look so they stay readable.
const SIZES = [
  { size: 16, detail: 'mini' },
  { size: 24, detail: 'mini' },
  { size: 32, detail: 'mini' },
  { size: 48, detail: 'mini' },
  { size: 64, detail: 'full' },
  { size: 128, detail: 'full' },
  { size: 256, detail: 'full' },
];

// This runs inside the invisible window. It returns one PNG (as base64
// text) per size.
function drawInPage(sizes) {
  return sizes.map(({ size, detail }) => {
    // 1. Draw the reactor, fully lit, with its white-hot boot core.
    const glow = document.createElement('canvas');
    glow.style.width = glow.style.height = `${size}px`;
    document.body.appendChild(glow);
    const r = new Reactor(glow, detail);
    glow.width = glow.height = size; // exact pixels, whatever the screen scale
    r.ctx.setTransform(1, 0, 0, 1, 0, 0);
    r.w = r.h = r.size = size;
    r.power = 1;
    r.ticks = 1;
    r.hub = 0;
    r.angle = 0.6; // a nice spot in the rotation for the arcs
    r.draw(0);

    // 2. Put it on a dark round badge, so it shows up on light wallpapers too.
    const out = document.createElement('canvas');
    out.width = out.height = size;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#04080c';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(glow, 0, 0);
    glow.remove();
    return out.toDataURL('image/png').split(',')[1];
  });
}

// Pack PNGs into one .ico file.
//   6 bytes   header: 0, 1 (= icon), how many pictures
//  16 bytes   per picture: width, height, ..., byte size, where it starts
//  then the PNG files themselves
function toIco(pngs, sizes) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map((png, i) => {
    const e = Buffer.alloc(16);
    const s = sizes[i] >= 256 ? 0 : sizes[i]; // 0 means 256
    e.writeUInt8(s, 0);           // width
    e.writeUInt8(s, 1);           // height
    e.writeUInt8(0, 2);           // colour palette (none)
    e.writeUInt8(0, 3);           // reserved
    e.writeUInt16LE(1, 4);        // colour planes
    e.writeUInt16LE(32, 6);       // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 300, height: 300 });
  await win.loadURL('about:blank');
  const reactorCode = fs.readFileSync(path.join(ROOT, 'renderer', 'reactor.js'), 'utf8');
  // Draw the 256 one twice as big too (512) for icon.png.
  const all = [...SIZES, { size: 512, detail: 'full' }];
  const base64 = await win.webContents.executeJavaScript(
    `${reactorCode}\n(${drawInPage.toString()})(${JSON.stringify(all)})`
  );
  const pngs = base64.map((b) => Buffer.from(b, 'base64'));

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'icon.ico'), toIco(pngs.slice(0, SIZES.length), SIZES.map((s) => s.size)));
  fs.writeFileSync(path.join(OUT, 'icon.png'), pngs[pngs.length - 1]);
  console.log('Saved build/icon.ico and build/icon.png');
  app.quit();
});
