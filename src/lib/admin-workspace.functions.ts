import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireFirebaseAuth } from "@/lib/auth/firebase-auth-middleware";
import { emptyWorkspace, workspaceSchema, mergeWorkspacePreferences, stageMoveError, orderTransitionError, stageChangeRecords, teamTaskSchema, type WorkOrder } from "@/lib/admin-workspace";
const docId = z.string().regex(/^[A-Za-z0-9_-]+$/).max(128);
export const getWorkspace = createServerFn({method:"GET"}).middleware([requireFirebaseAuth]).handler(async ({context})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server"); await requireWorkspaceStaff(context.userId);
  const {adminGetDoc}=await import("./firebase-admin.server");
  const row=await adminGetDoc("admin_notes",`workspace_${context.userId}`);
  return workspaceSchema.parse(row?.['workspace']??emptyWorkspace());
});
export const saveWorkspace = createServerFn({method:"POST"}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>workspaceSchema.parse(d)).handler(async({context,data})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server"); await requireWorkspaceStaff(context.userId);
  const {adminTransaction}=await import("./firebase-admin.server");
  return adminTransaction(async tx=>{
    const key=`workspace_${context.userId}`;const row=await tx.get("admin_notes",key);
    const workspace=mergeWorkspacePreferences(workspaceSchema.parse(row?.['workspace']??emptyWorkspace()),data);
    tx.set("admin_notes",key,{kind:"workspace",owner_id:context.userId,workspace,updated_at:new Date().toISOString()});
    return workspace;
  });
});
export const bulkOrderAction = createServerFn({method:"POST"}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>z.object({ids:z.array(docId).min(1).max(30),action:z.enum(["stage","assign"]),target:z.string().max(128),reason:z.string().trim().min(3).max(500)}).strict().parse(d)).handler(async({context,data})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server"); await requireWorkspaceStaff(context.userId);
  const {adminTransaction,adminGetDoc}=await import("./firebase-admin.server");
  const profile=await adminGetDoc("profiles",context.userId); const actor=String(profile?.['full_name']??context.email??"Staff");
  const ids=[...new Set(data.ids)]; const at=new Date().toISOString();
  return adminTransaction(async tx=>{
    const orders=[];
    for(const id of ids){ const row=await tx.get("orders",id); if(!row || row['deleted_at']) throw new Error("An order is missing or in Trash. Refresh and retry."); orders.push(row); }
    let manufacturer: Record<string,unknown>|null=null;
    if(data.action==="assign"){
      if(!/^[A-Za-z0-9_-]+$/.test(data.target)) throw new Error("Select a manufacturer.");
      manufacturer=await tx.get("manufacturers",data.target);
      if(!manufacturer || manufacturer['deleted_at'] || manufacturer['status']==="ended") throw new Error("That manufacturer is unavailable.");
    }
    for(const o of orders){
      if(data.action==="stage"){ const err=stageMoveError(o as unknown as WorkOrder,data.target); if(err) throw new Error(`${o['order_number']??"Order"}: ${err}`); }
      else if(["delivered","cancelled","refunded"].includes(String(o['status']))) throw new Error("Only active orders can be assigned.");
    }
    for(const o of orders){
      if(data.action==="stage"){
        const rec=stageChangeRecords(o,data.target,data.reason,{id:context.userId,name:actor},at);
        tx.set("orders",o.id,rec.order);tx.set("order_status_history",crypto.randomUUID(),rec.history);tx.set("admin_notes",`activity_${crypto.randomUUID()}`,rec.activity);
        continue;
      }
      const patch={assigned_manufacturer_id:data.target,manufacturer_id:data.target,assigned_manufacturer:String(manufacturer?.['company']??""),manufacturer_name:String(manufacturer?.['company']??"")};
      tx.set("orders",o.id,{...patch,updated_at:at});
      tx.set("order_status_history",crypto.randomUUID(),{order_id:o.id,user_id:o['user_id']??null,status:o['status'],note:data.reason,created_at:at,actor_id:context.userId,actor_name:actor,action:data.action,previous_status:o['status']});
      tx.set("admin_notes",`activity_${crypto.randomUUID()}`,{kind:"activity_event",item_kind:"order",item_id:o.id,item_label:o['order_number']??o.id,action:"Manufacturer assigned",before:o['assigned_manufacturer_id']??"Unassigned",after:data.target,reason:data.reason,actor_id:context.userId,actor_name:actor,created_at:at});
    }
    return {count:orders.length};
  });
});
/** A single order's stage change from its own page: same rules, history and audit as the board. */
export const moveOrderStage = createServerFn({method:"POST"}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>z.object({id:docId,target:z.string().min(1).max(40),note:z.string().trim().max(500)}).strict().parse(d)).handler(async({context,data})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server"); await requireWorkspaceStaff(context.userId);
  const {adminTransaction,adminGetDoc}=await import("./firebase-admin.server");
  const profile=await adminGetDoc("profiles",context.userId); const actor=String(profile?.['full_name']??context.email??"Staff");
  const at=new Date().toISOString();
  return adminTransaction(async tx=>{
    const o=await tx.get("orders",data.id);
    if(!o) throw new Error("This order no longer exists. Refresh and retry.");
    const err=orderTransitionError(o as unknown as WorkOrder,data.target,data.note); if(err) throw new Error(err);
    const rec=stageChangeRecords(o,data.target,data.note,{id:context.userId,name:actor},at);
    tx.set("orders",o.id,rec.order);tx.set("order_status_history",crypto.randomUUID(),rec.history);tx.set("admin_notes",`activity_${crypto.randomUUID()}`,rec.activity);
    return {status:data.target};
  });
});
export const listWorkspaceActivity=createServerFn({method:"GET"}).middleware([requireFirebaseAuth]).handler(async({context})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server"); await requireWorkspaceStaff(context.userId);
  const {adminQuery}=await import("./firebase-admin.server");
  const rows=(await adminQuery("admin_notes",[],{limit:300,orderBy:{field:"created_at",desc:true}})).filter(r=>r["kind"]==="activity_event").slice(0,200);
  return rows;
});
export const getWorkspaceTeam=createServerFn({method:"GET"}).middleware([requireFirebaseAuth]).handler(async({context})=>{
 const {requireWorkspaceStaff}=await import("./admin-workspace.server");await requireWorkspaceStaff(context.userId);
 const {adminQuery,adminGetDoc}=await import("./firebase-admin.server");const roles=await adminQuery("user_roles");
 const staff=roles.filter(r=>["admin","staff"].includes(String(r['role'])));
 const rows=await Promise.all(staff.slice(0,100).map(async r=>{const uid=String(r['user_id']??r.id);const profile=await adminGetDoc("profiles",uid);return {uid,name:String(profile?.['full_name']??r['name']??r['email']??"Staff"),role:String(r['role'])};}));
 return rows;
});

