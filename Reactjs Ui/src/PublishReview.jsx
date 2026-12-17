import ErrorToast from './ErrorToast';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from './preferences';
import {pageLabels} from './ManagedPage';
export default function PublishReview({draft,base,revision,busy,error,onPublish,onClose}){
 const {t}=usePreferences(),ref=useRef(null),[password,setPassword]=useState('');
 useEffect(()=>{const element=ref.current;try{element.showModal();}catch{element.setAttribute('open','');}return()=>element.close?.();},[]);
 const changedPages=Object.keys(draft.pages).filter(id=>JSON.stringify(draft.pages[id])!==JSON.stringify(base.pages[id]));
 const global=Object.keys(draft).filter(key=>key!=='pages'&&JSON.stringify(draft[key])!==JSON.stringify(base[key]));
 return <dialog className="publish-dialog" ref={ref} aria-labelledby="publish-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}}><form onSubmit={event=>{event.preventDefault();onPublish(password);}}>
  <p className="eyebrow">{t('Review before publishing')}</p><h2 id="publish-title">{t('Publish website changes')}</h2><p>{t('Changes affect the public website immediately. The previous version will be kept in history.')}</p>
  <ul className="publish-change-list">{changedPages.map(id=><li key={id}>{t(pageLabels[id])}</li>)}{global.map(key=><li key={key}>{t(key==='content'?'Shared content':key==='appearance'?'Site appearance':key==='sections'?'Home layout':'Features')}</li>)}</ul><p className="hint">{t('Current revision')}: {revision}</p>
  <div className="field"><label htmlFor="publish-password">{t('Current password')}</label><input id="publish-password" autoFocus type="password" required maxLength={72} autoComplete="current-password" value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/><small>{t('Your password is checked on the server and is never stored in the draft.')}</small></div>
  {error&&<ErrorToast message={error}/>}<div className="action-row"><button type="submit" className="button primary" disabled={busy||!password}>{t(busy?'Publishing…':'Confirm publish')}</button><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('Keep editing')}</button></div>
 </form></dialog>;
}
