// Messages between the page and the key derivation worker.
export interface KdfRequest {
  password: string;
}

export type KdfResult =
  | { ok: true; milliseconds: number; authKeyPrefix: string }
  | { ok: false; message: string };
