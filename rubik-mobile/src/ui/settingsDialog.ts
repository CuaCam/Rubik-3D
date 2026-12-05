import { SETTING_DEFINITIONS, type Settings } from "../core/Settings";

export function createSettingsDialog(settings: Settings) {
  const dialog = document.getElementById("settings-dialog") as HTMLDialogElement;

  document.getElementById("settings-list")!.replaceChildren(
    ...SETTING_DEFINITIONS.map(({ key, label, description }) => {
      const row = document.createElement("label");
      row.className = "setting";
      const text = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = label;
      const hint = document.createElement("small");
      hint.textContent = description;
      text.append(name, hint);
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("role", "switch");
      input.dataset.key = key;
      input.checked = settings.get(key);
      input.onchange = () => settings.set(key, input.checked);
      row.append(text, input);
      return row;
    })
  );

  document.getElementById("btn-settings-close")!.onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return { open: () => dialog.showModal() };
}
