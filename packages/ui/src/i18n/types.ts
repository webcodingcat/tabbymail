import type { resources } from "./resources/index.js";

/**
 * The shape of an English resource with every text widened to `string`, so
 * the German resource must have exactly the same keys.
 */
export type Messages<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : Messages<T[K]>;
};

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "blocks";
    resources: (typeof resources)["en"];
  }
}
