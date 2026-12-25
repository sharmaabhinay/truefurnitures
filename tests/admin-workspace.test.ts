import { shouldWarnUnsavedDraft } from "../src/lib/admin-workspace";
import { mergeWorkspacePreferences } from "../src/lib/admin-workspace";
import { describe,expect,it } from 'vitest';
import { shouldReceiveTaskReminder,needsAttention,stageMoveError,orderTransitionError,stageChangeRecords,matchesOrderFilter,calendarItems,workspaceSchema,teamTaskSchema,taskAssignmentError,type WorkOrder } from '../src/lib/admin-workspace';
import { entityMutationSchema,activityChanges } from '../src/lib/admin-activity';
const order:WorkOrder={id:'one',order_number:'TF-123',status:'in_production',total:68000,deposit_paid:13600,expected_delivery_date:'2026-12-10',delivery_city:'Indore'};
describe('admin daily-work rules',()=>{
 it('puts overdue deliveries first and includes deposit, assignment and unanswered enquiries',()=>{
 const items=needsAttention([order,{...order,id:'two',status:'pending_deposit',expected_delivery_date:'2027-01-01'}],[{id:'quote',name:'Riya',status:'pending'}],'2026-12-16');
 expect(items[0]?.reason).toBe('Overdue delivery · Unassigned production');expect(items[1]?.reason).toBe('Awaiting deposit');expect(items[2]?.reason).toBe('Unanswered enquiry');
 });
 it('excludes completed and trashed orders from attention',()=>{expect(needsAttention([{...order,status:'delivered'},{...order,deleted_at:'today'}],[],'2026-12-16')).toEqual([]);});
 it('allows one forward stage only with the recorded 20% deposit',()=>{expect(stageMoveError(order,'quality_check')).toBeNull();expect(stageMoveError({...order,deposit_paid:13599},'quality_check')).toContain('20%');expect(stageMoveError(order,'delivered')).toContain('one stage');expect(stageMoveError(order,'confirmed')).toContain('one stage');});
 it('never advances ended orders',()=>{expect(stageMoveError({...order,status:'cancelled'},'delivered')).toContain('no longer active');});
 it('restores order filters including city, status and delivery dates',()=>{const f={q:'TF-123',status:'in_production',city:'Indore',from:'2026-12-01',to:'2026-12-31'};expect(matchesOrderFilter({...order},f)).toBe(true);expect(matchesOrderFilter({...order,delivery_city:'Ujjain'},f)).toBe(false);expect(matchesOrderFilter({...order,expected_delivery_date:null},f)).toBe(false);});
 it('combines dated deliveries and visits and excludes undated and cancelled entries',()=>{const items=calendarItems([order,{...order,id:'x',status:'cancelled'}],[{id:'visit',preferred_date:'2026-12-11',name:'Riya'},{id:'undated'}]);expect(items.map(i=>i.id)).toEqual(['one','visit']);});
 it('limits personal pins, recent items and saved views',()=>{expect(workspaceSchema.safeParse({pins:Array(11).fill('orders')}).success).toBe(false);expect(workspaceSchema.parse({}).filters).toEqual([]);});
 it('requires a current staff assignee and a bounded task title',()=>{expect(taskAssignmentError('former',['staff'])).toContain('current');expect(taskAssignmentError('staff',['staff'])).toBeNull();expect(teamTaskSchema.safeParse({title:'x'.repeat(201),assigned_to:'staff',priority:'high',reminder_at:null}).success).toBe(false);});
 it('sends assigned reminders only to their owner and unassigned reminders to staff',()=>{expect(shouldReceiveTaskReminder('staff-one','staff-two')).toBe(false);expect(shouldReceiveTaskReminder('staff-one','staff-one')).toBe(true);expect(shouldReceiveTaskReminder(undefined,'staff-two')).toBe(true);});
 it('records changed values, not unchanged fields or timestamps',()=>{expect(activityChanges({base_price:68000,name:'Malwa'},{base_price:70000,name:'Malwa',updated_at:'today'})).toEqual([{field:'base_price',before:'68000',after:'70000'}]);});
 it('does not let an audited customer edit set roles or phone verification',()=>{expect(entityMutationSchema.safeParse({collection:'profiles',id:'customer',patch:{role:'admin'}}).success).toBe(false);expect(entityMutationSchema.safeParse({collection:'profiles',id:'customer',patch:{phone_verified:true}}).success).toBe(false);});
});