export const saveTeamTask=createServerFn({method:"POST"}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>teamTaskSchema.parse(d)).handler(async({context,data})=>{
 const {requireWorkspaceStaff}=await import("./admin-workspace.server");await requireWorkspaceStaff(context.userId);
 const {adminGetDoc,adminSetDoc,adminAddDoc}=await import("./firebase-admin.server");
 if(data.assigned_to)await requireWorkspaceStaff(data.assigned_to);
 const at=new Date().toISOString();const {id,...fields}=data;
 if(id){const current=await adminGetDoc("admin_todos",id);if(!current)throw new Error("Task no longer exists.");await adminSetDoc("admin_todos",id,{...fields,notified:current['reminder_at']===data.reminder_at?current['notified']??false:false,updated_at:at});return {id};}
 const newId=await adminAddDoc("admin_todos",{...fields,done:false,notified:false,created_by:context.userId,created_at:at});return {id:newId};
});

export const recordWorkspaceVisit = createServerFn({method:"POST"}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>z.object({id:docId,kind:z.enum(["order","customer","manufacturer"])}).strict().parse(d)).handler(async({context,data})=>{
  const {requireWorkspaceStaff}=await import("./admin-workspace.server");await requireWorkspaceStaff(context.userId);
  const {adminGetDoc,adminTransaction}=await import("./firebase-admin.server");
  const row=await adminGetDoc(data.kind==="order"?"orders":data.kind==="customer"?"profiles":"manufacturers",data.id);
  if(!row||row['deleted_at'])throw new Error("This recently opened item is unavailable.");
  const entry={...data,label:String(row['order_number']??row['full_name']??row['company']??data.id).slice(0,150)};
  return adminTransaction(async tx=>{
    const key=`workspace_${context.userId}`;const stored=await tx.get("admin_notes",key);
    const workspace=workspaceSchema.parse(stored?.['workspace']??emptyWorkspace());
    workspace.recent=[entry,...workspace.recent.filter(r=>!(r.id===entry.id&&r.kind===entry.kind))].slice(0,8);
    tx.set("admin_notes",key,{kind:"workspace",owner_id:context.userId,workspace,updated_at:new Date().toISOString()});
    return workspace;
  });
});
