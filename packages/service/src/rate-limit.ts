import type { Clock } from "./types.js";

export const SIGN_IN_WINDOW_MS = 15 * 60_000;
/** Failed sign-ins per lower-case user name within the window. */
export const FAILURES_PER_NAME = 5;
/** Sign-in attempts per client address within the window. */
export const ATTEMPTS_PER_ADDRESS = 20;

/** Counts events per key within a sliding window, in memory. */
class Window {
  private readonly events = new Map<string, number[]>();
  private lastSweep: number;

  constructor(
    private readonly clock: Clock,
    private readonly limit: number,
  ) {
    this.lastSweep = clock.now();
  }

  private recent(key: string, now: number): number[] {
    const kept = (this.events.get(key) ?? []).filter(
      (time) => now - time < SIGN_IN_WINDOW_MS,
    );
    if (kept.length > 0) this.events.set(key, kept);
    else this.events.delete(key);
    return kept;
  }

  full(key: string): boolean {
    const now = this.clock.now();
    this.sweep(now);
    return this.recent(key, now).length >= this.limit;
  }

  add(key: string): void {
    const now = this.clock.now();
    this.events.set(key, [...this.recent(key, now), now]);
  }

  // Drops keys that were not seen again, so the maps do not grow forever.
  private sweep(now: number): void {
    if (now - this.lastSweep < SIGN_IN_WINDOW_MS) return;
    this.lastSweep = now;
    for (const key of [...this.events.keys()]) this.recent(key, now);
  }
}

/** An IPv4-mapped IPv6 address counts as its IPv4 address. */
export function normaliseAddress(address: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  return mapped?.[1] ?? address.toLowerCase();
}

/** The sign-in limits per user name and per client address. */
export class SignInLimits {
  private readonly failures: Window;
  private readonly attempts: Window;

  constructor(clock: Clock) {
    this.failures = new Window(clock, FAILURES_PER_NAME);
    this.attempts = new Window(clock, ATTEMPTS_PER_ADDRESS);
  }

  /** Whether an attempt is refused; otherwise it counts for the address. */
  refuse(username: string, address: string): boolean {
    const name = username.toLowerCase();
    const client = normaliseAddress(address);
    if (this.failures.full(name) || this.attempts.full(client)) return true;
    this.attempts.add(client);
    return false;
  }

  failed(username: string): void {
    this.failures.add(username.toLowerCase());
  }
}
