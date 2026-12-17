import { describe, expect, it } from "vitest";
import { buildSearchIndex, searchAdmin } from "../src/lib/admin-search";

const index = buildSearchIndex({
  orders: [
    { id: "o1", order_number: "TF-53433", customer_name: "Riya Jain", phone: "+91 98260 12345", delivery_city: "Indore", status: "in_production", sofa_snapshot: { name: "The Malwa Modular" } },
    { id: "o2", order_number: "TF-70001", customer_name: "Old Order", delivery_city: "Ujjain", status: "delivered", deleted_at: "2026-01-01" },
  ],
  customers: [{ id: "c1", full_name: "Riya Jain", email: "riya@example.com", phone: "9826012345", city: "Indore" }],
  products: [{ id: "p1", name: "The Malwa Modular", slug: "malwa-modular", is_published: true }],
  manufacturers: [{ id: "m1", company: "Shree Woodworks", contact_name: "Mahesh", location: "Dewas", status: "active" }],
});
const ids = (query: string) => searchAdmin(index, query).flatMap((g) => g.results.map((r) => `${r.kind}:${r.id}`));

describe("admin search everything", () => {
  it("finds an order by its number and a customer by name in one search", () => {
    expect(ids("tf-53433")).toEqual(["order:o1"]);
    expect(ids("riya")).toEqual(["order:o1", "customer:c1"]);
  });
  it("finds sofas, manufacturers and sections", () => {
    expect(ids("malwa")).toContain("product:p1");
    expect(ids("shree wood")).toEqual(["manufacturer:m1"]);
    expect(ids("coupons")).toEqual(["section:coupons"]);
  });
  it("matches a phone number however it is typed", () => {
    expect(ids("98260-12345")).toEqual(["order:o1", "customer:c1"]);
    expect(ids("+91 9826012345")).toEqual(["order:o1", "customer:c1"]);
  });
  it("requires every word to match and never returns trashed items", () => {
    expect(ids("riya ujjain")).toEqual([]);
    expect(ids("TF-70001")).toEqual([]);
  });
  it("needs at least two characters and caps each group", () => {
    expect(searchAdmin(index, "r")).toEqual([]);
    const many = buildSearchIndex({ orders: Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, order_number: `TF-9${i}`, delivery_city: "Indore" })) });
    const [group] = searchAdmin(many, "indore");
    expect(group?.results).toHaveLength(6);
    expect(group?.total).toBe(20);
  });
});
