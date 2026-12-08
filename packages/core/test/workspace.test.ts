import { describe, expect, it } from "vitest";

describe("workspace", () => {
  it("loads the core package", async () => {
    const core = await import("../src/index.ts");
    expect(core).toBeDefined();
  });
});
