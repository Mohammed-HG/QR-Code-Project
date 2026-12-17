import ErrorToast from './ErrorToast';
import {useEffect,useState} from 'react';
import {useAuth} from './auth';
import {useSite} from './site';
import {usePreferences} from './preferences';
export default function AdminOverview({onOpen}){
 const {api}=useAuth(),site=useSite(),{t}=usePreferences(),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();api('/api/admin/users?page=1',{signal:controller.signal}).then(setData).catch(error=>{if(!controller.signal.aborted)setError(t(error.message));});return()=>controller.abort();},[]);
 return <div className="admin-overview"><section className="admin-welcome"><div><p className="eyebrow">MHG CONTROL CENTER</p><h2>{t('Your website, in one place')}</h2><p>{t('Manage pages, review changes and protect your community.')}</p><button className="button primary" type="button" onClick={()=>onOpen('editor')}>{t('Open page designer')} ↗</button></div><div className="admin-orbit" aria-hidden="true"><span>▦</span><i/><i/></div></section>
  {error&&<ErrorToast message={error}/>}<div className="stats-grid dashboard-stats">{[['Total accounts',data?.stats.total],['Blocked',data?.stats.blocked],['Managed pages',9],['Published revision',site.revision]].map(([label,n])=><article className="panel stat" key={label}><span>{t(label)}</span><strong>{n??'—'}</strong></article>)}</div>
  <div className="dashboard-panels"><section className="panel"><h2>{t('Quick actions')}</h2>{[['editor','Website pages','Edit page content, layouts and colors.'],['users','Users','Search, block or remove user accounts.'],['audit','Activity log','Review recorded administration actions.']].map(([tab,label,description])=><button className="dashboard-action" type="button" key={tab} onClick={()=>onOpen(tab)}><span><strong>{t(label)}</strong><small>{t(description)}</small></span><b aria-hidden="true">↗</b></button>)}</section><section className="panel security-summary"><span className="security-symbol" aria-hidden="true">✓</span><h2>{t('Protected publishing')}</h2><ul><li>{t('Administrator email verification')}</li><li>{t('Password confirmation before publishing')}</li><li>{t('CSRF protection and server validation')}</li><li>{t('Version history and conflict protection')}</li></ul><p className="hint">{t('Content editing cannot change authentication rules or the admin dashboard.')}</p></section></div>
 </div>;
}
