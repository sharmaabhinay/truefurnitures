import { z } from "zod";
const fields:Record<string,Set<string>>={
 sofas:new Set('name slug tagline description full_description features dimensions materials base_price sale_price hero_image gallery model_url video_url social_video_url seo_title seo_description lead_time_days delivery_days is_published status available_from available_to is_featured product_options sort_order category_id deleted_at deleted_reason deleted_by updated_at'.split(' ')),
 orders:new Set('status expected_delivery_date assigned_craftsman carpenter_id craftsman_id manufacturer_id manufacturer_name assigned_manufacturer_id assigned_manufacturer manufacturer_assigned_days admin_notes cancelled_at refunded_at refund_amount balance_due deleted_at deleted_reason deleted_by updated_at'.split(' ')),
 profiles:new Set('full_name name phone email city deleted_at deleted_reason deleted_by updated_at'.split(' ')),
 manufacturers:new Set('company contact_name phone email location specialities notes partner_since status ended_at end_reason products_delivered payout_agreed deals payments deleted_at deleted_reason deleted_by created_at updated_at'.split(' ')),
};
export const entityMutationSchema=z.object({collection:z.enum(['sofas','orders','profiles','manufacturers']),id:z.string().regex(/^[A-Za-z0-9_-]+$/).max(128).optional(),patch:z.record(z.string(),z.unknown()),reason:z.string().trim().max(500).default('Edited in admin')}).strict().superRefine((v,ctx)=>{
 if(!Object.keys(v.patch).length||Object.keys(v.patch).some(k=>!fields[v.collection]?.has(k)))ctx.addIssue({code:'custom',message:'Unsupported field in admin edit.'});
 if(JSON.stringify(v.patch).length>150000)ctx.addIssue({code:'custom',message:'This edit is too large.'});
 if(!v.id&&v.collection!=='sofas'&&v.collection!=='manufacturers')ctx.addIssue({code:'custom',message:'Select an existing record.'});
});
export function activityChanges(before:Record<string,unknown>,patch:Record<string,unknown>){
 return Object.entries(patch).filter(([k,v])=>!['updated_at','created_at'].includes(k)&&JSON.stringify(before[k]??null)!==JSON.stringify(v??null)).map(([field,value])=>({field,before:summary(before[field]),after:summary(value)}));
}
function summary(v:unknown):string {if(v===null||v===undefined)return '—';const s=typeof v==='string'?v:JSON.stringify(v);return s.length>180?s.slice(0,177)+'…':s;}
