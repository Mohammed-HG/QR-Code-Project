import React,{useState} from 'react';
import {test,expect,vi} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PageDesigner from './PageDesigner';
import ManagedPage from './ManagedPage';
import {defaultSettings} from './site-defaults';
import {NavigationProvider} from './navigation';
import {PreferencesProvider,usePreferences} from './preferences';
vi.mock('./LocationMap',()=>({default:()=> <div>Map preview</div>}));
function Harness(){const[draft,setDraft]=useState(structuredClone(defaultSettings)),[language,setLanguage]=useState('en');return <NavigationProvider><PageDesigner draft={draft} onChange={setDraft} language={language} onLanguageChange={setLanguage}/></NavigationProvider>;}
test('designer edits non-home pages and previews Arabic without loading account data',async()=>{
 const user=userEvent.setup();render(<Harness/>);
 await user.click(within(screen.getByRole('navigation',{name:'Select a page'})).getByRole('button',{name:/Sign in/}));
 await user.type(screen.getByLabelText('Page heading'),'Private sign-in title');
 const preview=screen.getByRole('region',{name:'Live preview'});expect(within(preview).getByRole('heading',{name:'Private sign-in title'})).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'+ notice',exact:true}));await user.type(screen.getByLabelText('Block text'),'Example <script>alert(1)</script>');
 expect(preview.querySelector('script')).toBeNull();expect(within(preview).getByText('Example <script>alert(1)</script>')).toBeTruthy();
 await user.selectOptions(screen.getByLabelText('Content language'),'ar');await user.type(screen.getByLabelText('Page heading'),'حياك الله');
 expect(within(preview).getByRole('heading',{name:'حياك الله'})).toBeTruthy();expect(preview.querySelector('[dir=rtl]')).toBeTruthy();
 expect(screen.queryByRole('button',{name:/Admin dashboard/})).toBeNull();
});
test('page copy overrides stay scoped to public forms',()=>{
 const settings=structuredClone(defaultSettings);settings.pages.login.content.en.labels.Username='Account name';
 function Label(){const{t}=usePreferences();return <p>{t('Username')}</p>;}
 render(<PreferencesProvider><ManagedPage id="login" settings={settings}><Label/></ManagedPage><Label/></PreferencesProvider>);
 expect(screen.getByText('Account name')).toBeTruthy();expect(screen.getByText('Username')).toBeTruthy();
});
