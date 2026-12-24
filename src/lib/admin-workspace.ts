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
  if (depositShort(order)) return "Record the 20% deposit before advancing this order.";
  return null;
}
const depositShort = (o: WorkOrder) => !(Number(o.total) > 0) || Number(o.deposit_paid ?? 0) < Math.round(Number(o.total)*0.2);
const REQUEST_STATUSES = ["cancellation_requested", "refund_requested"];
/**
 * The one rule for a single order's stage change, used by the order page.
 * Forward moves follow the Production board (one step, deposit recorded);
 * corrections, cancellations and declined requests need a written note.
 */
export function orderTransitionError(order: WorkOrder, target: string, note: string): string | null {
  const status = order.status ?? "";
  const needNote = note.trim().length >= 3 ? null : "Add a short note explaining this change.";
  if (order.deleted_at) return "This order is in Trash.";
  if (target === status) return "The order is already at this stage.";
  if (target === "refunded") return "Move the order to Refund Requested, then use Mark refunded to record the amount.";
  if (["cancelled", "refunded"].includes(status)) return "This order is no longer active.";
  if (target === "refund_requested") return Number(order.deposit_paid ?? 0) > 0 ? needNote : "No payment is recorded to refund.";
  if (status === "delivered") return "This order is no longer active.";
  const from = ORDER_STATUS_STEPS.findIndex(s=>s.key===status);
  const to = ORDER_STATUS_STEPS.findIndex(s=>s.key===target);
  if (target === "cancelled") return status === "refund_requested" ? "Settle the refund request before cancelling." : needNote;
  if (target === "cancellation_requested") return from < 0 ? "Settle the open customer request first." : needNote;
  if (to < 0) return "Choose a valid stage.";
  if (REQUEST_STATUSES.includes(status)) return to > 0 && depositShort(order) ? "Record the 20% deposit before advancing this order." : needNote;
  if (to === from + 1) return stageMoveError(order, target);
  if (to === from - 1) return needNote;
  return "Move an order one stage at a time.";
}
type StageOrder = { id: string } & Record<string, unknown>;
/** The records every staff stage change writes together, whichever screen made it. */
export function stageChangeRecords(o: StageOrder, target: string, note: string, actor: { id: string; name: string }, at: string) {
  return {
    order: { status: target, updated_at: at, ...(target === "cancelled" ? { cancelled_at: at } : {}) },
    history: { order_id: o.id, user_id: o['user_id'] ?? null, status: target, note: note || null, created_at: at, actor_id: actor.id, actor_name: actor.name, action: "stage", previous_status: o['status'] ?? null },
    activity: { kind: "activity_event", item_kind: "order", item_id: o.id, item_label: o['order_number'] ?? o.id, action: "Order stage changed", before: o['status'] ?? null, after: target, reason: note, actor_id: actor.id, actor_name: actor.name, created_at: at },
  };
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
