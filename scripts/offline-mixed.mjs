import {readFile, writeFile} from 'node:fs/promises';

// Keep the teaching notebook usable by opening a single local file.
export async function exportOfflineMixed() {
  let html = await readFile('dist/mixed-selectivity.html', 'utf8');
  for (const path of ['math/katex.min.css', 'style.css', 'mixed.css']) {
    let css = await readFile('dist/' + path, 'utf8');
    if (path.startsWith('math/')) {
      const fonts = [...new Set([...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map(m => m[1]))];
      for (const font of fonts) {
        const data = await readFile('dist/math/' + font);
        const ext = font.split('.').pop();
        css = css.replaceAll(`url(${font})`, `url(data:font/${ext};base64,${data.toString('base64')})`);
      }
    }
    html = html.replace(`<link rel="stylesheet" href="${path}">`, `<style>${css}</style>`);
  }
  let script = await readFile('src/mixed-demo.js', 'utf8');
  for (const name of ['mixed-model.js', 'navigation.js', 'scientific-geometry.js']) {
    const data = await readFile('src/' + name);
    script = script.replace(`'./${name}'`, `'data:text/javascript;base64,${data.toString('base64')}'`);
  }
  html = html.replace('<script type="module" src="mixed-demo.js"></script>', `<script type="module">${script}</script>`);
  await writeFile('dist/mixed-selectivity-local.html', html);
}
