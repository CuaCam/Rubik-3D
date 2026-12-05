import type { CubeKind } from "../puzzles/cube/CubeNxN";
import { t } from "../i18n/i18n";
import { lessonsFor, type Lesson } from "../learn/lessons";

export function createLearnDialog(onSelect: (lesson: Lesson) => void) {
  const dialog = document.getElementById("learn-dialog") as HTMLDialogElement;

  document.getElementById("btn-learn-close")!.onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    open(cube: { size: number; kind: CubeKind }, name: string): void {
      document.getElementById("learn-title")!.textContent = t("Học giải {n}", { n: name });
      document.getElementById("learn-list")!.replaceChildren(
        ...lessonsFor(cube.size, cube.kind).map((lesson, i) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "lesson";
          const title = document.createElement("strong");
          title.textContent = `${i + 1}. ${t(lesson.title)}`;
          const text = document.createElement("small");
          text.textContent = t(lesson.text);
          const algorithm = document.createElement("code");
          algorithm.textContent = lesson.algorithm;
          button.append(title, text, algorithm);
          button.onclick = () => {
            dialog.close();
            onSelect(lesson);
          };
          return button;
        })
      );
      dialog.showModal();
    },
  };
}
