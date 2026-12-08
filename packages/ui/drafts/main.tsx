import "../src/styles/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nRoot } from "../src/i18n/index.js";
import { DraftsViewer } from "./bar.js";
import { translator } from "./texts.js";

const root = document.getElementById("root");
if (root === null) throw new Error("Element #root is missing");
createRoot(root).render(
  <StrictMode>
    <I18nRoot translator={translator}>
      <DraftsViewer />
    </I18nRoot>
  </StrictMode>,
);
