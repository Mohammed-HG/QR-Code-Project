import UiIcon from './UiIcon';
import ColorPicker from './ColorPicker';
import { useEffect, useRef, useState } from 'react';
import { usePreferences, contrastInk } from './preferences';
import icons from './icons.json';
const patterns=[['square','Default'],['dots','Dots'],['rounded','Rounded'],['diamond','Diamond'],['soft','Soft'],['vertical','Vertical'],['horizontal','Connected lines'],['classy','Leaf mosaic'],['artistic','Artistic dots']];
function Swatch({pattern}){return <img className="pattern-preview" src={'/pattern-previews/'+pattern+'.png'} width="64" height="64" alt="" aria-hidden="true"/>;}
export function LibrarySymbol({icon,color='#000000'}){return <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{background:contrastInk(color),borderRadius:4,padding:2}} aria-hidden="true"><path d={icon.d}/></svg>;}
export default function QRDesign({values,update,features,kind='url',onError=()=>{}}){
  const {t}=usePreferences(),[fileName,setFileName]=useState(''),[category,setCategory]=useState('All icons'),[query,setQuery]=useState('');
  const setError=onError;
  const fileInput=useRef(null),revision=useRef(0),patternMenu=useRef(null);
  useEffect(()=>()=>{revision.current++;},[]);
  useEffect(()=>{setCategory('All icons');setQuery('');},[kind]);
  useEffect(()=>{
    const close=event=>{if(patternMenu.current&&!patternMenu.current.contains(event.target))patternMenu.current.open=false;};
    const escape=event=>{if(event.key==='Escape'&&patternMenu.current?.open){patternMenu.current.open=false;patternMenu.current.querySelector('summary').focus();}};
    document.addEventListener('pointerdown',close);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape);};
  },[]);
  const field=key=>({value:values[key],onChange:e=>update({[key]:e.target.value})});
  const selectedPattern=patterns.find(([key])=>key===values.dotShape)||patterns[0];
  const available=icons.filter(icon=>(icon.category==='Wi-Fi')===(kind==='wifi'));
  const selected=available.find(icon=>icon.id===values.iconId);
  const categories=['All icons',...new Set(available.map(icon=>icon.category))];
  const filtered=available.filter(icon=>(category==='All icons'||icon.category===category)&&[icon.label,t(icon.label)].some(label=>label.toLowerCase().includes(query.toLowerCase())));
  async function upload(event){
    const id=++revision.current,file=event.target.files?.[0];setError('');
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>262144){setError(t('PNG, JPEG or WebP; up to 256 KB and one million pixels.'));event.target.value='';return;}
    try{
      if(typeof createImageBitmap==='function'){const image=await createImageBitmap(file),pixels=image.width*image.height;image.close();if(pixels>1000000)throw new Error('size');}
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      if(id===revision.current){setFileName(file.name);update({logo:data,iconId:''});}
    }catch{setError(t('Logo must be a valid PNG, JPEG or WebP with at most one million pixels.'));event.target.value='';}
  }
  function pickIcon(icon){revision.current++;setFileName('');setError('');if(fileInput.current)fileInput.current.value='';update({iconId:icon.id,logo:''});}
  function remove(){revision.current++;setFileName('');update({logo:'',iconId:''});if(fileInput.current)fileInput.current.value='';}
  return <fieldset className="customize"><legend>{t('Customize your code')}</legend>
    <p className="design-step-heading"><span>01</span>{t('Choose your pattern')}</p><div className="field"><span id="pattern-label" className="field-label">{t('Pattern')}</span><details className="pattern-list" ref={patternMenu}><summary aria-label={t('Pattern')}><Swatch pattern={selectedPattern[0]}/><span>{t(selectedPattern[1])}</span><span className="select-arrow" aria-hidden="true">⌄</span></summary><div className="pattern-list-options" role="group" aria-labelledby="pattern-label">{patterns.map(([value,label])=><button type="button" key={value} aria-pressed={values.dotShape===value} onClick={()=>{update({dotShape:value});patternMenu.current.open=false;patternMenu.current.querySelector('summary').focus();}}><Swatch pattern={value}/><span>{t(label)}</span><span className="pattern-check" aria-hidden="true">{values.dotShape===value?'✓':''}</span></button>)}</div></details></div>
    <p className="design-step-heading"><span>02</span>{t('Build your color palette')}</p>
    <div className="design-color-grid">
      <section className="color-section"><div className="design-heading"><h3>{t('Dot color')}</h3>{features.gradients&&<button type="button" className="button secondary compact color-tool" aria-label={t('Dot color mode')} title={t(values.dotGradient?'Single color only':'Blend two colors')} aria-pressed={values.dotGradient} onClick={()=>update({dotGradient:!values.dotGradient})}><UiIcon name="blend" size={17}/></button>}</div>
      <ColorPicker id="dot-color" label="Dot color" value={values.dotColor} onChange={dotColor=>update({dotColor})}/>

      {features.gradients&&values.dotGradient&&<><ColorPicker id="dot-color-2" label="Second dot color" value={values.dotColor2} onChange={dotColor2=>update({dotColor2})}/><div className="field"><label htmlFor="dotGradientAngle">{t('QR gradient direction')}</label><select id="dotGradientAngle" {...field('dotGradientAngle')}><option value="0">{t('Horizontal')}</option><option value="45">{t('Diagonal')}</option><option value="90">{t('Vertical gradient')}</option><option value="135">{t('Reverse diagonal')}</option></select></div></>}
      </section>
      <section className="color-section"><div className="design-heading"><h3>{t('Background color')}</h3><div className="color-tools">{!values.transparent&&<>{features.gradients&&<button type="button" className="button secondary compact color-tool" aria-label={t('Background color mode')} title={t(values.bgGradient?'Single color only':'Blend two colors')} aria-pressed={values.bgGradient} onClick={()=>update({bgGradient:!values.bgGradient})}><UiIcon name="blend" size={17}/></button>}</>}{features.transparency&&<button type="button" className="button secondary compact color-tool" aria-label={t('Transparent background')} title={t(values.transparent?'Colored background':'Transparent background')} aria-pressed={values.transparent} onClick={()=>update({transparent:!values.transparent})}><UiIcon name="transparent" size={17}/></button>}</div></div>
      {!values.transparent&&<><ColorPicker id="bg-color" label="Background color" value={values.bgColor} onChange={bgColor=>update({bgColor})}/>{features.gradients&&values.bgGradient&&<><ColorPicker id="bg-color-2" label="Second background color" value={values.bgColor2} onChange={bgColor2=>update({bgColor2})}/><div className="field"><label htmlFor="bgGradientAngle">{t('Background gradient direction')}</label><select id="bgGradientAngle" {...field('bgGradientAngle')}><option value="0">{t('Horizontal')}</option><option value="45">{t('Diagonal')}</option><option value="90">{t('Vertical gradient')}</option><option value="135">{t('Reverse diagonal')}</option></select></div></>}</>}

      {values.transparent&&<p className="hint">{t('Use a light surface behind transparent codes and test the final placement.')}</p>}</section>
      {features.logos&&<section className="color-section"><div className="design-heading"><h3>{t('Icon color')}</h3></div><ColorPicker id="icon-color" label="Icon color" value={values.iconColor} onChange={iconColor=>update({iconColor})}/><p className="hint">{t('Applies to library icons.')}</p></section>}
    </div>
    <div className="field"><label htmlFor="qr-caption">{t('Text below QR (optional)')}</label><input id="qr-caption" type="text" maxLength={80} placeholder={t('Add a short caption')} {...field('caption')}/><small>{t('Up to 80 characters, included inside the image background.')}</small></div>
    {values.dotShape==="artistic"&&<p className="hint">{t("Upload a logo for pale artwork behind the dots. Use a colored background for this effect.")}</p>}
    {features.logos&&<section className="logo-editor"><h3>{t('Logo or icon')}</h3>
      <div className="field"><label htmlFor="logo-file">{t('Upload logo')}</label><input ref={fileInput} id="logo-file" type="file" className="upload-native" tabIndex="-1" accept="image/png,image/jpeg,image/webp" onChange={upload}/><div className="file-picker"><button className="button secondary compact" type="button" onClick={()=>fileInput.current?.click()}>{t('Choose file')}</button><span dir="auto">{fileName||t('No file chosen')}</span></div><small>{t('PNG, JPEG or WebP; up to 256 KB and one million pixels.')}</small></div>
      <details className="icon-library-disclosure"><summary><span>{t(kind==='wifi'?'Wi-Fi icon library':'Icon library')}</span><span className="library-count">{available.length}</span><span aria-hidden="true">&#8964;</span></summary><div className="icon-library"><div className="design-heading"><h3>{t(kind==='wifi'?'Wi-Fi icon library':'Icon library')}</h3><span className="library-count">{available.length}</span></div>
      {kind!=='wifi'&&<><div className="field"><label htmlFor="icon-search">{t('Search icons')}</label><input id="icon-search" type="search" maxLength={60} value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="icon-categories" role="group" aria-label={t('Icon categories')}>{categories.map(name=><button type="button" key={name} aria-pressed={category===name} onClick={()=>setCategory(name)}>{t(name)}</button>)}</div></>}
      <div className="icon-grid" role="group" aria-label={t(kind==='wifi'?'Wi-Fi icon library':'Icon library')}>{filtered.map(icon=><button type="button" key={icon.id} title={t(icon.label)} aria-label={t(icon.label)} aria-pressed={values.iconId===icon.id} onClick={()=>pickIcon(icon)}><LibrarySymbol icon={icon} color={values.iconColor}/><span>{t(icon.label)}</span></button>)}</div>{!filtered.length&&<p className="hint">{t('No matching icons.')}</p>}</div></details>
      {(values.logo||selected)&&<div className="logo-preview">{selected?<span className="selected-library-symbol"><LibrarySymbol icon={selected} color={values.iconColor}/></span>:<img src={values.logo} alt={t('Logo or icon')}/>}<button className="text-button" type="button" onClick={remove}>{t('Remove logo')}</button></div>}
      <small>{t('Saving a code also saves its logo privately in your account.')}</small>
    </section>}
    <p className="hint">{t('Keep dots darker than the background. Logos use higher error correction.')}</p>
  </fieldset>;
}
