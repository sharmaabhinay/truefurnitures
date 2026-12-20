import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({staff:vi.fn(),get:vi.fn(),set:vi.fn(),adminGetDoc:vi.fn(),tx:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>({middleware(){return this;},inputValidator(){return this;},handler(fn:unknown){return fn;}})}));
vi.mock('../src/lib/auth/firebase-auth-middleware',()=>({requireFirebaseAuth:{}}));
vi.mock('../src/lib/admin-workspace.server',()=>({requireWorkspaceStaff:mocks.staff}));
vi.mock('../src/lib/firebase-admin.server',()=>({adminTransaction:mocks.tx,adminGetDoc:mocks.adminGetDoc}));
import { bulkOrderAction } from '../src/lib/admin-workspace.functions';
const run=bulkOrderAction as unknown as (input:{context:{userId:string;email:string};data:{ids:string[];action:'stage'|'assign';target:string;reason:string}})=>Promise<{count:number}>;
const base={context:{userId:'staff',email:'staff@example.com'},data:{ids:['one','two'],action:'stage' as const,target:'quality_check',reason:'Quality check ready'}};
beforeEach(()=>{vi.resetAllMocks();mocks.staff.mockResolvedValue(undefined);mocks.adminGetDoc.mockResolvedValue({full_name:'Team member'});mocks.tx.mockImplementation(async fn=>fn({get:mocks.get,set:mocks.set}));});
describe('protected atomic bulk actions',()=>{
 it('rejects non-staff before any order is read or written',async()=>{mocks.staff.mockRejectedValue(new Error('Staff access required.'));await expect(run(base)).rejects.toThrow('Staff access');expect(mocks.tx).not.toHaveBeenCalled();});
 it('writes nothing when one selected order has no deposit',async()=>{mocks.get.mockImplementation(async (_col,id)=>({id,order_number:id,status:'in_production',total:68000,deposit_paid:id==='one'?13600:0}));await expect(run(base)).rejects.toThrow('20%');expect(mocks.set).not.toHaveBeenCalled();});
 it('writes orders, status history and actor-attributed audit together',async()=>{mocks.get.mockImplementation(async(_col,id)=>({id,order_number:id,user_id:'customer',status:'in_production',total:68000,deposit_paid:13600}));expect(await run(base)).toEqual({count:2});expect(mocks.set.mock.calls.filter(c=>c[0]==='orders')).toHaveLength(2);expect(mocks.set.mock.calls.filter(c=>c[0]==='order_status_history')).toHaveLength(2);const events=mocks.set.mock.calls.filter(c=>c[0]==='admin_notes');expect(events).toHaveLength(2);expect(events[0]?.[2]).toMatchObject({actor_id:'staff',actor_name:'Team member',reason:'Quality check ready'});});
});
