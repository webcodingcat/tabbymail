import type { ReactElement } from "react";
import type { DraftView } from "../registry.js";
import { useDraftTexts } from "../texts.js";
import * as texts from "./shortcuts.texts.js";

// Ctrl on Windows and Linux, Cmd on macOS; the keys of each shortcut in order.
const SHORTCUTS: readonly {
  action: keyof typeof texts.en;
  keys: readonly string[];
}[] = [
  { action: "newMail", keys: ["mod", "N"] },
  { action: "reply", keys: ["mod", "R"] },
  { action: "replyAll", keys: ["mod", "shift", "R"] },
  { action: "forward", keys: ["mod", "L"] },
  { action: "search", keys: ["mod", "F"] },
  { action: "send", keys: ["mod", "enter"] },
  { action: "delete", keys: ["delete"] },
  { action: "settings", keys: ["mod", ","] },
];

const MAC_KEYS: Readonly<Record<string, string>> = {
  mod: "⌘",
  shift: "⇧",
  enter: "↩",
  delete: "⌫",
};

function Shortcuts(props: { macos: boolean }): ReactElement {
  const t = useDraftTexts("shortcuts", texts);
  const keyName = (key: string): string => {
    if (props.macos) return MAC_KEYS[key] ?? key;
    if (key === "mod") return t("key.ctrl");
    if (key === "shift" || key === "enter" || key === "delete")
      return t(`key.${key}`);
    return key;
  };
  return (
    <div className="drafts-sheet">
      <h1>{t("title")}</h1>
      <p>{t("intro")}</p>
      <table className="drafts-shortcuts">
        <thead>
          <tr>
            <th scope="col">{t("action")}</th>
            <th scope="col">{t("keys")}</th>
          </tr>
        </thead>
        <tbody>
          {SHORTCUTS.map(({ action, keys }) => (
            <tr key={action}>
              <td>{t(action)}</td>
              <td>
                {keys.map((key, index) => (
                  <span key={key}>
                    {index > 0 && !props.macos ? " + " : null}
                    <kbd>{keyName(key)}</kbd>
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const views: readonly DraftView[] = [
  {
    id: "shortcuts",
    name: "Keyboard shortcuts",
    surface: "sheet",
    // "default" shows Windows and Linux (Ctrl), "macos" shows Cmd.
    states: ["default", "macos"],
    render: (state) => <Shortcuts macos={state === "macos"} />,
  },
];
