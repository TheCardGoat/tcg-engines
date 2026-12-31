// jsdom 26 has MouseEvent but no PointerEvent constructor. Preserve the
// pointer identity used by touch and multi-pointer interaction tests.
export function createPointerEvent(type: string, init: PointerEventInit = {}) {
  return Object.assign(new MouseEvent(type, init), {
    pointerId: init.pointerId ?? 0,
    pointerType: init.pointerType ?? "",
    isPrimary: init.isPrimary ?? false,
  });
}
