// Records the picture sequences of the introduction video: a tour from the sketch to the NC program.
// Run: npx electron tools/capture-tour.cjs <frameDir>
// Frames go to <frameDir>/<segment>/f####.png (1920 × 1080 on a display scaled to 150 %).
const { app, BrowserWindow, session } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'media');
const FRAMES = process.argv[2] || path.join(ROOT, 'dist', 'frames');
const ONLY = process.argv[3] || 'all'; // 'stills' | 'gif' | 'all'
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const ZOOM = +(process.argv[4] || 3);
const LANG = process.argv[5] || 'en';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/') rel = '/index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

app.whenReady().then(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const win = new BrowserWindow({ width: 1280, height: 720, useContentSize: true, show: true, backgroundColor: '#1c2025', autoHideMenuBar: true,
    webPreferences: { session: session.fromPartition('capture' + Date.now()), contextIsolation: true, backgroundThrottling: false } });
  const wc = win.webContents;
  const js = code => wc.executeJavaScript(`(async()=>{${code}})()`, true);
  const shot = async file => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (await wc.capturePage()).toPNG()); };
  const still = name => shot(path.join(OUT, name + '.png')).then(() => console.log('still', name));
  let fno = 0, segName = 'x';
  const seg = name => { segName = name; fno = 0; console.log('segment', name); };
  const frame = () => shot(path.join(FRAMES, segName, 'f' + String(fno++).padStart(4, '0') + '.png'));
  const hold = async n => { for (let i = 0; i < n; i++) await frame(); };
  const click = sel => js(`const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('missing '+${JSON.stringify(sel)}); e.click();`);
  const clickText = (sel, text) => js(`const {deText:D}=await import('/js/i18n.js'); const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>D(x).trim()===${JSON.stringify(text)}); if(!e) throw new Error('missing text '+${JSON.stringify(text)}); e.click();`);
  const workspace = ws => js(`const s=document.querySelector('#workspace'); s.value=${JSON.stringify(ws)}; s.dispatchEvent(new Event('change'));`);
  const viewRect = () => js(`const r=document.querySelector('#viewport').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};`);
  // orbit by dragging with the left button over the free middle of the view
  const orbit = async (dx, dy, steps = 1, each) => {
    const r = await viewRect(), x0 = Math.round(r.x + r.w * 0.62), y0 = Math.round(r.y + r.h * 0.55);
    wc.sendInputEvent({ type: 'mouseDown', x: x0, y: y0, button: 'left', clickCount: 1 });
    for (let i = 1; i <= steps; i++) {
      wc.sendInputEvent({ type: 'mouseMove', x: Math.round(x0 + (dx * i) / steps), y: Math.round(y0 + (dy * i) / steps), button: 'left', buttons: 1 });
      await sleep(40);
      if (each) await each();
    }
    wc.sendInputEvent({ type: 'mouseUp', x: x0 + dx, y: y0 + dy, button: 'left', clickCount: 1 });
    await sleep(60);
  };
  const seekSim = v => js(`const p=document.querySelector('#simProgress'); p.value=${v}; p.dispatchEvent(new Event('input'));`);
  // zoom with the wheel over the middle of the view (positive = closer)
  const zoom = async n => {
    const r = await viewRect(), x = Math.round(r.x + r.w * 0.5), y = Math.round(r.y + r.h * 0.5);
    for (let i = 0; i < Math.abs(n); i++) { await js(`const c=document.querySelector('#viewport canvas'); c.dispatchEvent(new WheelEvent('wheel',{deltaY:${-100 * Math.sign(n)},clientX:${x},clientY:${y},bubbles:true,cancelable:true}));`); await sleep(60); }
    await sleep(400);
  };
  // real double click on the browser row with this label
  const dblRow = async text => {
    const c = await js(`const {deText:D}=await import('/js/i18n.js'); const e=[...document.querySelectorAll('#tree *')].find(x=>!x.children.length && D(x).trim()===${JSON.stringify(text)}); if(!e) throw new Error('row'); const r=e.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2), y:Math.round(r.y+r.height/2)};`);
    for (const n of [1, 2]) { wc.sendInputEvent({ type: 'mouseDown', ...c, button: 'left', clickCount: n }); wc.sendInputEvent({ type: 'mouseUp', ...c, button: 'left', clickCount: n }); await sleep(80); }
  };
  const timeline = dir => click(`[data-tl=${dir}]`);

  wc.on('console-message', (_e, level, msg) => { if (level >= 3) console.log('page error:', msg); });
  await win.loadURL(url);
  // the pictures show the interface in this language (texts are still found by their German originals)
  await js(`localStorage.setItem('openfab.lang', ${JSON.stringify(LANG)});`);
  await win.loadURL(url);
  await sleep(6000);
  // the start page comes first: the pictures show the workspace
  const closeStart = () => js(`document.querySelector('#homeBtn.on')?.click();`);
  await closeStart();
  await sleep(500);

  const loadExample = async turning => { await click(turning ? '[data-act=example-turn]' : '[data-act=example]'); await sleep(5000); await click('[data-view=iso]'); await sleep(700); await click('[data-nav=fit]'); await sleep(700); await zoom(ZOOM); };

  const WANT = (process.argv[6] || '').split(',').filter(Boolean);
  const step = async (name, fn) => { if (WANT.length && !WANT.includes(name)) return; fs.rmSync(path.join(FRAMES, name), { recursive: true, force: true }); seg(name); try { await fn(); } catch (err) { console.log('ERROR in', name, err.message); } console.log('  frames', fno); };
  if (!WANT.length) fs.rmSync(FRAMES, { recursive: true, force: true });
  if (WANT.length) await loadExample(false);

  await step('a-design', async () => {
    await loadExample(false);
    await timeline('start');
    await sleep(1200);
    const n = await js(`return document.querySelectorAll('#tlItems .tl').length;`);
    await hold(3);
    for (let i = 0; i < n; i++) { await timeline('fwd'); await sleep(1200); await orbit(12, 0, 6, frame); }
    await hold(4);
  });
  await step('b-sketch', async () => {
    await dblRow('Skizze1');
    await sleep(2500);
    await hold(3);
    await clickText('#tools button', 'Skizze fertig');
    await sleep(2000);
  });
  await step('c-drawing', async () => {
    await clickText('button', 'Zeichnung');
    // the sheet takes a moment; ask again when it stays empty
    for (let i = 0; i < 6 && !(await js(`return !!document.querySelector('#drawingView svg')`)); i++) { await sleep(3000); if (i === 2) await js(`document.querySelector('#winDrawing .fw-close')?.click();`).then(() => sleep(500)).then(() => clickText('button', 'Zeichnung')); }
    // the drawing window as large as the program window
    await js(`const w=document.querySelector('#winDrawing'); Object.assign(w.style,{left:'8px',top:'96px',width:(innerWidth-16)+'px',height:(innerHeight-140)+'px'});`);
    await sleep(1500);
    await hold(3);
    await js(`document.querySelector('#winDrawing .fw-close')?.click();`);
    await sleep(800);
  });
  await step('d-cam', async () => {
    await click('[data-view=iso]');
    await sleep(700);
    await workspace('cam');
    await sleep(6000);
    await hold(2);
    await orbit(48, 0, 24, frame);
  });
  await step('e-sim', async () => {
    await click('[data-view=iso]');
    await sleep(700);
    await clickText('#tools button', 'Simulieren');
    await sleep(2500);
    await zoom(ZOOM + 3);
    const N = 110;
    for (let i = 0; i <= N; i++) { await seekSim(Math.round((1000 * i) / N)); await sleep(260); await frame(); }
    await hold(5);
    await click('#simClose').catch(() => {});
    await sleep(800);
  });
  await step('f-nc', async () => {
    await workspace('cam');
    await sleep(5000);
    await clickText('#tools button', 'NC-Programm');
    await sleep(3000);
    await hold(2);
    // the post dialog comes first: its main button writes the program and opens it
    await js(`const b=[...document.querySelectorAll('.post-back button')].find(x=>/primary/.test(x.className)); if (b) b.click();`);
    await sleep(6000);
    await hold(3);
    // close whatever is open
    for (let i = 0; i < 4; i++) { await js(`const m=[...document.querySelectorAll('.modal-back')].pop(); if (m) { const x=m.querySelector('.modal-head button') || [...m.querySelectorAll('button')].pop(); x && x.click(); }`); await sleep(500); }
    await js(`document.querySelectorAll('.modal-back').forEach(m => m.remove());`);
    // the window with the program is no modal one: its own close button
    const left = await js(`const b=[...document.querySelectorAll('.modal-head button')]; b.forEach(x => x.click()); return b.length;`);
    console.log('  nc windows', left);
    await sleep(500);
  });
  await step('g-turn', async () => {
    await loadExample(true);
    await workspace('cam');
    await sleep(6000);
    await hold(2);
    await orbit(40, 0, 20, frame);
    await clickText('#tools button', 'Simulieren');
    await sleep(2500);
    const N = 60;
    for (let i = 0; i <= N; i++) { await seekSim(Math.round((1000 * i) / N)); await sleep(260); await frame(); }
    await hold(4);
    await click('#simClose').catch(() => {});
    await sleep(800);
  });
  await step('h-render', async () => {
    await loadExample(false);
    await workspace('render');
    await sleep(5000);
    await js(`document.querySelector('#winProps .fw-collapse')?.click();`);
    await sleep(800);
    await hold(2);
    await orbit(60, 0, 30, frame);
    await workspace('design');
    await sleep(1000);
  });
  await step('i-start', async () => {
    // a few designs first, so that the start page has something to show
    await loadExample(true);
    await click('[data-act=example-mill]');
    await sleep(6000);
    await click('[data-view=iso]'); await sleep(700); await click('[data-nav=fit]'); await sleep(900);
    await loadExample(false);
    await js(`document.querySelector('#homeBtn').click();`);
    await sleep(2500);
    await hold(3);
    await closeStart();
    await sleep(800);
  });
  await step('j-display', async () => {
    await loadExample(false);
    await click('[data-nav=look]');
    await sleep(1200);
    await hold(2);
    const n = await js(`return document.querySelector('.lookpanel select').options.length;`);
    for (let i = 1; i <= n; i++) {
      if (!(await js(`return !!document.querySelector('.lookpanel');`))) { await click('[data-nav=look]'); await sleep(800); }
      await js(`const s=document.querySelector('.lookpanel select'); s.selectedIndex=${i % n}; s.dispatchEvent(new Event('change'));`);
      await sleep(1500);
      await orbit(16, 0, 8, frame);
    }
    await js(`document.querySelector('.lookpanel .look-foot button')?.click();`);
    await sleep(800);
    await click('[data-nav=look]').catch(() => {});
    await sleep(500);
  });
  await step('k-testpart', async () => {
    // nothing of the steps before may lie over the view
    await js(`document.querySelectorAll('.modal-head button, .mwin .fw-close').forEach(b => b.click()); document.querySelectorAll('.modal-back').forEach(m => m.remove());`);
    await sleep(500);
    // the design test part: the full kernel first, then wait until nothing is recomputed any more
    await js(`const io = await import('/js/interop.js'); io.requestFullKernel(); for (let i = 0; i < 240 && !io.fullKernelReady(); i++) await new Promise(r => setTimeout(r, 500));`);
    await click('[data-act=example-design]');
    const idle = async () => { let calm = 0; for (let t = 0; t < 720 && calm < 5; t++) { await sleep(1000); calm = (await js(`return !!document.getElementById('regenProgress');`)) ? 0 : calm + 1; } };
    await idle();
    for (let i = 0; i < 6 && (await js(`const m = await window.werkfabAgent.call('get_model', {}); return Object.keys(m.errors || {}).length;`)); i++) { await sleep(3000); await idle(); }
    await click('[data-view=iso]'); await sleep(700); await click('[data-nav=fit]'); await sleep(900); await zoom(4);
    await hold(3);
    await orbit(720, 0, 72, frame);
    await hold(3);
  });
  // ---- scenes of the "what is new" clips ----
  const clean = async () => { await js(`document.querySelectorAll('.modal-head button, .mwin .fw-close').forEach(b => b.click()); document.querySelectorAll('.modal-back').forEach(m => m.remove());`); await sleep(400); };
  const setProject = async p => { await js(`await window.werkfabAgent.call('set_project', { project: ${JSON.stringify(p)} });`); await sleep(3500); await closeStart(); await click('[data-view=iso]'); await sleep(700); await click('[data-nav=fit]'); await sleep(900); };
  const blank = feats => js(`const S = await import('/js/state.js'); const p = S.newProject(); p.name = 'Sample'; p.features = ${JSON.stringify(feats)}; return p;`);
  await step('l-box', async () => {
    // a sheet-metal box: closed corners, each wall with a side flange that closes its corner
    await clean();
    const sk = { id: 'sk1', type: 'sketch', name: 'Skizze1', plane: { o: [0, 0, 0], x: [1, 0, 0], n: [0, 0, 1] }, entities: [{ id: 'e1', type: 'rect', x: 0, y: 0, w: 120, h: 80, r: 0 }] };
    const sheet = { id: 'sh1', type: 'sheet', name: 'Blech1', sketch: 'sk1', thickness: 2, radius: 2, kfactor: 0.44, corner: 'closed', op: 'new', flanges: [0, 1, 2, 3].map(e => ({ edge: e, on: true, h: 35, angle: 90, sideB: { h: 14, angle: 90 } })) };
    await setProject(await blank([sk, sheet]));
    await zoom(2);
    await hold(3);
    await orbit(150, 0, 60, frame);
    await orbit(-60, 0, 24, frame);
    await hold(3);
  });
  await step('m-shell', async () => {
    // shell: the arrow on the opened face sets the wall thickness
    await clean();
    await setProject(await blank([{ id: 'bx', type: 'box', name: 'Quader1', x: 0, y: 0, z: 0, w: 90, d: 60, h: 35, op: 'new' }]));
    await zoom(1);
    await hold(2);
    await js(`[...document.querySelectorAll('.tbtn'), ...[...document.querySelectorAll('.tgroup')].flatMap(g => g._items || [])].find(b => b.dataset.icon === 'shell').click();`);
    await sleep(900);
    await js(`window.werkfabTest.click([45, 30, 35]);`);
    await sleep(1800);
    await hold(4);
    // find the arrow next to its value box, then drag it with the mouse
    const hit = await js(`const cv = document.querySelector('#viewport canvas'), bx = document.querySelector('.exg-box'); if (!bx) return null; const r = bx.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (let dx = -60; dx <= 20; dx += 2) for (let dy = -60; dy <= 60; dy += 2) { cv.dispatchEvent(new PointerEvent('pointermove', { clientX: cx + dx, clientY: cy + dy, bubbles: true })); if (cv.style.cursor === 'grab') return { x: Math.round(cx + dx), y: Math.round(cy + dy) }; }
      return null;`);
    if (!hit) throw new Error('arrow not found');
    for (const dy of [34, -22]) {
      const h2 = await js(`const cv = document.querySelector('#viewport canvas'), bx = document.querySelector('.exg-box'); const r = bx.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        for (let dx = -60; dx <= 20; dx += 2) for (let d2 = -60; d2 <= 60; d2 += 2) { cv.dispatchEvent(new PointerEvent('pointermove', { clientX: cx + dx, clientY: cy + d2, bubbles: true })); if (cv.style.cursor === 'grab') return { x: Math.round(cx + dx), y: Math.round(cy + d2) }; }
        return null;`) || hit;
      wc.sendInputEvent({ type: 'mouseMove', x: h2.x, y: h2.y });
      await sleep(120);
      wc.sendInputEvent({ type: 'mouseDown', x: h2.x, y: h2.y, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 12; i++) { wc.sendInputEvent({ type: 'mouseMove', x: h2.x, y: Math.round(h2.y + (dy * i) / 12), button: 'left', buttons: 1 }); await sleep(90); await frame(); }
      wc.sendInputEvent({ type: 'mouseUp', x: h2.x, y: h2.y + dy, button: 'left', clickCount: 1 });
      await sleep(2200);
      await hold(5);
    }
    await js(`const w = [...document.querySelectorAll('.fwin')].find(w => w.offsetParent && w.querySelector('.fwin-foot button.primary')); w?.querySelector('.fwin-foot button.primary').click();`);
    await sleep(1500);
    await orbit(40, 0, 20, frame);
    await hold(3);
  });
  await step('n-lathe', async () => {
    // turning in a new design: a turned part drawn from scratch, with the lathe operations as they come
    await clean();
    await setProject(JSON.parse(fs.readFileSync(path.join(__dirname, 'tour', 'lathe-new.json'), 'utf8')));
    await workspace('cam');
    await sleep(6000);
    await click('[data-view=iso]'); await sleep(700); await click('[data-nav=fit]'); await sleep(900);
    await hold(3);
    await orbit(60, 0, 24, frame);
    await clickText('#tools button', 'Simulieren');
    await sleep(2500);
    const N = 50;
    for (let i = 0; i <= N; i++) { await seekSim(Math.round((1000 * i) / N)); await sleep(260); await frame(); }
    await hold(4);
    await click('#simClose').catch(() => {});
    await sleep(800);
    await workspace('design');
    await sleep(800);
  });
  server.close();
  app.quit();
});
