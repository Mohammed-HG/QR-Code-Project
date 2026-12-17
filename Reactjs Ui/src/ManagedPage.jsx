import pageDefaults from './page-defaults.json';
import {usePreferences,contrastInk,PageCopyProvider} from './preferences';
import {useSite} from './site';
import {Link} from './navigation';
export const pageLabels={home:'Generator',login:'Sign in',register:'Register',profile:'Profile',codes:'My codes',settings:'Settings',about:'About',help:'Instructions',notFound:'Page not found'};
export function ManagedBlocks({blocks,preview=false}){
 return <div className="managed-blocks">{blocks.map(block=><section className={'panel managed-block block-'+block.type} key={block.id}>
  {block.title&&block.type!=='button'&&<h2>{block.title}</h2>}
  {block.body&&<p className="preserve-lines">{block.body}</p>}
  {block.type==='cards'&&<ul className="managed-cards">{block.items.map((item,index)=><li key={index}>{item}</li>)}</ul>}
  {block.type==='button'&&(preview?<span className="button primary">{block.title}</span>:<Link className="button primary" href={block.href}>{block.title}</Link>)}
 </section>)}</div>;
}
export default function ManagedPage({id,children,settings:provided,locale,preview=false}){
 const site=useSite(),prefs=usePreferences(),settings=provided||site.settings;
 if(!pageDefaults[id])return children;
 const page=settings.pages?.[id]||pageDefaults[id],language=locale||prefs.language,c=page.content[language],a=page.appearance;
 const mode=preview?settings.appearance.defaultTheme:(prefs.mode||settings.appearance.defaultTheme);
 const background=(!preview&&prefs.backgrounds?.[mode])||a[mode==='dark'?'darkBackground':'lightBackground'];
 const style=a.custom?{'--page-background':background,'--page-ink':contrastInk(background),'--accent':a.accent,'--accent-ink':contrastInk(a.accent),'--radius':a.radius+'px','--site-width':a.maxWidth+'px',background,color:contrastInk(background)}:undefined;
 const header=Boolean(c.heading||c.description);
 return <div className={'managed-page template-'+page.layout.template} data-page={id} data-custom-header={header} data-custom-heading={Boolean(c.heading)} data-align={page.layout.align} style={style}>
  {header&&<header className="managed-intro">{c.heading&&<h1>{c.heading}</h1>}{c.description&&<p className="preserve-lines">{c.description}</p>}</header>}
  {page.layout.position==='before'&&<ManagedBlocks blocks={c.blocks} preview={preview}/>}
  <PageCopyProvider labels={c.labels}><div className="managed-content" data-heading-overridden={Boolean(c.heading)}>{children}</div></PageCopyProvider>
  {page.layout.position==='after'&&<ManagedBlocks blocks={c.blocks} preview={preview}/>}
 </div>;
}
