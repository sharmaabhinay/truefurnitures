import { z } from "zod";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Only explicit, JSON-safe fields enter external tool responses. */
export function pickJson(row: Record<string, unknown>, keys: readonly string[]): Record<string, JsonValue> {
  const output: Record<string, JsonValue> = {};
  for (const key of keys) {
    if (!(key in row) || row[key] === undefined) continue;
    output[key] = z.json().parse(row[key]);
  }
  return output;
}