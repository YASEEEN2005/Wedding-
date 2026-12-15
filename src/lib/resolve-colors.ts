/**
 * Resolves CSS custom properties to computed rgb() once on load so GSAP can
 * scrub colors without forcing style recalculations per frame.
 */
export function resolveColor(cssVariable: string): string {
  const temp = document.createElement("div");
  temp.style.color = `var(${cssVariable})`;
  temp.style.display = "none";
  document.body.appendChild(temp);
  const computed = getComputedStyle(temp).color;
  temp.remove();
  return computed;
}
