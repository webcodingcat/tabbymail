import { describe, expect, it } from "vitest";
import { ServiceClient, deriveMaster, splitMaster } from "../src/index.ts";

interface SentRequest {
  method: string;
  url: string;
  headers: string;
  body: string;
}

function json(status: number, value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("client", () => {
  it("AUTH_01", async () => {
    const username = "alice";
    const password = "correct horse battery staple";
    const salt = new Uint8Array(16).map((_, i) => i + 1);
    // Small KDF parameters keep the test fast; the client must use what prelogin answers.
    const kdf = {
      algorithm: "argon2id" as const,
      memoryKiB: 256,
      passes: 1,
      parallelism: 1,
    };
    const sent: SentRequest[] = [];

    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const body = await request.text();
      sent.push({
        method: request.method,
        url: request.url,
        headers: JSON.stringify([...request.headers.entries()]),
        body,
      });
      const path = new URL(request.url).pathname;
      if (path.endsWith("/auth/prelogin")) {
        return json(200, {
          kdf: { ...kdf, salt: Buffer.from(salt).toString("base64url") },
        });
      }
      if (path.endsWith("/auth/login"))
        return json(200, { csrfToken: "csrf-token" });
      return json(404, { error: { code: "not_found", message: "Not found" } });
    }) as typeof fetch;

    const client = new ServiceClient({
      baseUrl: "http://tabbymail.test",
      fetch: fakeFetch,
    });
    await client.signIn(username, password);

    const prelogin = sent.find((r) =>
      new URL(r.url).pathname.endsWith("/auth/prelogin"),
    );
    const login = sent.find((r) =>
      new URL(r.url).pathname.endsWith("/auth/login"),
    );
    expect(prelogin).toBeDefined();
    expect(login).toBeDefined();
    expect(sent.indexOf(prelogin!)).toBeLessThan(sent.indexOf(login!));
    expect(prelogin!.method).toBe("POST");
    expect(login!.method).toBe("POST");
    expect(JSON.parse(prelogin!.body)).toEqual({ username });

    for (const request of sent) {
      expect(request.body).not.toContain(password);
      expect(request.url).not.toContain(encodeURIComponent(password));
      expect(request.headers).not.toContain(password);
    }

    const { authKey } = splitMaster(
      await deriveMaster(password, { ...kdf, salt }),
    );
    const loginBody = JSON.parse(login!.body) as Record<string, unknown>;
    expect(loginBody.username).toBe(username);
    expect(loginBody.authKey).toBe(Buffer.from(authKey).toString("base64url"));
    expect(Object.keys(loginBody).sort()).toEqual(["authKey", "username"]);
  });
});
