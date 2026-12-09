/* Nights of Wonder: the inner pages. The home page's header, menu and progress ring, and the forms.
   Plain JavaScript, no libraries; loaded with defer, so the page is already on screen when this runs. */
(function(){
  var d=document, root=d.documentElement, rc=root.classList;
  function $(s,c){return (c||d).querySelector(s)}
  function $$(s,c){return [].slice.call((c||d).querySelectorAll(s))}

  /* screenshot mode (?still): every picture loads now */
  if(rc.contains('still')) $$('img[loading="lazy"]').forEach(function(im){ im.loading='eager'; });

  /* ---------- header and menu (as on the home page) ---------- */
  var hdr=$('.hdr'), btn=$('.hdr-btn'), menu=$('.menu');
  function setMenu(open){
    if(open){ var r=btn.getBoundingClientRect(); menu.style.setProperty('--mx',(r.left+r.width/2)+'px'); menu.style.setProperty('--my',(r.top+r.height/2)+'px'); }
    rc.toggle('menu-open',open); btn.setAttribute('aria-expanded',open); btn.setAttribute('aria-label',open?'Close menu':'Open menu');
    if(open) menu.removeAttribute('inert'); else menu.setAttribute('inert','');
  }
  if(hdr&&btn&&menu){
    btn.addEventListener('click',function(){ setMenu(!rc.contains('menu-open')); });
    menu.addEventListener('click',function(e){ if(e.target.closest('a')) setMenu(false); });
    addEventListener('keydown',function(e){ if(e.key==='Escape'&&rc.contains('menu-open')){ setMenu(false); btn.focus(); } });
    /* compact header after 70 px; the circle turns green over light sections; the ring shows how far down you are */
    var lights=$$('.on-paper'), queued=false, spL=-1;
    var pass=function(){
      queued=false; hdr.classList.toggle('compact',scrollY>70);
      var mid=btn.offsetTop+btn.offsetHeight/2, light=false;
      for(var i=0;i<lights.length;i++){ var r=lights[i].getBoundingClientRect(); if(r.top<=mid&&r.bottom>=mid){ light=true; break; } }
      hdr.classList.toggle('on-light',light);
      var max=root.scrollHeight-innerHeight, p=max>0?Math.min(1,Math.max(0,scrollY/max)):0;
      if(Math.abs(p-spL)>=.002){ spL=p; btn.style.setProperty('--sp',p.toFixed(4)); }
    };
    addEventListener('scroll',function(){ if(!queued){ queued=true; requestAnimationFrame(pass); } },{passive:true});
    addEventListener('resize',pass);
    pass();
  }

  /* ---------- forms ---------- */

  /* Where the answers go.
     Every form carries data-endpoint="". While it is empty nothing leaves the page: no request is made, nothing
     is stored, and the thank-you state shows with a small preview note. To wire a form, put the address in its
     data-endpoint attribute; send() below then POSTs to it. Pick the body that matches the service:

       Formspree             data-endpoint="https://formspree.io/f/XXXXXXXX"
                             fetch(url,{method:'POST',body:data,headers:{Accept:'application/json'}})      <- what runs now
       Google Apps Script    data-endpoint="https://script.google.com/macros/s/XXXX/exec" (doPost(e) reads e.parameter)
                             fetch(url,{method:'POST',body:new URLSearchParams(data),mode:'no-cors'})
                             (no-cors: the reply can't be read, so treat "no network error" as success)
       CRM webhook (JSON)    fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(toObject(data))})

     Each form also sends a hidden "form" field (rsvp, updates, participate) so one endpoint can take all three. */
  function send(form,data){
    var url=(form.getAttribute('data-endpoint')||'').trim();
    if(!url) return Promise.resolve('preview');                 /* TODO: no backend yet; the client hasn't said where submissions go */
    return fetch(url,{method:'POST',body:data,headers:{Accept:'application/json'}})
      .then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return 'sent'; });
  }
  /* FormData to a plain object; fields that repeat (the preferred dates) become lists */
  function toObject(data){
    var o={}; data.forEach(function(v,k){ if(k in o){ if(!Array.isArray(o[k])) o[k]=[o[k]]; o[k].push(v); } else o[k]=v; }); return o;
  }

  /* show or hide the parts that depend on a choice: data-when="role:brand" shows while the "role" radio is "brand".
     Hidden controls are disabled too, so they are neither checked nor sent. */
  function sync(form){
    $$('[data-when]',form).forEach(function(el){
      var p=el.getAttribute('data-when').split(':'), on=!!$('input[name="'+p[0]+'"][value="'+p[1]+'"]:checked',form);
      el.hidden=!on;
      $$('input,select,textarea',el).concat(/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)?[el]:[]).forEach(function(c){ c.disabled=!on; if(!on) mark(c,''); });
    });
  }

  function labelOf(c){
    var l=c.id&&$('label[for="'+c.id+'"]'); if(!l) return c.name;
    /* a label with two wordings (vendor or brand) reads the one on show */
    var parts=$$('[data-when]',l), t=parts.length?parts.filter(function(x){ return !x.hidden; }).map(function(x){ return x.textContent; }).join(''):l.textContent;
    return t.replace(/\(optional\)/i,'').replace(/\s+/g,' ').trim();
  }
  /* what is wrong with a field, in plain words; '' when it is fine */
  function problem(c){
    if(c.disabled||c.type==='checkbox'||c.type==='radio'||c.type==='hidden'||c.closest('.hp')) return '';
    var v=c.value.trim();
    if(c.required&&!v) return c.getAttribute('data-msg')||'Please fill in '+labelOf(c).toLowerCase()+'.';
    if(!v) return '';
    if(c.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Please enter an email address like name@example.com.';
    if(c.type==='tel'&&v.replace(/\D/g,'').length<7) return 'Please enter a phone number with at least 7 digits.';
    if(c.type==='tel'&&/[^\d\s()+.\-]/.test(v)) return 'Please use only digits, spaces, + ( ) - and dots.';
    if(c.type==='url'&&!/^https?:\/\/[^\s/.]+\.[^\s]{2,}$/i.test(v)) return 'Please enter a web address like https://example.com.';
    return '';
  }
  function mark(c,msg){
    var e=c.id&&d.getElementById(c.id+'-err'); if(e) e.textContent=msg;
    if(msg) c.setAttribute('aria-invalid','true'); else c.removeAttribute('aria-invalid');
    return !!msg;
  }

  $$('form[data-form]').forEach(function(form){
    var status=$('.status',form), thanks=d.getElementById(form.getAttribute('data-thanks')), submit=$('[type="submit"]',form), busy=false;

    /* ?as=brand or ?as=vendor (from the home page's two cards) picks the role */
    var as=(location.search.match(/[?&]as=(\w+)/)||[])[1];
    if(as){ var r=$('input[name="role"][value="'+as+'"]',form); if(r) r.checked=true; }
    form.addEventListener('change',function(e){ if(e.target.type==='radio') sync(form); });
    sync(form);

    /* a web address without https:// gets it added */
    $$('input[type="url"]',form).forEach(function(u){ u.addEventListener('blur',function(){ var v=u.value.trim(); if(v&&!/^[a-z]+:\/\//i.test(v)) u.value='https://'+v; }); });

    /* after the first try, a field is checked again as soon as it is changed or left */
    function recheck(e){ var c=e.target; if(!form._tried||!c.matches('input,select,textarea')) return; mark(c,problem(c)); }
    form.addEventListener('input',recheck);
    form.addEventListener('focusout',recheck);

    form.addEventListener('submit',function(e){
      e.preventDefault();
      if(busy) return;
      form._tried=true;
      var bad=$$('input,select,textarea',form).filter(function(c){ return mark(c,problem(c)); });
      if(bad.length){
        status.textContent=bad.length===1?'One thing to fix: '+labelOf(bad[0])+'.':bad.length+' things to fix: '+bad.map(labelOf).join(', ')+'.';
        bad[0].focus();
        return;
      }
      status.textContent='';
      var data=new FormData(form), trap=$('.hp input',form);
      data.delete(trap?trap.name:'');
      /* a filled trap means a robot: it gets the thank-you, nothing is sent */
      var go=trap&&trap.value?Promise.resolve('trap'):send(form,data);
      busy=true; submit.setAttribute('aria-disabled','true');
      go.then(function(how){
        var note=thanks&&$('.preview-note',thanks); if(note) note.hidden=how!=='preview';
        form.hidden=true; if(thanks){ thanks.hidden=false; thanks.focus(); }
        scrollTo({top:Math.max(0,(thanks||form.parentNode).getBoundingClientRect().top+scrollY-110),behavior:rc.contains('reduced')?'auto':'smooth'});
      }).catch(function(){
        status.textContent='Sorry, that didn’t go through. Please try again in a moment.';
      }).then(function(){ busy=false; submit.removeAttribute('aria-disabled'); });
    });
  });
})();
