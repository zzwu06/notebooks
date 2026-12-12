import katex from 'katex';
import { equations } from '../src/equations.js';
const options = { throwOnError:true, strict:'error', trust:false, output:'htmlAndMathml' };
const render = (tex, displayMode) => katex.renderToString(tex, { ...options, displayMode });
function renderDisplay(tex) {
  if (!tex.includes('\\allowbreak')) return render(tex, true);
  // Render the same derivation twice, breaking only at author-selected points.
  const wide = tex.replaceAll('\\allowbreak', '');
  const compact = tex
    .replace(/^(.+)\\allowbreak&/gm, '&$1\\\\&')
    .replaceAll('\\allowbreak', '\\\\&\\quad{}');
  return '<span class="derivation-wide">' + render(wide, true) + '</span>' +
    '<span class="derivation-compact" hidden>' + render(compact, true) + '</span>';
}
export function renderMath(html) {
  // Render both standard LaTeX delimiters before expanding numbered equations.
  html = html.replace(/\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g,
    (_, display, inline) => display === undefined ? render(inline, false) : renderDisplay(display));
  return html.replace(/<div class="equation" data-equation="(\d+)"><\/div>/g, (_, id) => {
    const equation = equations[id];
    if (!equation) throw new Error(`Missing equation ${id}`);
    const wide = render(equation.tex, true);
    const compact = equation.compact ? render(equation.compact, true) : null;
    return `<figure class="equation" id="eq-${id}" aria-label="Equation ${id}">
      <div class="equation-body${compact?' has-compact':''}">
        <div class="math-wide">${wide}</div>${compact?`<div class="math-compact">${compact}</div>`:''}
      </div><figcaption class="equation-label"><a href="#eq-${id}" aria-label="Link to equation ${id}">(${id})</a></figcaption>
    </figure>`;
  });
}
