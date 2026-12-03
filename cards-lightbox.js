/* Compositor-friendly, non-destructive card zoom.
   Moves the original card DOM node instead of duplicating images, signatures,
   foil, flip state, or Background Test processing. */
(() => {
  'use strict';
  if (window.DBLCardLightbox) return;
  let active=null;

  const reducedMotion=()=>
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;

  function node(tag,cls,text) {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text!==undefined) el.textContent=text;
    return el;
  }
  function position(rect) {
    return {left:rect.left,top:rect.top,width:rect.width,height:rect.height};
  }
  function motion(frame,fromRect,toRect,duration,done) {
    const dx=fromRect.left-toRect.left;
    const dy=fromRect.top-toRect.top;
    const sx=fromRect.width/toRect.width;
    const sy=fromRect.height/toRect.height;
    if(!(sx>0&&sy>0) || !Number.isFinite(dx+dy+sx+sy) ||
       duration===0) {done?.();return null;}
    const transforms=[
      'translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')',
      'translate3d(0,0,0) scale(1,1)'
    ];
    if(typeof frame.animate==='function') {
      const animation=frame.animate([
        {transform:transforms[0]},{transform:transforms[1]}
      ],{duration,easing:'cubic-bezier(.2,.77,.25,1)',fill:'both'});
      if(done) animation.onfinish=done;
      return animation;
    }
    // Keep the zoom animation working if Web Animations is unavailable.
    frame.style.transform=transforms[0];
    frame.style.transition='none';
    frame.offsetWidth; // flush initial layout before the transition
    frame.style.transition='transform '+duration+'ms cubic-bezier(.2,.77,.25,1)';
    window.requestAnimationFrame?.(()=>{frame.style.transform=transforms[1];});
    if(done) window.setTimeout(done,duration+32);
    return null;
  }
  function addAutographEditor(session,hint) {
    const {card,overlay,frame} = session;
    const api = card._dblAutograph;
    if (!api || api.get() === undefined || card.classList.contains('is-sealed')) return;
    const edit = node('button','dbl-auto-edit-launch','Edit Autograph');
    edit.type='button';
    overlay.append(edit);
    let cancel = null;
    session.cancelAutograph = ()=>cancel?.();
    edit.addEventListener('click', event=>{
      event.stopPropagation();
      if (cancel) return;
      const original = api.get();
      if (original === undefined) return;
      const defaults = {x:0,y:0,scale:1,rotation:0};
      let draft = original && !original.reset ? {...original} : {...defaults};
      let reset = !original || original.reset === true;
      let saving = false;
      if (card.classList.contains('is-turned')) card._dblFlip();
      card.classList.add('is-editing-autograph');
      overlay.classList.add('is-editing-autograph');
      hint.hidden=true;
      edit.hidden=true;
      const panel = node('div','dbl-auto-editor');
      panel.setAttribute('aria-label','Autograph placement controls');
      const controls = {};
      const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
      function preview() {
        api.preview(reset ? null : draft);
        for (const [key,{input,output,factor,suffix}] of Object.entries(controls)) {
          input.value=String(draft[key]*factor);
          output.textContent=Math.round(draft[key]*factor)+suffix;
        }
      }
      for (const [key,label,min,max,factor,suffix] of [
        ['x','Horizontal',-100,100,1,'%'],['y','Vertical',-100,100,1,'%'],
        ['scale','Size',40,160,100,'%'],['rotation','Angle',-45,45,1,'°']
      ]) {
        const row=node('label','dbl-auto-editor-row');
        const title=node('span','',label);
        const input=node('input',''); input.type='range';input.min=min;input.max=max;input.step=1;
        input.setAttribute('aria-label',label);
        const output=node('output','');
        row.append(title,input,output);panel.append(row);
        controls[key]={input,output,factor,suffix};
        input.addEventListener('input',()=>{reset=false;draft[key]=Number(input.value)/factor;preview();});
      }
      const actions=node('div','dbl-auto-editor-actions');
      const resetBtn=node('button','','Reset'),cancelBtn=node('button','','Cancel'),saveBtn=node('button','','Save');
      for (const b of [resetBtn,cancelBtn,saveBtn]) b.type='button';
      actions.append(resetBtn,cancelBtn,saveBtn);
      const message=node('div','dbl-auto-editor-message','Drag on card · Pinch to resize');
      message.setAttribute('role','status');
      panel.append(actions,message);overlay.append(panel);
      panel.addEventListener('click',e=>e.stopPropagation());
      const points=new Map();
      let gesture=null;
      const center=()=>{
        const p=[...points.values()];
        if(p.length<2)return {x:p[0]?.x||0,y:p[0]?.y||0,d:0,a:0};
        return {x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),a:Math.atan2(p[1].y-p[0].y,p[1].x-p[0].x)};
      };
      const baseline=()=>{gesture=points.size?{...center(),draft:{...draft}}:null;};
      const down=e=>{
        if(saving||points.size>=2)return;
        e.preventDefault();e.stopPropagation();
        points.set(e.pointerId,{x:e.clientX,y:e.clientY});
        card.setPointerCapture?.(e.pointerId);baseline();
      };
      const move=e=>{
        if(!points.has(e.pointerId)||!gesture||saving)return;
        e.preventDefault();
        points.set(e.pointerId,{x:e.clientX,y:e.clientY});
        const p=center(),rect=card.getBoundingClientRect(),g=gesture;
        if(!rect.width||!rect.height)return;
        reset=false;
        draft.x=clamp(g.draft.x+(p.x-g.x)/rect.width*100,-100,100);
        draft.y=clamp(g.draft.y+(p.y-g.y)/rect.height*100,-100,100);
        if(g.d>0&&p.d>0){
          draft.scale=clamp(g.draft.scale*p.d/g.d,.4,1.6);
          const angle=Math.atan2(Math.sin(p.a-g.a),Math.cos(p.a-g.a))*180/Math.PI;
          draft.rotation=clamp(g.draft.rotation+angle,-45,45);
        }
        preview();
      };
      const up=e=>{points.delete(e.pointerId);baseline();};
      const listeners=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['lostpointercapture',up]];
      for(const [type,fn] of listeners)card.addEventListener(type,fn);
      function finish(restore) {
        for(const [type,fn] of listeners)card.removeEventListener(type,fn);
        points.clear();
        if(restore)api.preview(api.get());
        card.classList.remove('is-editing-autograph');
        overlay.classList.remove('is-editing-autograph');
        panel.remove();hint.hidden=false;edit.hidden=false;cancel=null;
      }
      cancel=()=>finish(true);
      resetBtn.addEventListener('click',()=>{draft={...defaults};reset=true;preview();});
      cancelBtn.addEventListener('click',()=>{if(!saving)finish(true);});
      saveBtn.addEventListener('click',async()=>{
        if(saving)return;
        saving=true;
        for(const el of panel.querySelectorAll('button,input'))el.disabled=true;
        message.textContent='Saving…';
        let ok=false;
        try {ok=await api.save(reset?null:draft);} catch(_){}
        if(!cancel)return;
        if(ok){finish(true);return;}
        saving=false;
        for(const el of panel.querySelectorAll('button,input'))el.disabled=false;
        message.textContent='Could not save. Try again or cancel.';
      });
      preview();
      saveBtn.focus({preventScroll:true});
    });
  }
  function restore(session,focus=true) {
    if(session.done)return;
    session.done=true;
    session.cancelAutograph?.();
    session.openingAnimation?.cancel();
    session.closingAnimation?.cancel();
    if(session.placeholder.isConnected) {
      session.placeholder.replaceWith(session.card);
      if(focus)session.card.focus({preventScroll:true});
    } else {
      // A collection re-render may have removed the original slot. In that
      // case the new collection render owns the visible replacement.
      session.card.remove();
    }
    session.overlay.remove();
    document.body.style.overflow=session.oldOverflow;
    if(active===session)active=null;
    window.dispatchEvent?.(new Event('dbl:card-lightbox-close'));
  }

  function close(immediate=false) {
    const session=active;
    if(!session||session.closing)return;
    session.cancelAutograph?.();
    session.closing=true;
    session.overlay.classList.remove('is-open');
    session.overlay.classList.add('is-zooming');
    if(immediate||reducedMotion()||!session.placeholder.isConnected) {
      restore(session,!immediate);
      return;
    }
    // Reuse the GPU-composited opening transform in reverse rather than
    // cancelling it and forcing a new layout/animation. This also avoids
    // jumping to full size when someone taps outside mid-zoom.
    if(session.openingAnimation?.reverse) {
      session.openingAnimation.onfinish=()=>restore(session);
      session.openingAnimation.reverse();
      return;
    }
    const source=position(session.frame.getBoundingClientRect());
    const destination=position(session.placeholder.getBoundingClientRect());
    // Reverse the exact original viewport-to-card animation.
    const dx=destination.left-source.left,dy=destination.top-source.top;
    const sx=destination.width/source.width,sy=destination.height/source.height;
    if(!(sx>0&&sy>0)||!Number.isFinite(dx+dy+sx+sy)) {
      restore(session);return;
    }
    if(typeof session.frame.animate==='function') {
      session.closingAnimation=session.frame.animate([
        {transform:'translate3d(0,0,0) scale(1,1)'},
        {transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')'}
      ],{duration:280,easing:'cubic-bezier(.35,0,.6,1)',fill:'forwards'});
      session.closingAnimation.onfinish=()=>restore(session);
    } else {
      session.frame.style.transition='transform 280ms cubic-bezier(.35,0,.6,1)';
      session.frame.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')';
      window.setTimeout(()=>restore(session),312);
    }
  }

  function open(card) {
    if(!card||!card.parentNode)return false;
    if(active) {
      if(active.card===card)return true;
      close(true);
    }
    const rect=position(card.getBoundingClientRect());
    if(!(rect.width>0&&rect.height>0))return false;
    const placeholder=node('div','dbl-cards-card dbl-cards-lightbox-placeholder');
    placeholder.setAttribute('aria-hidden','true');
    placeholder.tabIndex=-1;
    placeholder.dataset.cardId=card.dataset.cardId;
    placeholder.dataset.cardName=card.dataset.cardName;

    const overlay=node('div','dbl-cards-lightbox is-zooming');
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label','Enlarged basketball card. Tap the card to flip; tap outside or press Escape to close.');
    const backdrop=node('div','dbl-cards-lightbox-backdrop');
    backdrop.setAttribute('aria-hidden','true');
    const frame=node('div','dbl-cards-lightbox-frame');
    const hint=node('p','dbl-cards-lightbox-hint',
      'Tap card to flip · Tap outside to close');
    overlay.append(backdrop,frame,hint);

    card.replaceWith(placeholder);
    card.classList.remove('dbl-cards-appearing');
    frame.appendChild(card);
    const oldOverflow=document.body.style.overflow;
    document.body.appendChild(overlay);
    const session={card,placeholder,overlay,frame,oldOverflow,
      done:false,closing:false,openingAnimation:null,closingAnimation:null};
    active=session;
    document.body.style.overflow='hidden';
    overlay.addEventListener('click',event=>{
      if(active===session&&!card.contains(event.target)&&!overlay.classList.contains('is-editing-autograph'))close();
    });
    addAutographEditor(session,hint);
    // Fit only this enlarged card before the first animation frame. The
    // full 36+ card binder must not be measured while the zoom is moving.
    window.dispatchEvent?.(new Event('dbl:card-lightbox-open'));
    const frameRect=position(frame.getBoundingClientRect());
    const duration=reducedMotion()?0:300;
    session.openingAnimation=motion(frame,rect,frameRect,duration,()=>{
      if(active===session&&!session.closing)overlay.classList.remove('is-zooming');
    });
    window.requestAnimationFrame?.(()=>{
      if(active===session&&!session.closing)overlay.classList.add('is-open');
    });
    if(duration===0)overlay.classList.add('is-open');
    card.focus({preventScroll:true});
    return true;
  }
  // Escape dismisses the lightbox. Tab stays within the active card, so
  // offscreen pack/collection controls cannot steal keyboard focus.
  document.addEventListener('keydown',event=>{
    if(!active)return;
    if(event.key==='Escape') {
      event.preventDefault();
      close();
    } else if(event.key==='Tab') {
      const card=active.card;
      const controls=[card,...active.overlay.querySelectorAll(
        'button:not([disabled]):not([tabindex="-1"]), '+
        'input:not([disabled]):not([tabindex="-1"]), '+
        '[tabindex="0"]'
      )].filter((el,i,list)=>list.indexOf(el)===i&&el.getClientRects().length);
      if(!controls.length){event.preventDefault();card.focus();return;}
      const current=controls.indexOf(document.activeElement);
      const next=event.shiftKey
        ? (current<=0?controls.length-1:current-1)
        : (current<0||current>=controls.length-1?0:current+1);
      event.preventDefault();controls[next].focus();
    }
  });
  window.DBLCardLightbox=Object.freeze({
    open,close,isOpen:card=>!!active&&active.card===card,
    get container(){return active?.frame||null;}
  });
})();