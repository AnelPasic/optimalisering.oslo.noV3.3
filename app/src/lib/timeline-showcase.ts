/** Progressive enhancement: one actual visual node per step, moved back on mobile. */
export function initTimelineShowcases(root:ParentNode=document){
 for(const container of root.querySelectorAll<HTMLElement>('[data-timeline-showcase]')){
  if(container.dataset.timelineReady)continue;
  const deck=container.querySelector<HTMLElement>('[data-showcase-deck]');
  const steps=[...container.querySelectorAll<HTMLElement>('[data-showcase-step]')];
  const entries=steps.map(step=>({step,button:step.querySelector<HTMLButtonElement>('[data-showcase-trigger]')!,panel:step.querySelector<HTMLElement>('[data-showcase-visual]')}));
  if(!deck||!entries.some(entry=>entry.panel))continue;
  container.dataset.timelineReady='true';
  const desktop=matchMedia('(min-width: 64rem)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const listeners=new AbortController();
  let selected=entries.findIndex(entry=>entry.panel);
  const select=(index:number,animate=false)=>{
   if(!desktop.matches||!entries[index]?.panel)return;
   selected=index;
   entries.forEach(({step,button,panel},i)=>{
    step.dataset.active=String(i===index);
    if(panel){
     button.setAttribute('aria-pressed',String(i===index));
     panel.getAnimations().forEach(animation=>animation.cancel());
     // Keep captions/alt searchable; beforematch also synchronizes the control.
     if(i===index)panel.removeAttribute('hidden');
     else panel.setAttribute('hidden','until-found');
    }
   });
   const panel=entries[index].panel!;
   if(animate&&!motion.matches)panel.animate([{opacity:.5},{opacity:1}],{duration:180,easing:'ease-out'});
  };
  const sync=()=>{
   container.dataset.enhanced=String(desktop.matches);
   deck.hidden=!desktop.matches;
   entries.forEach(({step,button,panel})=>{
    button.disabled=!desktop.matches||!panel;
    if(panel)(desktop.matches?deck:step).append(panel);
    if(!desktop.matches){panel?.removeAttribute('hidden');button.removeAttribute('aria-pressed');delete step.dataset.active;}
   });
   if(desktop.matches)select(selected);
  };
  entries.forEach(({button,panel},index)=>{
   button.addEventListener('click',()=>select(index,true),{signal:listeners.signal});
   button.addEventListener('focus',()=>select(index,true),{signal:listeners.signal});
   panel?.addEventListener('beforematch',()=>select(index),{signal:listeners.signal});
  });
  desktop.addEventListener('change',sync,{signal:listeners.signal});
  document.addEventListener('astro:before-swap',()=>listeners.abort(),{once:true});
  sync();
 }
}
