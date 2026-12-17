import ErrorToast from './ErrorToast';
import {useEffect,useState} from 'react';
import {useAuth} from './auth';
import {usePreferences} from './preferences';
export default function RevisionHistory({onLoad}){
 const {api}=useAuth(),{t,language}=usePreferences(),[rows,setRows]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{const controller=new AbortController();api('/api/admin/settings/history',{signal:controller.signal}).then(data=>setRows(data.revisions)).catch(error=>{if(!controller.signal.aborted)setError(t(error.message));});return()=>controller.abort();},[]);
 async function load(revision){setBusy(true);setError('');try{const data=await api('/api/admin/settings/history/'+revision);onLoad(data.settings);}catch(error){setError(t(error.message));}finally{setBusy(false);}}
 return <section className="revision-history"><h2>{t('Published history')}</h2><p>{t('The last 20 published versions are kept. Loading a version only changes your draft; review and publish it to restore.')}</p>{error&&<ErrorToast message={error}/>}{!rows.length&&<p>{t('No previous versions yet.')}</p>}{rows.map(row=><article className="revision-card" key={row.revision}><div><strong>{t('Revision')} {row.revision}</strong><small>{row.createdAt?new Intl.DateTimeFormat(language==='ar'?'ar-SA':'en-GB',{dateStyle:'short',timeStyle:'short'}).format(new Date(row.createdAt)):''}</small></div><button type="button" className="button secondary compact" disabled={busy} onClick={()=>load(row.revision)}>{t('Load as draft')}</button></article>)}</section>;
}
