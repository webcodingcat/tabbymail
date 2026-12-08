// Sandboxed preload (CommonJS, no dependencies): hands the engine port from
// main to the page; the page checks that the message comes from its window.
// A CommonJS module under verbatimModuleSyntax imports with require.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import electron = require("electron");

electron.ipcRenderer.on("engine-port", (event) => {
  window.postMessage("engine-port", "*", event.ports);
});