it('saving preferences cannot lose a recently recorded order',()=>{
 const saved=workspaceSchema.parse({pins:[],filters:[],recent:[{id:'one',kind:'order',label:'TF-QA-ONE'}]});
 const incoming=workspaceSchema.parse({pins:['calendar'],filters:[],recent:[]});
 expect(mergeWorkspacePreferences(saved,incoming)).toEqual({...incoming,recent:saved.recent});
});

it('warns before leaving unpublished edits',()=>{expect(shouldWarnUnsavedDraft(true,false)).toBe(true);});
it('never warns for a clean or successfully saved form',()=>{expect(shouldWarnUnsavedDraft(false,false)).toBe(false);expect(shouldWarnUnsavedDraft(true,true)).toBe(false);});

describe('single order stage changes follow the board rules',()=>{
 it('moves forward one stage only, and only with the recorded 20% deposit',()=>{
  expect(orderTransitionError(order,'quality_check','')).toBeNull();
  expect(orderTransitionError(order,'shipped','Skipping ahead')).toContain('one stage');
  expect(orderTransitionError(order,'delivered','Skipping ahead')).toContain('one stage');
  expect(orderTransitionError({...order,deposit_paid:13599},'quality_check','')).toContain('20%');
 });
 it('needs a written note to move back, cancel or record a customer request',()=>{
  expect(orderTransitionError(order,'confirmed','')).toContain('note');
  expect(orderTransitionError(order,'confirmed','Advanced by mistake')).toBeNull();
  expect(orderTransitionError(order,'cancelled','')).toContain('note');
  expect(orderTransitionError(order,'cancelled','Customer called to cancel')).toBeNull();
  expect(orderTransitionError(order,'cancellation_requested','Asked by phone')).toBeNull();
 });
 it('declines a customer request back to a stage only with a note and the deposit',()=>{
  const asked={...order,status:'cancellation_requested'};
  expect(orderTransitionError(asked,'in_production','')).toContain('note');
  expect(orderTransitionError(asked,'in_production','Customer changed their mind')).toBeNull();
  expect(orderTransitionError({...asked,deposit_paid:0},'in_production','Customer changed their mind')).toContain('20%');
 });
 it('refuses refunds without an amount, unpaid refund requests and changes to ended orders',()=>{
  expect(orderTransitionError(order,'refunded','Refund')).toContain('Mark refunded');
  expect(orderTransitionError({...order,deposit_paid:0},'refund_requested','Wants money back')).toContain('No payment');
  expect(orderTransitionError({...order,status:'delivered'},'refund_requested','Damaged on arrival')).toBeNull();
  expect(orderTransitionError({...order,status:'delivered'},'out_for_delivery','Undo')).toContain('no longer active');
  expect(orderTransitionError({...order,status:'cancelled'},'in_production','Reopen')).toContain('no longer active');
  expect(orderTransitionError(order,'in_production','Same')).toContain('already');
  expect(orderTransitionError({...order,deleted_at:'today'},'quality_check','')).toContain('Trash');
 });
 it('records who changed the stage, from what, and stamps cancellations',()=>{
  const rec=stageChangeRecords({id:'one',order_number:'TF-123',user_id:'customer',status:'in_production'},'cancelled','Customer called',{id:'staff',name:'Team member'},'2026-12-24T10:00:00.000Z');
  expect(rec.order).toEqual({status:'cancelled',updated_at:'2026-12-24T10:00:00.000Z',cancelled_at:'2026-12-24T10:00:00.000Z'});
  expect(rec.history).toMatchObject({order_id:'one',status:'cancelled',previous_status:'in_production',note:'Customer called',actor_name:'Team member'});
  expect(rec.activity).toMatchObject({item_label:'TF-123',before:'in_production',after:'cancelled',actor_id:'staff'});
  expect(stageChangeRecords({id:'one',status:'in_production'},'quality_check','',{id:'staff',name:'T'},'x').order).toEqual({status:'quality_check',updated_at:'x'});
 });
});
