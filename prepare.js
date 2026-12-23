// Downloads three.js once so ATHENA works offline.
const fs = require('fs'), path = require('path');
const html = path.join(__dirname, 'app', 'index.html');
const url = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
(async () => {
  let s = fs.readFileSync(html, 'utf8');
  if (!s.includes(url)) return console.log('three.js already local');
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    fs.writeFileSync(path.join(__dirname, 'app', 'three.min.js'), Buffer.from(await r.arrayBuffer()));
    fs.writeFileSync(html, s.replace(url, 'three.min.js')); console.log('three.js bundled');
  } catch (e) { console.warn('Could not bundle three.js (' + e.message + '); it will load online.'); }
})();
