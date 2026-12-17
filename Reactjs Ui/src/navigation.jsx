import { createContext, useContext, useEffect, useRef, useState } from 'react';
const Navigation = createContext(null);
export function NavigationProvider({ children }) {
  const [path, setPath] = useState(window.location.pathname.toLowerCase());
  const guard=useRef(null),lastUrl=useRef(window.location.pathname+window.location.search);
  useEffect(() => {
    const update = () => {
      if(guard.current&&!guard.current()){window.history.pushState(null,'',lastUrl.current);return;}
      lastUrl.current=window.location.pathname+window.location.search;
      setPath(window.location.pathname.toLowerCase());
    };
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const setNavigationGuard=fn=>{guard.current=fn;};
  function navigate(url) {
    if(guard.current&&!guard.current())return;
    if (url !== window.location.pathname) window.history.pushState(null, '', url);
    lastUrl.current=window.location.pathname+window.location.search;
    setPath(window.location.pathname.toLowerCase());
    document.getElementById('main-content')?.focus();
    window.scrollTo?.({ top: 0, behavior: 'instant' });
  }
  return <Navigation.Provider value={{ path, navigate, setNavigationGuard }}>{children}</Navigation.Provider>;
}
export const useNavigation = () => useContext(Navigation);
export function Link({ href, children, ...props }) {
  const { navigate } = useNavigation();
  return <a href={href} {...props} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  }}>{children}</a>;
}
