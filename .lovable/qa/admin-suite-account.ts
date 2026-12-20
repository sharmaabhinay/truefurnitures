import { adminCreateUser, adminSetDoc, adminDeleteDoc, adminDeleteUser, setUserRole, adminQuery, adminListUsers } from '/dev-server/src/lib/firebase-admin.server.ts';
const file='/tmp/browser/admin-suite/account.json';
async function remove(uid:string){
 for(const col of ['orders','showroom_bookings','admin_todos'])for(const r of await adminQuery(col))if(r['user_id']===uid||r['created_by']===uid)await adminDeleteDoc(col,r.id);
 for(const r of await adminQuery('admin_notes'))if(r['owner_id']===uid||r['actor_id']===uid||r['created_by']===uid)await adminDeleteDoc('admin_notes',r.id);
 for(const r of await adminQuery('order_status_history'))if(r['actor_id']===uid||r['user_id']===uid)await adminDeleteDoc('order_status_history',r.id);
 for(const col of ['sofas','manufacturers'])for(const r of await adminQuery(col))if(r['qa_owner']===uid||r['name']==='QA Draft Sofa'||r['company']==='QA Workshop')await adminDeleteDoc(col,r.id);
 await adminDeleteDoc('profiles',uid);await adminDeleteDoc('user_roles',uid);await adminDeleteUser(uid);
}
if(process.argv[2]==='setup'){
 for(const u of await adminListUsers())if(u.email?.startsWith('admin-check-')&&u.email.endsWith('@example.com'))await remove(u.uid);
 const email=`admin-check-${crypto.randomUUID()}@example.com`;const password=crypto.randomUUID()+crypto.randomUUID();const uid=await adminCreateUser(email,password,'Admin Check');await adminSetDoc('profiles',uid,{id:uid,full_name:'Admin Check',email});await adminSetDoc('user_roles',uid,{user_id:uid,role:'admin'});await setUserRole(uid,'admin');
 const m=crypto.randomUUID(),sofa=crypto.randomUUID(),o1=crypto.randomUUID(),o2=crypto.randomUUID(),booking=crypto.randomUUID();const at='2026-12-01T10:00:00Z';
 await adminSetDoc('manufacturers',m,{company:'QA Workshop',contact_name:'QA Team',status:'active',created_at:at,qa_owner:uid});await adminSetDoc('sofas',sofa,{name:'QA Draft Sofa',slug:'qa-draft-sofa',base_price:68000,is_published:false,status:'draft',sort_order:999,created_at:at,qa_owner:uid});
 for(const [id,number,paid] of [[o1,'TF-QA-ADMIN-ONE',13600],[o2,'TF-QA-ADMIN-TWO',0]] as const)await adminSetDoc('orders',id,{order_number:number,user_id:uid,customer_name:'Admin Check',sofa_id:sofa,sofa_snapshot:{name:'QA Draft Sofa',quantity:1},total:68000,subtotal:68000,deposit_paid:paid,balance_due:68000-paid,status:'in_production',delivery_city:'Indore',phone:'7773896496',expected_delivery_date:'2026-12-10',created_at:at});
 await adminSetDoc('showroom_bookings',booking,{user_id:uid,name:'QA Visit',status:'pending',preferred_date:'2026-12-20',city:'Indore',created_at:at});await Bun.write(file,JSON.stringify({uid,email,password,m,sofa,o1,o2,booking}));console.log('Isolated test account ready.');
}else{const a=await Bun.file(file).json();await remove(a.uid);console.log('Temporary account and isolated test data removed.');}
