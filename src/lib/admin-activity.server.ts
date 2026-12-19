import { adminTransaction, adminGetDoc } from '@/lib/firebase-admin.server';
import { activityChanges } from '@/lib/admin-activity';
export async function writeAuditedEntity(uid:string,email:string|null,collection:string,id:string|undefined,patch:Record<string,unknown>,reason:string){
 const profile=await adminGetDoc('profiles',uid); const actor=String(profile?.['full_name']??email??'Staff'); const key=id??crypto.randomUUID();const at=new Date().toISOString();
 return adminTransaction(async tx=>{
  const before=id?await tx.get(collection,key):null;
  if(id&&!before)throw new Error('This record no longer exists.');
  const changes=activityChanges(before??{},patch);
  tx.set(collection,key,{...patch,updated_at:at,...(!id?{created_at:at}:{})});
  if(changes.length)tx.set('admin_notes',`activity_${crypto.randomUUID()}`,{kind:'activity_event',item_kind:collection==='sofas'?'product':collection==='profiles'?'customer':collection==='orders'?'order':'manufacturer',item_id:key,item_label:String(patch['name']??patch['company']??patch['full_name']??before?.['order_number']??before?.['name']??before?.['full_name']??before?.['company']??key),action:id?'Record updated':'Record created',changes,reason,actor_id:uid,actor_name:actor,created_at:at});
  return {id:key};
 });
}
