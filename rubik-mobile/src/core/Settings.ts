/**
 * Cài đặt của ứng dụng. Thêm tuỳ chọn mới: thêm một mục vào
 * TOGGLES (bật/tắt) hoặc CHOICES (chọn một), màn Cài đặt tự hiện ra.
 */
export const TOGGLES = [
  { key: "sound", label: "Hiệu ứng âm thanh", description: "Tiếng xoay khối, xáo trộn và khi giải xong.", defaultValue: true },
  { key: "vibration", label: "Rung khi xoay", description: "Chỉ trên thiết bị và trình duyệt hỗ trợ rung.", defaultValue: true },
  { key: "arrows", label: "Mũi tên chỉ dẫn", description: "Vẽ mũi tên trên khối cho nước tiếp theo.", defaultValue: true },
  { key: "powerSave", label: "Tiết kiệm pin", description: "Tối đa 30 khung hình/giây và giảm độ nét.", defaultValue: false },
] as const;

export const CHOICES = [
  {
    key: "language",
    label: "Ngôn ngữ",
    options: [["vi", "Tiếng Việt"], ["en", "English"]],
    defaultValue: "vi",
  },
  {
    key: "palette",
    label: "Bảng màu",
    options: [["classic", "Cổ điển"], ["pastel", "Dịu mắt"], ["colorblind", "Mù màu (có ký hiệu)"]],
    defaultValue: "classic",
  },
] as const;

type ToggleKey = (typeof TOGGLES)[number]["key"];
type ChoiceKey = (typeof CHOICES)[number]["key"];
export type SettingKey = ToggleKey | ChoiceKey;
export type SettingValue<K extends SettingKey> = K extends ToggleKey
  ? boolean
  : Extract<(typeof CHOICES)[number], { key: K }>["options"][number][0];

const STORAGE_KEY = "rubik3d.settings";

function isValid(key: SettingKey, value: unknown): boolean {
  const choice = CHOICES.find((c) => c.key === key);
  return choice ? choice.options.some(([id]) => id === value) : typeof value === "boolean";
}

export class Settings {
  private values: Record<string, unknown> = Object.fromEntries(
    [...TOGGLES, ...CHOICES].map((d) => [d.key, d.defaultValue])
  );
  private listeners: Array<(key: SettingKey) => void> = [];

  constructor(private readonly storage?: Pick<Storage, "getItem" | "setItem">) {
    try {
      const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? "{}");
      for (const { key } of [...TOGGLES, ...CHOICES]) {
        if (isValid(key, saved?.[key])) this.values[key] = saved[key];
      }
    } catch {
      // Dữ liệu hỏng hoặc bị chặn lưu trữ: dùng mặc định.
    }
  }

  public get<K extends SettingKey>(key: K): SettingValue<K> {
    return this.values[key] as SettingValue<K>;
  }

  public set<K extends SettingKey>(key: K, value: SettingValue<K>): void {
    if (!isValid(key, value)) return;
    this.values[key] = value;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // Không lưu được thì chỉ áp dụng cho lần này.
    }
    this.listeners.forEach((listener) => listener(key));
  }

  public onChange(listener: (key: SettingKey) => void): void {
    this.listeners.push(listener);
  }
}

export function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
