import { z } from "zod";
import { ORDER_STATUS_STEPS } from "@/lib/format";
export type WorkOrder = { id: string; order_number?: string; status?: string; deleted_at?: string | null; total?: number; deposit_paid?: number; expected_delivery_date?: string | null; assigned_manufacturer_id?: string | null; manufacturer_id?: string | null; assigned_craftsman?: string | null; delivery_city?: string; customer_name?: string; sofa_snapshot?: { name?: string }; created_at?: string };
export type WorkBooking = { id: string; name?: string; full_name?: string; status?: string; deleted_at?: string | null; preferred_date?: string; visit_date?: string; date?: string; city?: string; created_at?: string };
export const inactiveOrder = (o: WorkOrder) => !!o.deleted_at || ["delivered", "cancelled", "refunded"].includes(o.status ?? "");
export const dayKey = (value: string | null | undefined) => value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : "";
export const todayLocal = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
export type AttentionItem = { id: string; kind: "order" | "booking"; title: string; reason: string; priority: number; date: string };
export function needsAttention(orders: WorkOrder[], bookings: WorkBooking[], today: string): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const o of orders) {
    if (inactiveOrder(o)) continue;
    const reasons: string[] = [];
    const eta = dayKey(o.expected_delivery_date);
    if (eta && eta < today) reasons.push("Overdue delivery");
    if (o.status === "pending_deposit") reasons.push("Awaiting deposit");
    if (!["pending_deposit", "cancellation_requested", "refund_requested"].includes(o.status ?? "") && !o.assigned_manufacturer_id && !o.manufacturer_id && !o.assigned_craftsman) reasons.push("Unassigned production");
    if (["cancellation_requested", "refund_requested"].includes(o.status ?? "")) reasons.push("Customer request");
    if (reasons.length) items.push({ id: o.id, kind: "order", title: o.order_number ?? "Order", reason: reasons.join(" · "), priority: reasons.includes("Overdue delivery") || reasons.includes("Customer request") ? 0 : 1, date: eta || dayKey(o.created_at) });
  }
  for (const b of bookings) if (!b.deleted_at && ["pending", "follow_up"].includes(b.status ?? "")) items.push({ id: b.id, kind: "booking", title: b.name ?? b.full_name ?? "Quote request", reason: b.status === "follow_up" ? "Follow-up needed" : "Unanswered enquiry", priority: 2, date: dayKey(b.created_at) });
  return items.sort((a,b)=>a.priority-b.priority || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
export function stageMoveError(order: WorkOrder, target: string): string | null {
  if (inactiveOrder(order)) return "This order is no longer active.";
  const from = ORDER_STATUS_STEPS.findIndex(s=>s.key===order.status);
  const to = ORDER_STATUS_STEPS.findIndex(s=>s.key===target);
  if (from < 0 || to !== from + 1) return "Move an order forward one stage at a time.";
  if (!(Number(order.total) > 0) || Number(order.deposit_paid ?? 0) < Math.round(Number(order.total)*0.2)) return "Record the 20% deposit before advancing this order.";
  return null;
}
export const orderFilterSchema = z.object({ q: z.string().max(200).default(""), status: z.string().max(40).default("all"), city: z.string().max(100).default("all"), from: z.string().max(10).default(""), to: z.string().max(10).default("") }).strict();
export type OrderFilter = z.infer<typeof orderFilterSchema>;
export function matchesOrderFilter(o: WorkOrder & Record<string, unknown>, f: OrderFilter): boolean {
  if (o.deleted_at) return false;
  if (f.status !== "all" && o.status !== f.status) return false;
  if (f.city !== "all" && o.delivery_city !== f.city) return false;
  const eta = dayKey(o.expected_delivery_date);
  if (f.from && (!eta || eta < f.from)) return false;
  if (f.to && (!eta || eta > f.to)) return false;
  const hay = [o.order_number,o.delivery_city,o.customer_name,o['phone'],o.sofa_snapshot?.name].join(" ").toLowerCase();
  return !f.q.trim() || f.q.toLowerCase().trim().split(/\s+/).every(t=>hay.includes(t));
}
export const workspaceSchema = z.object({
  pins: z.array(z.string().max(50)).max(10).default([]),
  recent: z.array(z.object({ kind: z.enum(["order","customer","manufacturer","section"]), id: z.string().regex(/^[A-Za-z0-9_-]+$/).max(128), label: z.string().max(150) })).max(8).default([]),
  filters: z.array(z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(60), filter: orderFilterSchema })).max(20).default([]),
}).strict();
export type Workspace = z.infer<typeof workspaceSchema>;
export const emptyWorkspace = (): Workspace => ({pins:[], recent:[], filters:[]});
export const calendarItems = (orders: WorkOrder[], bookings: WorkBooking[]) => [
  ...orders.filter(o=>!o.deleted_at && !["cancelled","refunded"].includes(o.status??"") && dayKey(o.expected_delivery_date)).map(o=>({id:o.id,kind:"order" as const,date:dayKey(o.expected_delivery_date),title:o.order_number??"Order",city:o.delivery_city??"",detail:o.sofa_snapshot?.name??"Sofa delivery",status:o.status??""})),
  ...bookings.filter(b=>!b.deleted_at && !["cancelled","completed"].includes(b.status??"") && dayKey(b.preferred_date??b.visit_date??b.date)).map(b=>({id:b.id,kind:"booking" as const,date:dayKey(b.preferred_date??b.visit_date??b.date),title:b.name??b.full_name??"Visit",city:b.city??"",detail:"Showroom visit",status:b.status??""})),
].sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title));
export const teamTaskSchema = z.object({ id:z.string().regex(/^[A-Za-z0-9_-]+$/).max(128).optional(), title:z.string().trim().min(1).max(200), assigned_to:z.string().regex(/^[A-Za-z0-9_-]*$/).max(128), priority:z.enum(["low","normal","high","urgent"]), reminder_at:z.string().datetime().nullable() }).strict();
export function taskAssignmentError(assignee:string,team:string[]):string|null {return assignee&&!team.includes(assignee)?"Choose a current staff member.":null;}

export function shouldReceiveTaskReminder(assignedTo:string|undefined,userId:string):boolean{return !assignedTo||assignedTo===userId;}

/** Preferences never erase visits recorded while an older editor was open. */
export function mergeWorkspacePreferences(saved:Workspace,incoming:Workspace):Workspace {
 const recent=[...saved.recent,...incoming.recent].filter((r,i,all)=>all.findIndex(other=>other.kind===r.kind&&other.id===r.id)===i).slice(0,8);
 return {...incoming,recent};
}

export function shouldWarnUnsavedDraft(dirty:boolean,paused:boolean):boolean{return dirty&&!paused;}
