import { CHOICES, TOGGLES, type Settings } from "../core/Settings";
import { t } from "../i18n/i18n";

export function createSettingsDialog(settings: Settings) {
  const dialog = document.getElementById("settings-dialog") as HTMLDialogElement;

  function row(label: string, description: string, control: HTMLElement): HTMLElement {
    const element = document.createElement("label");
    element.className = "setting";
    const text = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = t(label);
    text.append(name);
    if (description) {
      const hint = document.createElement("small");
      hint.textContent = t(description);
      text.append(hint);
    }
    element.append(text, control);
    return element;
  }

  function render(): void {
    document.getElementById("settings-list")!.replaceChildren(
      ...CHOICES.map(({ key, label, options }) => {
        const select = document.createElement("select");
        select.dataset.key = key;
        select.append(...options.map(([id, name]) => new Option(t(name), id)));
        select.value = settings.get(key);
        select.onchange = () => {
          settings.set(key, select.value as never);
          render();
        };
        return row(label, "", select);
      }),
      ...TOGGLES.map(({ key, label, description }) => {
        const input = document.createElement("input");
        input.type = "checkbox";
        input.setAttribute("role", "switch");
        input.dataset.key = key;
        input.checked = settings.get(key);
        input.onchange = () => settings.set(key, input.checked);
        return row(label, description, input);
      })
    );
  }

  document.getElementById("btn-settings-close")!.onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    open(): void {
      render();
      dialog.showModal();
    },
  };
}
