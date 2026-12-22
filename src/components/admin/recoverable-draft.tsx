import { shouldWarnUnsavedDraft } from "@/lib/admin-workspace";
import { useEffect, useRef, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { getAdminDraft,saveAdminDraft } from '@/lib/admin-drafts.functions';
import { useAuth } from '@/lib/auth/auth-context';
import { AButton,dark } from '@/components/admin/ui';

/** Persists drafts only, never live product/content data. Restore is explicit. */
export function useRecoverableDraft(key:string,snapshot:Record<string,unknown>,restore:(saved:Record<string,unknown>)=>void,enabled=true,dirtyOverride?:boolean){
 const {user}=useAuth();
 const original=useRef(JSON.stringify(snapshot));const current=JSON.stringify(snapshot);const dirty=enabled&&(dirtyOverride ?? current!==original.current);
 const get=useServerFn(getAdminDraft);const save=useServerFn(saveAdminDraft);
 const saved=useQuery({queryKey:['admin-draft',user?.uid,key],queryFn:()=>get({data:{key}}),enabled,staleTime:0});
 const stored: Record<string,unknown>|null = saved.data?.snapshotJson ? JSON.parse(saved.data.snapshotJson) as Record<string,unknown>|null : null;
 const guard=useRef({dirty:false});guard.current.dirty=dirty;
 useEffect(()=>()=>{guard.current.dirty=false;},[]);
 const [status,setStatus]=useState('');const [dismissed,setDismissed]=useState(false);const paused=useRef(false);
 useEffect(()=>{original.current=current;paused.current=false;setDismissed(false);setStatus('');},[key,enabled]);
 useEffect(()=>{if(dirty)paused.current=false;},[current,dirty]);
 const pending=useRef<Promise<unknown>>(Promise.resolve());
 const persist=(value:Record<string,unknown>|null)=>{pending.current=pending.current.catch(()=>{}).then(()=>save({data:{key,snapshot:value}}));return pending.current;};
 useEffect(()=>{
  if(!dirty||paused.current||saved.isPending)return;
  setStatus('Saving recovery draft…');
  const timer=setTimeout(()=>{if(paused.current)return;void persist(JSON.parse(current) as Record<string,unknown>).then(()=>setStatus('Recovery draft saved')).catch(()=>setStatus('Draft could not be saved — keep this form open.'));},900);
  return ()=>clearTimeout(timer);
 },[current,dirty,saved.isPending]);
 useBlocker({disabled:!dirty||paused.current,shouldBlockFn:()=>shouldWarnUnsavedDraft(guard.current.dirty,paused.current)&&!window.confirm('Leave these unsaved changes? A saved recovery draft can be restored when you reopen the editor.'),enableBeforeUnload:dirty&&!paused.current});
 const markSaved=async()=>{paused.current=true;guard.current.dirty=false;original.current=current;setStatus('');setDismissed(true);await persist(null);};
 const close=(fn:()=>void)=>{if(!shouldWarnUnsavedDraft(dirty,paused.current)){fn();return;}if(window.confirm('Close without publishing these changes? You can restore the recovery draft later.')){void persist(JSON.parse(current) as Record<string,unknown>).then(fn).catch(()=>setStatus('Draft could not be saved — keep this form open.'));}};
 const banner=enabled?<div className="mb-3 rounded-lg p-3 text-xs" style={{background:dark.field,border:`1px solid ${dark.border}`,color:dark.mute}}>
  {saved.isError?<span role="alert">Recovery drafts couldn’t load. Unsaved-change warnings still apply.</span>:stored&&!dismissed?<div className="flex flex-wrap items-center gap-2"><span>There is an unsaved recovery draft for this editor.</span><AButton variant="ghost" onClick={()=>{restore(stored!);setDismissed(true);}}>Restore draft</AButton><AButton variant="ghost" onClick={()=>{setDismissed(true);void persist(null);}}>Discard draft</AButton></div>:<span role="status">{dirty?(status||'Unsaved changes'): 'Changes stay as drafts until you press Save.'}</span>}
 </div>:null;
 return {dirty,banner,markSaved,close};
}
