// 產生 game/assets（模型先放 build/mesh，再由 mesh.gd 轉檔）：node tools/bake/bake.js [models shared tracks textures audio]
// 需要 playwright、ffmpeg；字型 tools/bake/round.ttf 只在畫起點布條時用到。
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const A = path.join(__dirname, '../../game/assets'), D = require('./data.js'), want = process.argv.slice(2), on = k => !want.length || want.includes(k);
const save = files => { for (const [n, b] of Object.entries(files)) { const raw = Buffer.from(b, 'base64'), f = n.startsWith('mesh/') ? path.join(__dirname, '../../build', n) : path.join(A, n); fs.mkdirSync(path.dirname(f), { recursive: true });
  if (n.endsWith('.pcm')) { const wav = f.replace('.pcm', '.wav'), loop = /song_/.test(n); fs.writeFileSync(f, raw); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', f, ...(loop ? ['-c:a', 'libvorbis', '-q:a', '4', f.replace('.pcm', '.ogg')] : [wav])]); fs.unlinkSync(f); } else fs.writeFileSync(f, raw); } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage(); p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); p.on('console', m => m.type() === 'error' && console.error(m.text().slice(0, 300)));
  const dir = 'file://' + __dirname + '/'; fs.writeFileSync(path.join(__dirname, '_page' + process.pid + '.html'), `<meta charset="utf-8"><style>@font-face{font-family:Round;src:url(${process.env.ROUND_FONT ? 'file://' + process.env.ROUND_FONT : 'round.ttf'})}</style>` + ['three.min', 'data', 'track', 'models', 'cars', 'themes', 'world', 'audio', 'page'].map(f => `<script src="${f}.js"></script>`).join(''));
  await p.goto(dir + '_page' + process.pid + '.html'); if (on('textures')) await p.evaluate(() => document.fonts.load('900 100px Round', '怪獸衝')); const go = async (w, a) => { const t = Date.now(), r = await p.evaluate(([w, a]) => BAKE(w, a), [w, a]); save(r.files); console.log(w, a && a.id || '', Object.keys(r.files).length, 'files', Math.round((Date.now() - t) / 1000) + 's'); return r.data; };
  const J = n => path.join(A, n + '.json'), json = (n, d) => fs.writeFileSync(J(n), JSON.stringify(d));
  if (on('models')) { const m = await go('models'); json('data', { ...m, monsters: D.MONSTERS, cars: D.CARS, paints: D.PAINTS, wheels: D.WHEELS, prize: D.PRIZE, tracks: D.TRACKS.map(t => t.id) }); }
  if (on('shared')) await go('shared'); if (on('textures')) await go('textures'); if (on('audio')) await go('audio');
  for (const id of D.TRACKS.map(t => t.id)) if (on('tracks') || want.includes(id)) json('track_' + id, await go('track', { id }));
  await b.close(); fs.unlinkSync(path.join(__dirname, '_page' + process.pid + '.html'));
})();
