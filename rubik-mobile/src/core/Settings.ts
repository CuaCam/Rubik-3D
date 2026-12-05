/**
 * Cài đặt của ứng dụng. Thêm tuỳ chọn bật/tắt mới: thêm một mục vào
 * SETTING_DEFINITIONS, màn Cài đặt tự hiện ra.
 */
export const SETTING_DEFINITIONS = [
  {
    key: "sound",
    label: "Hiệu ứng âm thanh",
    description: "Tiếng xoay khối, xáo trộn và khi giải xong.",
    defaultValue: true,
  },
  {
    key: "powerSave",
    label: "Tiết kiệm pin",
    description: "Tối đa 30 khung hình/giây và giảm độ nét.",
    defaultValue: false,
  },
] as const;

export type SettingKey = (typeof SETTING_DEFINITIONS)[number]["key"];

const STORAGE_KEY = "rubik3d.settings";

export class Settings {
  private values = Object.fromEntries(
    SETTING_DEFINITIONS.map((d) => [d.key, d.defaultValue])
  ) as Record<SettingKey, boolean>;
  private listeners: Array<(key: SettingKey, value: boolean) => void> = [];

  constructor(private readonly storage?: Pick<Storage, "getItem" | "setItem">) {
    try {
      const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? "{}");
      for (const { key } of SETTING_DEFINITIONS) {
        if (typeof saved?.[key] === "boolean") this.values[key] = saved[key];
      }
    } catch {
      // Dữ liệu hỏng hoặc bị chặn lưu trữ: dùng mặc định.
    }
  }

  public get(key: SettingKey): boolean {
    return this.values[key];
  }

  public set(key: SettingKey, value: boolean): void {
    this.values[key] = value;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // Không lưu được thì chỉ áp dụng cho lần này.
    }
    this.listeners.forEach((listener) => listener(key, value));
  }

  public onChange(listener: (key: SettingKey, value: boolean) => void): void {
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
