import { expect, it } from "vitest";
import { pickJson } from "../src/lib/mcp/json";

it("returns only allowlisted JSON fields without exposing extra customer data", () => {
  expect(pickJson({ name: "Malwa", price: 68000, secret: "private", absent: undefined }, ["name", "price", "absent"])).toEqual({ name: "Malwa", price: 68000 });
});
it("rejects non-JSON values instead of casting unknown tool output", () => {
  expect(() => pickJson({ price: Infinity }, ["price"])).toThrow();
  expect(() => pickJson({ config: { value: () => 1 } }, ["config"])).toThrow();
});