/** Thứ tự màu khớp với mặt U R F D L B. */
export const PALETTES = {
  classic: { colors: ["#f8fafc", "#e5383b", "#1fb866", "#ffd23f", "#ff8a1f", "#2f6bff"], symbols: null },
  pastel: { colors: ["#f5f3ee", "#ef8a8a", "#8fd3a8", "#f7df8b", "#f6b57a", "#8fb4f2"], symbols: null },
  colorblind: {
    colors: ["#ffffff", "#b2182b", "#009e73", "#f0e442", "#f59b00", "#0072b2"],
    symbols: ["●", "▲", "■", "◆", "✚", "★"],
  },
} as const;

export type PaletteName = keyof typeof PALETTES;

/** Bảng màu đang dùng; thay đổi tại chỗ để mọi nơi cùng thấy. */
export const FACE_COLORS: string[] = [...PALETTES.classic.colors];
export const FACE_SYMBOLS: string[] = ["", "", "", "", "", ""];

export function usePalette(name: PaletteName): void {
  const palette = PALETTES[name];
  FACE_COLORS.splice(0, 6, ...palette.colors);
  FACE_SYMBOLS.splice(0, 6, ...(palette.symbols ?? ["", "", "", "", "", ""]));
}

/** Sáu màu bổ sung cho Megaminx; màu k + 6 nằm ở mặt đối diện màu k. */
export const EXTRA_COLORS = ["#9aa3b2", "#ff8fb8", "#a4de2c", "#e8dcb0", "#9b59d0", "#4fd1e8"];

export const colorOf = (index: number): string => FACE_COLORS[index] ?? EXTRA_COLORS[index - 6];

export const COLOR_NAMES = ["Trắng", "Đỏ", "Xanh lá", "Vàng", "Cam", "Xanh dương"];
