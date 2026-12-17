/* Display binder: saved card IDs only, never an ownership or trade ledger. */
(() => {
  const KEY='dbl-display-binder:v1', PAGE=9, MAX=9000;
  const blank=()=>({version:1,slots:Array(PAGE).fill(null)});
  function validateLayout(raw){
    if(!raw||raw.version!==1||!Array.isArray(raw.slots)||raw.slots.length<PAGE||
       raw.slots.length>MAX||raw.slots.length%PAGE!==0)throw Error('Invalid binder layout.');
    const seen=new Set();
    const slots=raw.slots.map(id=>{
      if(id===null)return null;
      if(typeof id!=='string'||!id.length||id.length>256||seen.has(id))
        throw Error('Invalid or duplicate binder card ID.');
      seen.add(id);return id;
    });
    return {version:1,slots};
  }
  function place(layout,id){
    const next=validateLayout(layout);
    const existing=next.slots.indexOf(id);
    if(existing>=0)return {layout:next,index:existing,added:false};
    let index=next.slots.indexOf(null);
    if(index<0){
      if(next.slots.length>=MAX)throw Error('The binder is full.');
      index=next.slots.length;next.slots.push(...Array(PAGE).fill(null));
    }
    next.slots[index]=id;
    return {layout:validateLayout(next),index,added:true};
  }
  function read(){
    const raw=localStorage.getItem(KEY);
    return raw===null?blank():validateLayout(JSON.parse(raw));
  }
  function write(layout){localStorage.setItem(KEY,JSON.stringify(validateLayout(layout)));}
  // Keep existing pocket assignments; preserve incoming positions when free,
  // then place conflicts into remaining pockets. Never duplicate an edition.
  function mergeLayouts(local,incoming){
    const next=validateLayout(local), source=validateLayout(incoming);
    const before=JSON.stringify(next);
    while(next.slots.length<source.slots.length)next.slots.push(null);
    const seen=new Set(next.slots.filter(Boolean)), deferred=[];
    let added=0;
    source.slots.forEach((id,index)=>{
      if(id===null||seen.has(id))return;
      seen.add(id);added++;
      if(next.slots[index]===null)next.slots[index]=id;
      else deferred.push(id);
    });
    let cursor=0;
    for(const id of deferred){
      while(cursor<next.slots.length&&next.slots[cursor]!==null)cursor++;
      if(cursor===next.slots.length){
        if(next.slots.length>=MAX)throw Error('Merged binder exceeds the page limit.');
        next.slots.push(...Array(PAGE).fill(null));
      }
      next.slots[cursor++]=id;
    }
    return {layout:validateLayout(next),added,changed:before!==JSON.stringify(next)};
  }
  function previewMerge(incoming){return mergeLayouts(read(),incoming);}
  function mergeBackup(incoming){
    try{
      const plan=previewMerge(incoming);
      if(plan.changed){
        write(plan.layout);
        window.dispatchEvent(new Event('dbl:display-binder-imported'));
      }
      return {ok:true,added:plan.added,changed:plan.changed};
    }catch(error){return {ok:false,error:error.message||'Could not save binder.'};}
  }
  function init({view,api,cardElement,onOpen,scheduleFit,canHold}){
    if(!view)return null;
    let page=0, pending=null, origin=null;
    const make=(tag,cls,text)=>{
      const el=document.createElement(tag);if(cls)el.className=cls;
      if(text!==undefined)el.textContent=text;return el;
    };
    const btn=(text,cls='dbl-display-binder-btn')=>{
      const el=make('button',cls,text);el.type='button';return el;
    };
    const heading=make('header','dbl-display-binder-heading');
    heading.append(make('h3','','Binder'),make('p','','Press and hold a collected card to add it. Each sheet holds nine cards.'));
    const toolbar=make('div','dbl-display-binder-toolbar');
    const prev=btn('‹ Previous'),next=btn('Next ›'),addPage=btn('+ Page');
    const pageLabel=make('strong','dbl-display-binder-page');pageLabel.setAttribute('aria-live','polite');
    toolbar.append(prev,pageLabel,next,addPage);
    const sheet=make('div','dbl-display-binder-sheet');
    sheet.setAttribute('aria-label','Nine-pocket binder sheet');
    const status=make('p','dbl-display-binder-status');status.setAttribute('role','status');
    view.append(heading,toolbar,sheet,status);
    const dialog=make('dialog','dbl-display-binder-dialog');
    dialog.setAttribute('aria-labelledby','dblDisplayBinderDialogTitle');
    const title=make('h3','','Binder');title.id='dblDisplayBinderDialogTitle';
    const description=make('p','dbl-display-binder-message');
    const actions=make('div','dbl-display-binder-dialog-actions');
    const confirm=btn('Add to Binder'),go=btn('View Binder'),cancel=btn('Cancel');
    actions.append(confirm,go,cancel);dialog.append(title,description,actions);
    document.body.append(dialog);
    const owned=id=>api.status.ready&&api.items.some(c=>c.id===id&&c.count>0&&c.type!=='background-test');
    const show=()=>{
      if(view.hidden)return;
      let layout;
      try{layout=read();}catch(error){status.textContent='Binder could not be read: '+error.message;return;}
      const total=layout.slots.length/PAGE;
      page=Math.max(0,Math.min(total-1,page));
      pageLabel.textContent='Page '+(page+1)+' of '+total;
      prev.disabled=page===0;next.disabled=page===total-1;addPage.disabled=layout.slots.length>=MAX;
      const cards=new Map(api.items.filter(c=>c.count>0&&c.type!=='background-test').map(c=>[c.id,c]));
      const frag=document.createDocumentFragment();
      for(let i=0;i<PAGE;i++){
        const index=page*PAGE+i,id=layout.slots[index],card=cards.get(id);
        const pocket=make('div','dbl-display-binder-pocket');
        pocket.dataset.pocket=String(i+1);
        if(card){
          pocket.appendChild(cardElement(card));
        }else if(id&&api.status.ready){
          const missing=btn('Card unavailable · Remove','dbl-display-binder-missing');
          missing.addEventListener('click',()=>openMenu({id,name:'Unavailable card'},missing,true));
          pocket.appendChild(missing);
        }else{
          pocket.setAttribute('aria-label',id?'Loading pocket '+(i+1):'Empty pocket '+(i+1));
        }
        frag.appendChild(pocket);
      }
      sheet.replaceChildren(frag);
      status.textContent=api.status.ready?
        layout.slots.filter(Boolean).length+' cards placed · '+total+' '+(total===1?'sheet':'sheets'):
        'Restoring your collected cards…';
      scheduleFit();
    };
    prev.addEventListener('click',()=>{page--;show();});
    next.addEventListener('click',()=>{page++;show();});
    addPage.addEventListener('click',()=>{
      try{
        const layout=read();if(layout.slots.length>=MAX)return;
        layout.slots.push(...Array(PAGE).fill(null));write(layout);
        page=layout.slots.length/PAGE-1;show();
      }catch(error){status.textContent='Could not save binder: '+error.message;}
    });
    function openMenu(card,element,remove=false){
      if(dialog.open)return;
      if(!remove&&!owned(card.id))return;
      origin=element;
      let index=-1;
      try{index=read().slots.indexOf(card.id);}
      catch(error){
        pending=null;title.textContent='Binder unavailable';description.textContent=error.message;
        confirm.hidden=true;go.hidden=true;cancel.textContent='Close';dialog.showModal();return;
      }
      pending={card,remove,index};
      title.textContent=card.name||'Card';
      confirm.hidden=!remove&&index>=0;
      go.hidden=remove||index<0;
      confirm.textContent=remove?'Remove from Binder':'Add to Binder';
      cancel.textContent='Cancel';
      description.textContent=remove?'Remove this card from its pocket? Your collection will not change.':
        index>=0?'This card is already in your binder on page '+(Math.floor(index/PAGE)+1)+'.':
        'Add this card to the first available pocket? It will remain in My Collection.';
      dialog.showModal();cancel.focus({preventScroll:true});
    }
    confirm.addEventListener('click',()=>{
      if(!pending)return;
      const {card,remove}=pending;
      try{
        let layout=read(),index=layout.slots.indexOf(card.id);
        if(remove){
          if(index>=0){layout.slots[index]=null;write(layout);}
          page=Math.floor(Math.max(0,index)/PAGE);dialog.close();show();return;
        }
        if(!owned(card.id))throw Error('You no longer own this card.');
        const result=place(layout,card.id);
        if(result.added)write(result.layout);
        page=Math.floor(result.index/PAGE);
        pending.index=result.index;
        description.textContent='Placed on page '+(page+1)+', pocket '+(result.index%PAGE+1)+'.';
        confirm.hidden=true;go.hidden=false;cancel.textContent='Done';
      }catch(error){description.textContent='Could not update binder: '+error.message;}
    });
    go.addEventListener('click',()=>{
      if(pending?.index>=0)page=Math.floor(pending.index/PAGE);
      dialog.close();onOpen();show();
    });
    cancel.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.addEventListener('close',()=>{
      pending=null;
      if(origin?.isConnected&&!origin.closest('[hidden]'))origin.focus?.({preventScroll:true});
      origin=null;
    });
    function attach(element,card){
      let timer=null,start=null,suppressUntil=0;
      const eligible=()=>!element.classList.contains('is-sealed')&&
        !element.classList.contains('is-editing-autograph')&&
        card.type!=='background-test'&&canHold(element)&&owned(card.id);
      const stop=()=>{if(timer!==null)clearTimeout(timer);timer=null;start=null;};
      const menu=()=>{
        stop();if(!eligible())return;
        suppressUntil=Date.now()+1000;
        openMenu(card,element,sheet.contains(element));
      };
      const control=event=>event.target.closest?.('button,input,select,textarea,a,[contenteditable="true"]');
      element.addEventListener('pointerdown',event=>{
        stop();
        if(event.button!==0||event.isPrimary===false||control(event)||!eligible())return;
        start={x:event.clientX,y:event.clientY,id:event.pointerId};
        timer=setTimeout(menu,550);
      });
      element.addEventListener('pointermove',event=>{
        if(start&&event.pointerId===start.id&&Math.hypot(event.clientX-start.x,event.clientY-start.y)>10)stop();
      });
      for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])
        element.addEventListener(type,stop);
      element.addEventListener('contextmenu',event=>{
        if(control(event)||!eligible())return;
        event.preventDefault();event.stopPropagation();menu();
      });
      element.addEventListener('click',event=>{
        if(Date.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}
      },true);
      element.addEventListener('keydown',event=>{
        if(event.target===element&&(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10'))&&eligible()){
          event.preventDefault();event.stopImmediatePropagation();menu();
        }
      },true);
    }
    window.addEventListener('storage',event=>{if(event.key===KEY)show();});
    window.addEventListener('dbl:display-binder-imported',show);
    window.addEventListener('dbl:saved-links-imported',event=>{if(event.detail?.extras?.includes('displayBinder'))show();});
    return {show,attach,close:()=>{if(dialog.open)dialog.close();},sheet};
  }
  window.DBLDisplayBinder=Object.freeze({init,validateLayout,place,mergeLayouts,exportSnapshot:read,previewMerge,mergeBackup});
})();
