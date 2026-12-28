import React,{useEffect,useState}from'react';

export default function GuidedTour({steps=[],tourKey='default',autoStart=true}){
 const [active,setActive]=useState(false);
 const [index,setIndex]=useState(0);
 const [targetRect,setTargetRect]=useState(null);

 const step=steps[index];

 const finish=()=>{
  setActive(false);
  try{localStorage.setItem('guided-tour-'+tourKey,'done')}catch{}
 };

 const start=()=>{
  setIndex(0);
  setActive(true);
 };

 useEffect(()=>{
  if(!autoStart)return;
  try{
   if(localStorage.getItem('guided-tour-'+tourKey)!=='done')start();
  }catch{start()}
 },[tourKey,autoStart]);

 useEffect(()=>{
  if(!active||!step)return;
  const update=()=>{
   const element=document.querySelector(step.selector);
   if(element){
    element.scrollIntoView({behavior:'smooth',block:'center'});
    const rect=element.getBoundingClientRect();
    setTargetRect({
     top:rect.top,
     left:rect.left,
     width:rect.width,
     height:rect.height
    });
   }else setTargetRect(null);
  };
  update();
  const timer=setTimeout(update,400);
  window.addEventListener('resize',update);
  window.addEventListener('scroll',update,true);
  return()=>{
   clearTimeout(timer);
   window.removeEventListener('resize',update);
   window.removeEventListener('scroll',update,true);
  };
 },[active,index,step]);

 if(!steps.length)return null;

 const arrowStyle=targetRect?{
  top:Math.max(12,targetRect.top-65),
  left:Math.min(
   window.innerWidth-65,
   Math.max(12,targetRect.left+targetRect.width/2-22)
  )
 }:null;

 return <>
  <button type="button" className="guided-tour-launch" onClick={start}>
   <span>❔</span> دليل الاستخدام
  </button>

  {active&&step&&(
   <div className="guided-tour-overlay" dir="rtl">
    {targetRect&&<>
     <div className="guided-tour-highlight" style={{
      top:targetRect.top-6,
      left:targetRect.left-6,
      width:targetRect.width+12,
      height:targetRect.height+12
     }}/>
     <div className="guided-tour-arrow" style={arrowStyle}>
      <span>⬇</span>
     </div>
    </>}
    <div className="guided-tour-card">
     <div className="guided-tour-top">
      <span>🧭 دليل الاستخدام</span>
      <button onClick={finish} aria-label="إغلاق الدليل">✕</button>
     </div>
     <div className="guided-tour-progress">
      الخطوة {index+1} من {steps.length}
     </div>
     <h3>{step.title}</h3>
     <p>{step.description}</p>
     <div className="guided-tour-actions">
      <button onClick={finish}>تخطي</button>
      <div>
       <button disabled={index===0} onClick={()=>setIndex(v=>v-1)}>السابق</button>
       <button onClick={()=>index===steps.length-1?finish():setIndex(v=>v+1)}>
        {index===steps.length-1?'إنهاء':'التالي ←'}
       </button>
      </div>
     </div>
    </div>
   </div>
  )}
 </>
}
