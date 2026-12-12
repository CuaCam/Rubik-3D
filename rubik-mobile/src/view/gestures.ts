import type { CubeView, StickerHit } from "./CubeView";

/**
 * Một ngón: vuốt trên khối để xoay lớp, kéo vùng trống để xoay cả khối.
 * Hai ngón: chụm / mở để đổi kích thước. Máy tính: lăn chuột.
 */
export function attachGestures(
  view: CubeView,
  onMove: (move: string) => void,
  onZoom: (zoom: number) => void,
  onUnclear: () => void = () => {}
): void {
  const el = view.element;
  const pointers = new Map<number, { x: number; y: number }>();
  let mode: "idle" | "swipe" | "orbit" | "pinch" | "done" = "idle";
  let hit: StickerHit | null = null;
  let last = { x: 0, y: 0 };
  let pinchDistance = 0;
  let pinchZoom = 1;

  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  el.addEventListener("pointerdown", (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      // Ngón thứ hai huỷ thao tác vuốt / xoay đang dở.
      mode = "pinch";
      pinchDistance = Math.max(1, distance());
      pinchZoom = view.getZoom();
    } else if (pointers.size === 1) {
      last = { x: e.clientX, y: e.clientY };
      hit = view.pick(e.clientX, e.clientY);
      mode = hit ? "swipe" : "orbit";
    }
  });

  el.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (mode === "pinch") {
      if (pointers.size >= 2) {
        onZoom(view.setZoom(pinchZoom * (distance() / pinchDistance)));
      }
      return;
    }

    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;

    if (mode === "orbit") {
      view.orbit(dx, dy);
      last = { x: e.clientX, y: e.clientY };
    } else if (mode === "swipe" && hit && Math.hypot(dx, dy) > 18) {
      mode = "done";
      if (view.isAnimating) return;
      const move = view.moveFromSwipe(hit, dx, dy);
      if (move) onMove(move);
      else onUnclear();
    }
  });

  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    // Sau khi chụm, phải nhấc hết ngón mới nhận thao tác mới.
    mode = pointers.size === 0 ? "idle" : "done";
  };

  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);

  el.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      onZoom(view.setZoom(view.getZoom() * Math.exp(-e.deltaY * 0.0015)));
    },
    { passive: false }
  );
}
