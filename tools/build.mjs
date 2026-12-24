// Makes the single-file copy of the workshop: everything inlined, so it opens from a folder and can use MIDI.
import { build } from 'esbuild'; import fs from 'fs'; process.chdir(new URL('..', import.meta.url).pathname);
const r = await build({ entryPoints: ['site/js/main.js'], bundle: true, format: 'iife', minify: true, target: 'es2022', write: false, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); let h = fs.readFileSync('site/index.html', 'utf8'); const css = fs.readFileSync('site/style.css', 'utf8');
const swap = (a, b) => { if (!h.includes(a)) throw new Error('missing ' + a); h = h.replace(a, () => b); };
const pack = {}; for (const b of ['grand', 'upright']) pack[b] = { info: JSON.parse(fs.readFileSync(`site/audio/${b}.json`)), data: fs.readFileSync(`site/audio/${b}.mp3`).toString('base64') }; pack.pedals = Object.fromEntries(['down', 'up'].map(k => [k, fs.readFileSync(`site/audio/pedal-${k}.mp3`).toString('base64')])); // the recordings travel inside the file
swap('<link rel="stylesheet" href="style.css">', `<style>${css}</style>`); swap('<script type="module" src="js/main.js"></script>', `<script>globalThis.PIANO_AUDIO=${JSON.stringify(pack)}</script><script>${js}</script>`); h = h.replace(/<script type="importmap">.*?<\/script>\n?/s, '');
h = h.replace(/<link rel="(icon|apple-touch-icon)".*?>\n/g, ''); // those files are not beside the single-file copy
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/piano-workshop.html', h); console.log((h.length / 1024 | 0) + ' KB');
