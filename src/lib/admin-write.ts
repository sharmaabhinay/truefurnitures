import { adminEntityMutation } from '@/lib/admin-activity.functions';
import { fsUpdate, fsAdd } from '@/lib/db/firestore';
const tracked=(c:string):c is 'sofas'|'orders'|'profiles'|'manufacturers'=>['sofas','orders','profiles','manufacturers'].includes(c);
/** Explicitly used by staff edit screens, never customer writes. */
export async function auditedUpdate(collection:string,id:string,patch:Record<string,unknown>){
 if(tracked(collection)){await adminEntityMutation({data:{collection,id,patch,reason:'Edited in admin'}});return;}
 await fsUpdate(collection,id,patch);
}
export async function auditedAdd(collection:string,patch:Record<string,unknown>){
 if(collection==='sofas'||collection==='manufacturers')return (await adminEntityMutation({data:{collection,patch,reason:'Created in admin'}})).id;
 return fsAdd(collection,patch);
}
