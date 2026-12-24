// The template for the reading page (guide.html), sitemap.xml and llms.txt. pages.mjs supplies the words.
import fs from 'fs'; import path from 'path';
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ORG = { '@type': 'Organization', '@id': 'https://creativeranges.org/#organization', name: 'The Creative Ranges Foundation', url: 'https://creativeranges.org/' };
const WORKSHOPS = [['piano', 'Piano workshop', 'take apart, repair and tune an upright piano'], ['guitar', 'Strat workshop', 'fix, set up and wire an electric guitar'], ['pipeorgan', 'Pipe organ workshop', 'design an organ from PVC pipe and print the cut sheet']];

// d: { site, name, title, desc, h1, intro, cta, fonts, css, image, sections: [{ id, title, lead?, html, text }], faq: [[question, answer]], notes: [html], facts: [text] }
export function render(d) {
  const url = `https://${d.site}.creativeranges.org/`, page = url + 'guide.html';
  const ld = { '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': ['Article', 'LearningResource'], '@id': page + '#article', headline: d.h1, description: d.desc, url: page, image: url + d.image, inLanguage: 'en-AU', datePublished: '2026-12-24', isAccessibleForFree: true, author: { '@id': ORG['@id'] }, publisher: { '@id': ORG['@id'] }, about: { '@id': url + '#app' }, teaches: d.sections.map(s => s.title) },
    { '@type': 'FAQPage', '@id': page + '#faq', mainEntity: d.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: d.name, item: url }, { '@type': 'ListItem', position: 2, name: 'Guide', item: page }] }] };
  const html = `<!DOCTYPE html>
<!-- Made by tools/pages.mjs. Change the words there or in the app, then run it again. -->
<html lang="en-AU">
<head>
<meta charset="utf-8">
<title>${esc(d.title)}</title>
<meta name="description" content="${esc(d.desc)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${page}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(d.name)}">
<meta property="og:title" content="${esc(d.title)}">
<meta property="og:description" content="${esc(d.desc)}">
<meta property="og:url" content="${page}">
<meta property="og:image" content="${url}${d.image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${d.fonts}">
<style>
:root{color-scheme:light dark;${d.css}}
*{box-sizing:border-box}html{scroll-padding-top:16px}
body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.6 var(--text),system-ui,sans-serif}
h1,h2{font-family:var(--head),Georgia,serif;line-height:1.12;text-wrap:balance;margin:0}h1{font-size:clamp(34px,6vw,54px)}h2{font-size:clamp(26px,4vw,34px);margin-bottom:12px}h3{font-size:19px;line-height:1.35;margin:22px 0 4px}
p{margin:0 0 14px}a{color:var(--acc);text-underline-offset:3px}:focus-visible{outline:3px solid #e9a23b;outline-offset:2px}
.in{max-width:760px;margin:0 auto;padding:0 20px}header{background:var(--band);color:var(--onband);padding:44px 0 40px}header p{margin:16px 0 0;font-size:20px;line-height:1.5}
.go{display:inline-block;margin-top:22px;padding:13px 20px;border-radius:8px;background:var(--onband);color:var(--band);font-weight:600;text-decoration:none}
nav{padding:26px 0;border-bottom:1px solid var(--line)}nav ul{list-style:none;margin:0;padding:0;columns:2 260px;column-gap:28px}nav a{display:inline-block;padding:5px 0}
section{padding:36px 0;border-bottom:1px solid var(--line)}ol,section ul{padding-left:24px;margin:0 0 14px}li{margin-bottom:10px}
figure{margin:20px 0 0}img{display:block;width:100%;height:auto;border-radius:10px}figcaption,.soft,footer{color:var(--mute);font-size:16px}figcaption{margin-top:8px}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:17px;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:9px 14px 9px 0;border-bottom:1px solid var(--line);vertical-align:top}footer{padding:28px 0 48px}
@media(max-width:560px){nav a{padding:9px 0}.stack thead{display:none}.stack tr,.stack td{display:block}.stack tr{padding:12px 0;border-bottom:1px solid var(--line)}.stack td{border:0;padding:2px 0}.stack td:first-child{font-weight:600}}
</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header><div class="in"><h1>${esc(d.h1)}</h1><p>${esc(d.intro)}</p><a class="go" href="./">${esc(d.cta)}</a></div></header>
<nav aria-label="On this page"><div class="in"><ul>${[...d.sections, { id: 'faq', title: 'Questions and answers' }].map(s => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ul></div></nav>
<main class="in">
${d.sections.map(s => `<section id="${s.id}">\n<h2>${esc(s.title)}</h2>\n${s.lead ? `<p>${esc(s.lead)}</p>\n` : ''}${s.html}\n</section>`).join('\n')}
<section id="faq">
<h2>Questions and answers</h2>
${d.faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${esc(a)}</p>`).join('\n')}
</section>
</main>
<footer class="in">${d.notes.map(n => `<p>${n}</p>`).join('')}<p>More workshops: ${WORKSHOPS.filter(w => w[0] !== d.site).map(w => `<a href="https://${w[0]}.creativeranges.org/">${w[1]}</a>, ${w[2]}`).join('; ')}.</p><p>Published by <a href="https://creativeranges.org/">The Creative Ranges Foundation</a>.</p></footer>
</body>
</html>
`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}</loc></url>\n  <url><loc>${page}</loc></url>\n</urlset>\n`;
  const llms = `# ${d.name}\n\n> ${d.desc}\n\n${d.facts.map(f => `- ${f}`).join('\n')}\n\n## Pages\n\n- [${d.name}](${url}): the interactive 3D workshop. It needs JavaScript and WebGL 2.\n- [${d.h1}](${page}): the same lessons as plain text, with questions and answers.\n\n## Topics in the guide\n\n${d.sections.map(s => `- [${s.title}](${page}#${s.id})`).join('\n')}\n\n## Questions and answers\n\n${d.faq.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}\n\n## Related\n\n${WORKSHOPS.filter(w => w[0] !== d.site).map(w => `- [${w[1]}](https://${w[0]}.creativeranges.org/): ${w[2]}`).join('\n')}\n`;
  return { 'guide.html': html, 'sitemap.xml': sitemap, 'llms.txt': llms, 'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${url}sitemap.xml\n` };
}
// writes the files, or with --check only reports any that no longer match
export function output(dir, files) {
  let stale = 0; for (const [f, s] of Object.entries(files)) { const p = path.join(dir, f); if (process.argv.includes('--check')) { const same = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === s; console.log(same ? 'ok  ' : 'FAIL', f, same ? '' : 'is out of date: run node tools/pages.mjs'); stale ||= !same; } else fs.writeFileSync(p, s); }
  if (stale) process.exitCode = 1;
}
export const steps = list => `<ol>${list.map(([t, x]) => `<li><strong>${esc(t)}.</strong> ${esc(x)}</li>`).join('')}</ol>`;
// long: on a phone, put each row's cells under one another
export const table = (head, rows, long) => `<div class="scroll"><table${long ? ' class="stack"' : ''}><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const figure = (src, w, h, alt, cap) => `<figure><img src="${src}" width="${w}" height="${h}" loading="lazy" alt="${esc(alt)}"><figcaption>${esc(cap)}</figcaption></figure>`;
