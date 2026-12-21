import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link, useLocation, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { FiStar, FiX } from "react-icons/fi";
import { toast } from "sonner";
import { getWorkspace, saveWorkspace } from "@/lib/admin-workspace.functions";
import { emptyWorkspace, type Workspace, type OrderFilter } from "@/lib/admin-workspace";
import { COL, fsGet } from "@/lib/db/firestore";
import { useAuth } from "@/lib/auth/auth-context";
import { AButton, AInput, AModal, dark } from "@/components/admin/ui";
import { SEARCH_SECTIONS } from "@/lib/admin-search";
export function useWorkspacePreferences(){
 const {user}=useAuth();const qc=useQueryClient();const get=useServerFn(getWorkspace);const save=useServerFn(saveWorkspace);
 const key=["admin-workspace",user?.uid];
 const query=useQuery({queryKey:key,queryFn:()=>get(),enabled:!!user,staleTime:60_000});
 const mutation=useMutation({mutationFn:save,onSuccess:data=>qc.setQueryData(key,data),onError:()=>toast.error("Your workspace preferences couldn’t be saved.")});
 return { ...query, workspace:query.data??emptyWorkspace(), busy:mutation.isPending, save:(data:Workspace)=>mutation.mutate({data}) };
}
export function SavedOrderFilters({filter,onApply}:{filter:OrderFilter;onApply:(f:OrderFilter)=>void}){
 const prefs=useWorkspacePreferences();const [open,setOpen]=useState(false);const [name,setName]=useState("");
 return <div className="flex flex-wrap items-center gap-2"><span className="text-xs" style={{color:dark.mute}}>Saved views</span>{prefs.workspace.filters.map(v=><span key={v.id} className="inline-flex rounded-md" style={{border:`1px solid ${dark.border}`}}><button onClick={()=>onApply(v.filter)} className="px-3 py-1.5 text-xs hover:bg-white/5">{v.name}</button><button aria-label={`Remove view ${v.name}`} disabled={prefs.busy} onClick={()=>prefs.save({...prefs.workspace,filters:prefs.workspace.filters.filter(f=>f.id!==v.id)})} className="px-2" style={{color:dark.mute}}><FiX/></button></span>)}<AButton variant="ghost" disabled={prefs.isPending||prefs.isError||prefs.busy||prefs.workspace.filters.length>=20} onClick={()=>{setOpen(true);setName("");}}>Save current view</AButton>{prefs.isError&&<p role="alert">Saved views unavailable.</p>}<AModal open={open} onClose={()=>setOpen(false)} title="Save order view" subtitle="Keeps your search, status, city and delivery date filters for your account." footer={<AButton disabled={!name.trim()||prefs.busy} onClick={()=>{prefs.save({...prefs.workspace,filters:[...prefs.workspace.filters,{id:crypto.randomUUID(),name:name.trim(),filter}]});setOpen(false);}}>Save view</AButton>}><AInput aria-label="View name" maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Indore deliveries this week"/></AModal></div>;
}
export function WorkspacePins({panel,label}:{panel:string;label:string}){
 const prefs=useWorkspacePreferences();const pinned=prefs.workspace.pins.includes(panel);
 return <><AButton aria-label={pinned?"Unpin section":"Pin section"} title={pinned?"Unpin this section":"Pin this section"} variant="ghost" disabled={prefs.isPending||prefs.isError||prefs.busy||(!pinned&&prefs.workspace.pins.length>=10)} onClick={()=>prefs.save({...prefs.workspace,pins:pinned?prefs.workspace.pins.filter(p=>p!==panel):[...prefs.workspace.pins,panel]})}><FiStar style={{color:pinned?dark.accent:dark.mute}}/><span className="sr-only">{label}</span></AButton></>;
}
export function PinnedAndRecent(){
 const prefs=useWorkspacePreferences();const sections=SEARCH_SECTIONS;
 return <div className="px-4 py-3 space-y-2">{prefs.workspace.pins.length>0&&<><h3 className="text-[10px] uppercase tracking-widest" style={{color:dark.mute}}>Pinned</h3>{prefs.workspace.pins.map(p=><Link key={p} to="/admin" search={{p}} className="block rounded-md px-2 py-1.5 text-xs hover:bg-white/5">{sections.find(s=>s.key===p)?.label??p}</Link>)}</>}{prefs.workspace.recent.length>0&&<><h3 className="pt-2 text-[10px] uppercase tracking-widest" style={{color:dark.mute}}>Recently opened</h3>{prefs.workspace.recent.slice(0,4).map(r=><Link key={`${r.kind}-${r.id}`} to={r.kind==="order"?"/admin/orders/$id":r.kind==="customer"?"/admin/customers/$id":r.kind==="manufacturer"?"/admin/manufacturers/$id":"/admin"} params={r.kind!=="section"?{id:r.id}:{}} search={r.kind==="section"?{p:r.id}:{}} className="block truncate rounded-md px-2 py-1.5 text-xs hover:bg-white/5">{r.label}</Link>)}</>}</div>;
}
export function RecentAdminWatcher(){
 const location=useLocation();const params=useRouterState({select:state=>state.matches[state.matches.length-1]?.params});const prefs=useWorkspacePreferences();
 const {user}=useAuth();const qc=useQueryClient();const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const path=location.pathname;const id=(params&&'id' in params?params.id:undefined);
 const kind: "order" | "customer" | "manufacturer" | null = path.startsWith('/admin/orders/')?"order":path.startsWith('/admin/customers/')?"customer":path.startsWith('/admin/manufacturers/')?"manufacturer":null;
 useEffect(()=>{
   if(prefs.isPending||prefs.isError||!id||!kind||!user)return;
   // Complete the captured visit even if the user navigates before its label arrives.
   void qc.fetchQuery({queryKey:["workspace-recent-record",kind,id],queryFn:()=>fsGet<Record<string,unknown>>(kind==="order"?COL.orders:kind==="customer"?COL.profiles:COL.manufacturers,id),staleTime:60_000}).then(record=>{
     if(!alive.current||!record)return;
     const workspace=qc.getQueryData<Workspace>(["admin-workspace",user.uid])??emptyWorkspace();
     const label=String(record['order_number']??record['full_name']??record['company']??`${kind} ${id}`).slice(0,150);
     if(workspace.recent[0]?.id===id&&workspace.recent[0]?.kind===kind&&workspace.recent[0]?.label===label)return;
     prefs.save({...workspace,recent:[{id,kind,label},...workspace.recent.filter(r=>!(r.id===id&&r.kind===kind))].slice(0,8)});
   }).catch(()=>toast.error("Recent history couldn’t be updated."));
 },[id,kind,prefs.isPending]);
 return null;
}
