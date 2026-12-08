import type {
  EngineConnection,
  EngineEvent,
  EngineResponse,
} from "@tabbymail/engine-api";
import { App } from "@tabbymail/ui";
import "@tabbymail/ui/styles.css";
import "./window.css";
import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";

/** An EngineConnection over the message port the preload hands over. */
function connect(port: MessagePort): EngineConnection {
  let nextId = 1;
  const pending = new Map<
    number,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  const listeners = new Set<(event: EngineEvent) => void>();

  port.onmessage = (message: MessageEvent<EngineResponse | EngineEvent>) => {
    const data = message.data;
    if ("event" in data) {
      for (const listener of listeners) listener(data);
      return;
    }
    const call = pending.get(data.id);
    if (!call) return;
    pending.delete(data.id);
    if ("error" in data) {
      call.reject(
        Object.assign(new Error(data.error.message), { code: data.error.code }),
      );
    } else {
      call.resolve(data.result);
    }
  };

  return {
    request(method, params) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, {
          resolve: resolve as (result: unknown) => void,
          reject,
        });
        port.postMessage({ id, method, params });
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

let root: Root | undefined;

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data !== "engine-port") return;
  const [port] = event.ports;
  if (!port) return;
  root ??= createRoot(document.getElementById("root")!);
  root.render(
    <StrictMode>
      <App engine={connect(port)} />
    </StrictMode>,
  );
});
