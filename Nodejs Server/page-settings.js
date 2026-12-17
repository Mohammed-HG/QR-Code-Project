const {HttpError}=require('./lib/errors');
const pageIds=['home','login','register','profile','codes','settings','about','help','notFound'];
const copyKeys={home:['Link','Text','Wi-Fi','Location','Website link','Your text','Pattern','Dot color','Background color','Logo or icon','Generate QR code','Download PNG','Save to my codes','Code name'],login:['Welcome back','Username','Password','Sign in','Create an account','New here?'],register:['Create your account','Verify your email to finish signing up.','Username','Email','Password','Send verification code','Verify and create account','Sign in','Already registered?'],profile:['Profile','Display name','Bio','Current password','New password','Save changes','Username','Email'],codes:['My codes','Edit code','Delete code','Download PNG','Code name','Save changes','Save code'],settings:['Settings','Language','Appearance','Page background','Use site default'],about:['About','Created by','Create a QR code'],help:['Instructions'],notFound:['Page not found','Return to the generator']};
const safeRoutes=['/','/login','/register','/profile','/codes','/settings','/about','/help'];
const pageDefaults=Object.fromEntries(pageIds.map(id=>[id,{
  content:{en:{heading:'',description:'',labels:{},blocks:[]},ar:{heading:'',description:'',labels:{},blocks:[]}},
  layout:{template:'standard',align:'start',position:'after'},
  appearance:{custom:false,lightBackground:'#f2f5fa',darkBackground:'#0d1422',accent:'#2457d6',radius:18,maxWidth:1184},
}]));
function validatePages(input){
 const fail=()=>{throw new HttpError(400,'Invalid page configuration.');};
 if(input===undefined)return structuredClone(pageDefaults);
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(id=>!pageIds.includes(id)))fail();
 const out=structuredClone(pageDefaults);
 const text=(value,max,required=false)=>{if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail();return value.trim();};
 for(const id of pageIds){
  const page=input[id];if(!page||typeof page!=='object')fail();
  const layout=page.layout,a=page.appearance;
  if(!layout||!['standard','split','compact'].includes(layout.template)||!['start','center'].includes(layout.align)||!['before','after'].includes(layout.position))fail();
  out[id].layout={template:layout.template,align:layout.align,position:layout.position};
  if(!a||typeof a.custom!=='boolean')fail();out[id].appearance.custom=a.custom;
  for(const key of ['lightBackground','darkBackground','accent']){if(typeof a[key]!=='string'||!/^#[a-f0-9]{6}$/i.test(a[key]))fail();out[id].appearance[key]=a[key];}
  for(const [key,min,max]of [['radius',8,28],['maxWidth',900,1440]]){if(!Number.isInteger(a[key])||a[key]<min||a[key]>max)fail();out[id].appearance[key]=a[key];}
  for(const lang of ['en','ar']){
   const c=page.content?.[lang];if(!c||!Array.isArray(c.blocks)||c.blocks.length>8)fail();
   const labels=c.labels||{};if(!labels||typeof labels!=='object'||Array.isArray(labels)||Object.keys(labels).some(key=>!copyKeys[id].includes(key)))fail();
   const safeLabels=Object.fromEntries(Object.entries(labels).map(([key,value])=>[key,text(value,120)]));
   const seen=new Set();
   out[id].content[lang]={heading:text(c.heading,120),description:text(c.description,400),labels:safeLabels,blocks:c.blocks.map(block=>{
    if(!block||!['paragraph','notice','cards','button'].includes(block.type)||typeof block.id!=='string'||!/^[a-zA-Z0-9_-]{1,40}$/.test(block.id)||seen.has(block.id))fail();seen.add(block.id);
    const result={id:block.id,type:block.type,title:text(block.title,120),body:text(block.body,1500)};
    if(block.type==='cards'){if(!Array.isArray(block.items)||block.items.length<1||block.items.length>6)fail();result.items=block.items.map(item=>text(item,180,true));}
    if(block.type==='button'){if(!safeRoutes.includes(block.href))fail();result.href=block.href;result.title=text(block.title,80,true);}
    return result;
   })};
  }
 }
 return out;
}
function upgradeSettings(settings){return {...settings,pages:{...structuredClone(pageDefaults),...settings.pages}};}
module.exports={pageIds,copyKeys,safeRoutes,pageDefaults,validatePages,upgradeSettings};
