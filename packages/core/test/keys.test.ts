import { describe, expect, it } from "vitest";
import { recoveryCode } from "../src/index.ts";

describe("keys", () => {
  it("REC_01", () => {
    const code = recoveryCode.generate();
    expect(code).toMatch(/^[A-Z2-7]{32}$/);
    expect(recoveryCode.generate()).not.toBe(code);

    const formatted = recoveryCode.format(code);
    const groups = formatted.split(" ");
    expect(groups).toHaveLength(8);
    for (const group of groups) expect(group).toMatch(/^[A-Z2-7]{4}$/);
    expect(groups.join("")).toBe(code);

    expect(recoveryCode.lastGroup(code)).toBe(groups[7]);

    const bytes = recoveryCode.parse(code);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes).toHaveLength(20);
    expect(recoveryCode.parse(formatted)).toEqual(bytes);
    const typed = groups
      .join("-")
      .toLowerCase()
      .replace(/-(?=.)/, " - ");
    expect(recoveryCode.parse(` ${typed} `)).toEqual(bytes);

    // Base32 (RFC 4648 alphabet): all "A" is zero bits, all "7" is one bits.
    expect(recoveryCode.parse("A".repeat(32))).toEqual(new Uint8Array(20));
    expect(recoveryCode.parse("7".repeat(32))).toEqual(
      new Uint8Array(20).fill(0xff),
    );

    expect(() => recoveryCode.parse(code.slice(0, 31))).toThrow();
    expect(() => recoveryCode.parse(`${code}A`)).toThrow();
    expect(() => recoveryCode.parse("")).toThrow();
    for (const wrong of ["0", "1", "8", "9", "!"]) {
      expect(() => recoveryCode.parse(`${wrong}${code.slice(1)}`)).toThrow();
    }

    const first = recoveryCode.derive(bytes);
    const second = recoveryCode.derive(recoveryCode.parse(formatted));
    expect(second.recoveryKek).toEqual(first.recoveryKek);
    expect(second.recoveryProof).toEqual(first.recoveryProof);
    expect(first.recoveryKek.length).toBeGreaterThan(0);
    expect(first.recoveryProof.length).toBeGreaterThan(0);
    expect(first.recoveryKek).not.toEqual(first.recoveryProof);
  });
});
