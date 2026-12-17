import {useEffect,useRef,useState} from 'react';
import {Link,useNavigation} from './navigation';
import {usePreferences} from './preferences';
export function GreetingSymbol({hour}){return hour>=6&&hour<18?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20.7 13.5A8.8 8.8 0 0 1 10.5 3.3 9 9 0 1 0 20.7 13.5Z"/></svg>;}
export default function AccountControl({auth,onSignOut,loggingOut}){
 const {t,language}=usePreferences(),{path}=useNavigation(),[open,setOpen]=useState(false),[hour,setHour]=useState(()=>new Date().getHours()),root=useRef(null),trigger=useRef(null);
 useEffect(()=>{const timer=setInterval(()=>setHour(new Date().getHours()),60000);return()=>clearInterval(timer);},[]);
 useEffect(()=>setOpen(false),[path,auth.user?.id]);
 useEffect(()=>{const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};const escape=e=>{if(e.key==='Escape'&&open){setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 const symbol=<span className={'greeting-symbol '+(hour>=6&&hour<18?'day':'night')} title={t(hour>=6&&hour<18?'Daytime greeting':'Evening greeting')}><GreetingSymbol hour={hour}/></span>;
 if(auth.loading)return <span className="account-loading" role="status">{t('Loading account…')}</span>;
 if(!auth.user)return <Link href="/account" className="account-signin"><span>{t('Sign in')}</span><span aria-hidden="true">↗</span></Link>;
 return <div className="account-control" ref={root}><button type="button" className="account-trigger" ref={trigger} aria-expanded={open} aria-controls="account-popover" onClick={()=>setOpen(value=>!value)}>{symbol}<span className="account-greeting">{t('Welcome')}{language==='ar'?'، ':', '}<bdi>{auth.user.displayName||auth.user.username}</bdi></span><span className="account-chevron" aria-hidden="true">⌄</span></button>{open&&<div id="account-popover" className="account-popover" aria-label={t('Account menu')}><p>{t('Your account')}<small dir="auto">@{auth.user.username}</small></p><Link href="/profile">{t('Profile')} <span aria-hidden="true">↗</span></Link><Link href="/codes">{t('My codes')} <span aria-hidden="true">▦</span></Link><Link href="/about">{t('About')} <span aria-hidden="true">&#9432;</span></Link><button type="button" disabled={loggingOut} onClick={onSignOut}>{t(loggingOut?'Signing out…':'Sign out')}</button></div>}</div>;
}
