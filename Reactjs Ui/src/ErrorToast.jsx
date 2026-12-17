import {createContext,useContext,useEffect,useId,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import {usePreferences} from './preferences';
const Toasts=createContext(null);
function ToastCard({message,onDismiss}){
 const {t}=usePreferences(),[hover,setHover]=useState(false),[focused,setFocused]=useState(false);
 useEffect(()=>{if(hover||focused)return;const timer=setTimeout(onDismiss,12000);return()=>clearTimeout(timer);},[hover,focused,onDismiss]);
 return <div className="error-toast" role="alert" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setFocused(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}><span className="toast-symbol" aria-hidden="true">!</span><p>{message}</p><button type="button" aria-label={t('Dismiss notification')} onClick={onDismiss}>×</button></div>;
}
function ToastRegion({items,hide}){const {t}=usePreferences();return createPortal(<section className="toast-region" aria-label={t('Notifications')}>{items.map(item=><ToastCard key={item.id+item.message} message={item.message} onDismiss={()=>hide(item.id)}/>)}</section>,document.querySelector('dialog[open]')||document.body);}
export function ToastProvider({children}){
 const [items,setItems]=useState([]);
 const api=useMemo(()=>({show:(id,message)=>setItems(old=>[...old.filter(x=>x.id!==id),{id,message}].slice(-3)),hide:id=>setItems(old=>old.some(x=>x.id===id)?old.filter(x=>x.id!==id):old)}),[]);
 return <Toasts.Provider value={api}>{children}{items.length>0&&<ToastRegion items={items} hide={api.hide}/>}</Toasts.Provider>;
}
export default function ErrorToast({message}){
 const api=useContext(Toasts),id=useId(),[dismissed,setDismissed]=useState(false);
 useEffect(()=>{setDismissed(false);if(api){if(message)api.show(id,message);else api.hide(id);return()=>api.hide(id);}},[api,id,message]);
 if(api||!message||dismissed)return null;
 return <ToastRegion items={[{id,message}]} hide={()=>setDismissed(true)}/>;
}
