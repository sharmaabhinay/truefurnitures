import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireFirebaseAuth } from '@/lib/auth/firebase-auth-middleware';
const keySchema=z.string().regex(/^[A-Za-z0-9_-]+$/).max(160);
export const getAdminDraft=createServerFn({method:'GET'}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>z.object({key:keySchema}).strict().parse(d)).handler(async({context,data})=>{
 const {requireWorkspaceStaff}=await import('./admin-workspace.server');await requireWorkspaceStaff(context.userId);
 const {adminGetDoc}=await import('./firebase-admin.server');const row=await adminGetDoc('admin_notes',`draft_${context.userId}_${data.key}`);
 return row?{snapshotJson:JSON.stringify(row['snapshot']??null),updated_at:String(row['updated_at'])}:null;
});
export const saveAdminDraft=createServerFn({method:'POST'}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>z.object({key:keySchema,snapshot:z.record(z.string(),z.unknown()).nullable()}).strict().refine(d=>JSON.stringify(d.snapshot).length<150000,'Draft is too large.').parse(d)).handler(async({context,data})=>{
 const {requireWorkspaceStaff}=await import('./admin-workspace.server');await requireWorkspaceStaff(context.userId);
 const {adminSetDoc,adminDeleteDoc}=await import('./firebase-admin.server');const id=`draft_${context.userId}_${data.key}`;
 if(data.snapshot===null)await adminDeleteDoc('admin_notes',id);else await adminSetDoc('admin_notes',id,{kind:'recoverable_draft',owner_id:context.userId,snapshot:data.snapshot,updated_at:new Date().toISOString()});
 return {ok:true};
});
