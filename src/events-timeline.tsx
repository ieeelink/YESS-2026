import { useEffect, useRef, useState } from "react";
import { LazyMotion, domAnimation, m, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import Lenis from "lenis";
import { eventPosters } from "./event-data";
import { registrationUrl } from "./config/site";

declare const __MISSING_EVENT_POSTERS__: string[];
declare const __EVENT_POSTER_ASSETS__: Record<string,{
  width:number; height:number; blur:string; variants:{width:number;file:string}[];
}>;
type Poster=typeof eventPosters[number];
const missing=new Set(__MISSING_EVENT_POSTERS__);
const posters=eventPosters.filter(p=>!missing.has(p.file));

function posterUrl(file:string) {
  const prefix=location.pathname.match(/^(.*\/)events(?:\/|$)/)?.[1] ?? "/";
  return new URL(`${prefix}events/${file.replace(/^\.\//,"")}`,location.origin).href;
}

function Icon({name}:{name:"arrow"|"down"|"left"|"right"|"close"}) {
  const paths={arrow:"M4 12h15m-6-6 6 6-6 6",down:"m5 9 7 7 7-7",left:"m15 5-7 7 7 7",right:"m9 5 7 7-7 7",close:"m6 6 12 12M18 6 6 18"};
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

function PosterRow({poster,index,reduced,onOpen,onError}:{poster:Poster;index:number;reduced:boolean;
  onOpen:(button:HTMLButtonElement)=>void;onError:()=>void}) {
  const row=useRef<HTMLDivElement>(null);
  const visible=useInView(row,{once:true,amount:.25});
  const {scrollYProgress}=useScroll({target:row,offset:["start end","end start"]});
  const y=useTransform(scrollYProgress,[0,.5,1],[24,0,-24]);
  const tilt=useTransform(scrollYProgress,[0,.5,1],[index%2 ? 1.5 : -1.5,0,index%2 ? 1.5 : -1.5]);
  const side=index%2 ? "right" : "left";
  const asset=__EVENT_POSTER_ASSETS__[poster.id];
  const srcSet=asset?.variants.map(v=>`${posterUrl(v.file)} ${v.width}w`).join(", ");
  return <div ref={row} className={`timeline-row timeline-row--${side}${visible ? " is-lit" : ""}`}>
    <span className="timeline-node" aria-hidden="true"/><span className="timeline-connector" aria-hidden="true"/>
    <div className="timeline-slot">
      <m.div className="timeline-drift" style={reduced ? undefined : {y,rotate:tilt}}>
        <m.div initial={{opacity:0,x:reduced ? 0 : side==="left" ? -60 : 60}}
          animate={visible ? {opacity:1,x:0} : {opacity:0,x:reduced ? 0 : side==="left" ? -60 : 60}}
          transition={{duration:reduced ? .2 : .7,ease:[.22,1,.36,1]}}>
          <button type="button" className="timeline-poster" aria-label={poster.alt} onClick={e=>onOpen(e.currentTarget)}>
            <img src={posterUrl(asset?.variants[1]?.file ?? poster.file)} srcSet={srcSet || undefined}
              alt={poster.alt} width={asset?.width ?? poster.width} height={asset?.height ?? poster.height}
              style={asset ? {backgroundImage:`url("${asset.blur}")`,backgroundSize:"cover"} : undefined}
              sizes="(max-width: 767px) calc(100vw - 72px), (max-width: 1200px) 42vw, 504px"
              loading={index<2 ? "eager" : "lazy"} fetchPriority={index<2 ? "high" : "auto"} decoding="async" onError={onError}/>
          </button>
        </m.div>
      </m.div>
    </div>
  </div>;
}

export function EventsTimeline() {
  const reduced=Boolean(useReducedMotion());
  const track=useRef<HTMLDivElement>(null);
  const {scrollYProgress}=useScroll({target:track,offset:["start 85%","end end"]});
  const progress=useSpring(scrollYProgress,{stiffness:120,damping:30,restDelta:.001});
  const finishOpacity=useTransform(progress,[.985,1],[.15,1]);
  const lenis=useRef<Lenis|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  const opener=useRef<HTMLButtonElement|null>(null);
  const [failed,setFailed]=useState<Set<string>>(()=>new Set());
  const [selected,setSelected]=useState<string|null>(null);
  const available=posters.filter(p=>!failed.has(p.id));
  const index=available.findIndex(p=>p.id===selected);

  useEffect(()=>{
    if (reduced) return;
    const instance=new Lenis({autoRaf:false,prevent:node=>Boolean(node.closest("dialog"))});
    lenis.current=instance;
    let frame=0;
    const tick=(time:number)=>{instance.raf(time);frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(frame);instance.destroy();lenis.current=null;};
  },[reduced]);
  useEffect(()=>{
    const modal=dialog.current;
    if (selected && index>=0 && modal && !modal.open) {
      lenis.current?.stop();
      modal.showModal();
      closeButton.current?.focus();
    } else if (selected && index<0 && modal?.open) modal.close();
  },[selected,index]);
  const move=(delta:number)=>{
    if (available.length && index>=0) setSelected(available[(index+delta+available.length)%available.length].id);
  };
  const close=()=>{
    setSelected(null);
    lenis.current?.start();
    opener.current?.focus();
  };
  const failedPoster=(p:Poster)=>{
    console.warn(`Event poster could not be loaded, skipping: ${p.file}`);
    setFailed(previous=>new Set(previous).add(p.id));
  };
  return <LazyMotion features={domAnimation} strict>
    {available.length>0 && <div className="timeline" ref={track} id="poster-timeline">
      <div className="timeline-track" aria-hidden="true">
        <m.div className="timeline-progress" style={{scaleY:reduced ? 1 : progress}}/>
      </div>
      {available.map((poster,i)=><PosterRow key={poster.id} poster={poster} index={i} reduced={reduced}
        onOpen={button=>{opener.current=button;setSelected(poster.id);}} onError={()=>failedPoster(poster)}/>)}
      <m.span className="timeline-mobile-link" aria-hidden="true" style={{opacity:reduced ? 1 : finishOpacity}}/>
      <span className="timeline-end-node" aria-hidden="true"/>
    </div>}
    <div className="timeline-action">
      {registrationUrl ? <a className="timeline-explore" href={registrationUrl} target="_blank" rel="noopener noreferrer">Explore more <Icon name="arrow"/></a> :
        <><button className="timeline-explore" type="button" disabled aria-disabled="true">Explore more <Icon name="arrow"/></button>
          <small>Portal link coming soon.</small></>}
    </div>
    <dialog ref={dialog} className="timeline-lightbox" aria-label="Poster preview" onClose={close}
      onKeyDown={e=>{if (e.key==="ArrowLeft" || e.key==="ArrowRight") {e.preventDefault();move(e.key==="ArrowLeft" ? -1 : 1);}}}
      onClick={e=>{if (e.target===e.currentTarget) e.currentTarget.close();}}>
      {index>=0 && <div className="timeline-lightbox-inner">
        <img src={posterUrl(available[index].file)} width={available[index].width} height={available[index].height} alt={available[index].alt}/>
        <button ref={closeButton} className="lightbox-close" type="button" aria-label="Close poster preview" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        <button className="lightbox-prev" type="button" aria-label="Previous poster" disabled={available.length<2} onClick={()=>move(-1)}><Icon name="left"/></button>
        <button className="lightbox-next" type="button" aria-label="Next poster" disabled={available.length<2} onClick={()=>move(1)}><Icon name="right"/></button>
      </div>}
    </dialog>
  </LazyMotion>;
}
