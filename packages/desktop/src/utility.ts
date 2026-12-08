// Engine entry, run by the main process in an Electron utility process.
// Each message from main carries the port of one window page.
import type { EngineRequest } from "@tabbymail/engine-api";
import { createEngine, type Engine } from "@tabbymail/engine";

interface PortMessage {
  data: { dataDir: string };
  ports: Electron.MessagePortMain[];
}

let engine: Engine | undefined;

process.parentPort.on("message", (message: PortMessage) => {
  const [port] = message.ports;
  if (!port) return;
  engine ??= createEngine({ dataDir: message.data.dataDir });
  const current = engine;
  // Values go by structured clone: binary content as Uint8Array by copy,
  // never in a transfer list (a transferred buffer arrives as null).
  const unsubscribe = current.onEvent((event) => port.postMessage(event));
  port.on("message", (event) => {
    void current
      .handle(event.data as EngineRequest)
      .then((response) => port.postMessage(response));
  });
  port.on("close", unsubscribe);
  port.start();
});
