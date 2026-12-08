// Electron main process: owns the window and connects it to the engine,
// which runs in a utility process, over a message port.
import { dirname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  MessageChannelMain,
  net,
  protocol,
  utilityProcess,
  type UtilityProcess,
} from "electron";

const buildDir = dirname(fileURLToPath(import.meta.url));
const rendererDir = join(buildDir, "renderer");
const APP_HOST = "tabbymail";
// The hash allows the one inline <style> react-aria injects for pressable
// elements; check it again after every react-aria upgrade.
const CONTENT_SECURITY_POLICY =
  "default-src 'self'; object-src 'none'; base-uri 'none'; " +
  "style-src 'self' 'sha256-38RhXrc7EdReTKsOm23ZPOCUgniTUUcjky8QOOrQx6o='";

// The data folder must be set before `ready`; the single-instance lock and
// all session data follow it, so instances with separate folders coexist.
const dataDir = process.env.TABBYMAIL_APP_DATA_DIR;
if (dataDir) {
  app.setPath("userData", dataDir);
  app.setPath("sessionData", dataDir);
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

let window: BrowserWindow | undefined;
let engine: UtilityProcess | undefined;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => engine?.kill());
  void app.whenReady().then(start);
}

function start(): void {
  // Serves only the renderer folder; any other path is refused.
  protocol.handle("app", async (request) => {
    const url = new URL(request.url);
    const pathname = decodeURIComponent(url.pathname);
    const file = normalize(
      join(rendererDir, pathname === "/" ? "index.html" : pathname),
    );
    if (url.host !== APP_HOST || !file.startsWith(rendererDir + sep)) {
      return new Response("Forbidden", { status: 403 });
    }
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
    return new Response(response.body, { status: response.status, headers });
  });

  engine = utilityProcess.fork(join(buildDir, "utility.js"), [], {
    serviceName: "Tabbymail engine",
  });

  window = new BrowserWindow({
    width: 1024,
    height: 700,
    minWidth: 960,
    minHeight: 600,
    title: "Tabbymail",
    webPreferences: {
      preload: join(buildDir, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.on("closed", () => {
    window = undefined;
  });

  // Each loaded page gets its own port to the engine.
  window.webContents.on("did-finish-load", () => {
    if (!window || !engine) return;
    const { port1, port2 } = new MessageChannelMain();
    engine.postMessage({ dataDir: app.getPath("userData") }, [port1]);
    window.webContents.postMessage("engine-port", null, [port2]);
  });

  void window.loadURL(`app://${APP_HOST}/index.html`);
}
