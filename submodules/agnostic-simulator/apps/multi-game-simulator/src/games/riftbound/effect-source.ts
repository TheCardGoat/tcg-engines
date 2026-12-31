/** Capture the public source before the stack advances or the unit moves. */
export function effectSourceRect(id: string) {
  const escaped = CSS.escape(id);
  for (const selector of [
    `[data-sim-entity-id="${escaped}"][data-active="true"]:is([data-stack-depth="0"], :not([data-stack-depth])) [data-sim-anchor-id]`,
    `[data-riftbound-card="${escaped}"]`,
  ]) {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    if (rect?.width && rect.height) return rect;
  }
}
