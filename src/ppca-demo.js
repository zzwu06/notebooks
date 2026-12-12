import './navigation.js';

// Use the compact typesetting only when the full equation exceeds its column.
const responsiveEquations = document.querySelectorAll('.derivation-wide');
function fitEquation(box) {
  if (!box.clientWidth) return;
  const wide = box.querySelector('.derivation-wide');
  const compact = box.querySelector('.derivation-compact');
  wide.hidden = false;
  compact.hidden = true;
  const needsBreaks = box.scrollWidth > box.clientWidth;
  wide.hidden = needsBreaks;
  compact.hidden = !needsBreaks;
}

const equationLayout = new ResizeObserver(entries => {
  for (const entry of entries) fitEquation(entry.target);
});
for (const wide of responsiveEquations) equationLayout.observe(wide.parentElement);
document.fonts.addEventListener('loadingdone', () => {
  for (const wide of responsiveEquations) fitEquation(wide.parentElement);
});
