import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({staff:vi.fn(),get:vi.fn(),set:vi.fn(),adminGetDoc:vi.fn(),tx:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>({middleware(){return this;},inputValidator(){return this;},handler(fn:unknown){return fn;}})}));
vi.mock('../src/lib/auth/firebase-auth-middleware',()=>({requireFirebaseAuth:{}}));
vi.mock('../src/lib/admin-workspace.server',()=>({requireWorkspaceStaff:mocks.staff}));
vi.mock('../src/lib/firebase-admin.server',()=>({adminTransaction:mocks.tx,adminGetDoc:mocks.adminGetDoc}));
import { bulkOrderAction,recordWorkspaceVisit,moveOrderStage } from '../src/lib/admin-workspace.functions';
const run=bulkOrderAction as unknown as (input:{context:{userId:string;email:string};data:{ids:string[];action:'stage'|'assign';target:string;reason:string}})=>Promise<{count:number}>;
const base={context:{userId:'staff',email:'staff@example.com'},data:{ids:['one','two'],action:'stage' as const,target:'quality_check',reason:'Quality check ready'}};
beforeEach(()=>{vi.resetAllMocks();mocks.staff.mockResolvedValue(undefined);mocks.adminGetDoc.mockResolvedValue({full_name:'Team member'});mocks.tx.mockImplementation(async fn=>fn({get:mocks.get,set:mocks.set}));});
describe('protected atomic bulk actions',()=>{
 it('rejects non-staff before any order is read or written',async()=>{mocks.staff.mockRejectedValue(new Error('Staff access required.'));await expect(run(base)).rejects.toThrow('Staff access');expect(mocks.tx).not.toHaveBeenCalled();});
 it('writes nothing when one selected order has no deposit',async()=>{mocks.get.mockImplementation(async (_col,id)=>({id,order_number:id,status:'in_production',total:68000,deposit_paid:id==='one'?13600:0}));await expect(run(base)).rejects.toThrow('20%');expect(mocks.set).not.toHaveBeenCalled();});
 it('writes orders, status history and actor-attributed audit together',async()=>{mocks.get.mockImplementation(async(_col,id)=>({id,order_number:id,user_id:'customer',status:'in_production',total:68000,deposit_paid:13600}));expect(await run(base)).toEqual({count:2});expect(mocks.set.mock.calls.filter(c=>c[0]==='orders')).toHaveLength(2);expect(mocks.set.mock.calls.filter(c=>c[0]==='order_status_history')).toHaveLength(2);const events=mocks.set.mock.calls.filter(c=>c[0]==='admin_notes');expect(events).toHaveLength(2);expect(events[0]?.[2]).toMatchObject({actor_id:'staff',actor_name:'Team member',reason:'Quality check ready'});});
});

it('records the captured visit for the caller and retains saved filters/pins',async()=>{
 mocks.adminGetDoc.mockResolvedValue({order_number:'TF-QA-ONE'});
 mocks.get.mockResolvedValue({workspace:{pins:['calendar'],recent:[],filters:[]}});
 const call=recordWorkspaceVisit as unknown as (i:{context:{userId:string;email:string};data:{id:string;kind:'order'}})=>Promise<{pins:string[];recent:{id:string;label:string}[]}>;
 const result=await call({context:base.context,data:{id:'one',kind:'order'}});
 expect(result.pins).toEqual(['calendar']);expect(result.recent).toEqual([{id:'one',kind:'order',label:'TF-QA-ONE'}]);
 expect(mocks.set).toHaveBeenCalledWith('admin_notes','workspace_staff',expect.objectContaining({owner_id:'staff',kind:'workspace'}));
});

describe('single order stage change from the order page',()=>{
 const move=moveOrderStage as unknown as (i:{context:{userId:string;email:string};data:{id:string;target:string;note:string}})=>Promise<{status:string}>;
 const paid={id:'one',order_number:'TF-1',user_id:'customer',status:'in_production',total:68000,deposit_paid:13600};
 it('rejects non-staff before the order is read',async()=>{mocks.staff.mockRejectedValue(new Error('Staff access required.'));await expect(move({context:base.context,data:{id:'one',target:'quality_check',note:''}})).rejects.toThrow('Staff access');expect(mocks.tx).not.toHaveBeenCalled();});
 it('writes nothing for a skipped stage or a missing deposit',async()=>{
  mocks.get.mockResolvedValue(paid);await expect(move({context:base.context,data:{id:'one',target:'delivered',note:'Skip'}})).rejects.toThrow('one stage');
  mocks.get.mockResolvedValue({...paid,deposit_paid:0});await expect(move({context:base.context,data:{id:'one',target:'quality_check',note:''}})).rejects.toThrow('20%');
  expect(mocks.set).not.toHaveBeenCalled();
 });
 it('writes the order, its history and the audit entry together',async()=>{
  mocks.get.mockResolvedValue(paid);expect(await move({context:base.context,data:{id:'one',target:'quality_check',note:''}})).toEqual({status:'quality_check'});
  expect(mocks.set.mock.calls.map(c=>c[0])).toEqual(['orders','order_status_history','admin_notes']);
  expect(mocks.set.mock.calls[0]?.[2]).toMatchObject({status:'quality_check'});
  expect(mocks.set.mock.calls[1]?.[2]).toMatchObject({previous_status:'in_production',actor_name:'Team member'});
 });
});
