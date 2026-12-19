import { createServerFn } from '@tanstack/react-start';
import { requireFirebaseAuth } from '@/lib/auth/firebase-auth-middleware';
import { entityMutationSchema } from '@/lib/admin-activity';
export const adminEntityMutation=createServerFn({method:'POST'}).middleware([requireFirebaseAuth]).inputValidator((d:unknown)=>entityMutationSchema.parse(d)).handler(async({context,data})=>{
 const {requireWorkspaceStaff}=await import('./admin-workspace.server');await requireWorkspaceStaff(context.userId);
 const {writeAuditedEntity}=await import('./admin-activity.server');return writeAuditedEntity(context.userId,context.email,data.collection,data.id,data.patch,data.reason);
});
