/* ==========================================================
   EXPEDIENT · Repàs de lectures — navegació i interactius
   ========================================================== */
(function(){
  "use strict";
  const deck   = document.getElementById('deck');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const tabsEl = document.getElementById('tabs');
  const countEl= document.getElementById('count');
  const prog   = document.getElementById('progress');
  const notes  = document.getElementById('notes');
  const notesBody = document.getElementById('notesBody');
  const indexEl= document.getElementById('index');
  const stepBtn= document.getElementById('stepbtn');
  let cur = 0;

  /* ---------- numeració i pestanyes ---------- */
  slides.forEach((s,i)=>{ s.dataset.i = i; s.id = s.id || ('s'+(i+1)); });
  const groups = [];
  slides.forEach((s,i)=>{
    const g = s.dataset.exp;
    if(!groups.length || groups[groups.length-1].exp !== g){
      groups.push({exp:g, label:s.dataset.tab || g, first:i, items:[]});
    }
    groups[groups.length-1].items.push(i);
  });
  groups.forEach(g=>{
    const b = document.createElement('button');
    b.innerHTML = '<span class="n">'+g.exp+'</span>'+g.label;
    b.addEventListener('click', ()=>go(g.first));
    g.btn = b; tabsEl.appendChild(b);
  });

  /* ---------- índex ---------- */
  function buildIndex(){
    const cols = indexEl.querySelector('.cols'); cols.innerHTML='';
    groups.forEach(g=>{
      const d = document.createElement('div'); d.className='grp';
      d.innerHTML = '<h4>'+g.exp+' · '+g.label+'</h4>';
      g.items.forEach(i=>{
        const s = slides[i];
        const a = document.createElement('a'); a.href='#';
        a.innerHTML = '<span class="i">'+String(i+1).padStart(2,'0')+'</span><span>'+(s.dataset.title||'—')+(s.hasAttribute('data-extra')?' <em class="small">(si hi ha temps)</em>':'')+'</span>';
        if(s.hasAttribute('data-extra')) a.classList.add('extra');
        if(i===cur) a.classList.add('cur');
        a.addEventListener('click', e=>{e.preventDefault(); toggleIndex(false); go(i);});
        d.appendChild(a);
      });
      cols.appendChild(d);
    });
  }
  function toggleIndex(on){
    const v = on===undefined ? !indexEl.classList.contains('on') : on;
    if(v) buildIndex();
    indexEl.classList.toggle('on', v);
  }

  /* ---------- navegació ---------- */
  let lockUntil = 0;
  function go(i, instant){
    i = Math.max(0, Math.min(slides.length-1, i));
    if(Math.abs(i-cur) > 2) instant = true;   // salts llargs (índex, Inici/Fi): directe
    lockUntil = Date.now() + (instant ? 80 : 900);
    const target = slides[i].offsetTop;
    deck.scrollTo({top: target, behavior: instant ? 'instant' : 'smooth'});
    setCur(i);
    // xarxa de seguretat: si l'animació no s'ha completat, salta directament
    setTimeout(()=>{ if(cur===i && Math.abs(deck.scrollTop - target) > 4) deck.scrollTo({top: target, behavior:'instant'}); }, 950);
  }
  function pendingFrags(s){ return Array.from(s.querySelectorAll('.frag:not(.shown)')); }
  function next(){
    const s = slides[cur];
    const p = pendingFrags(s);
    if(p.length && !s.classList.contains('reveal-all')){ showFrag(p[0]); return; }
    go(cur+1);
  }
  function prev(){ go(cur-1); }
  function showFrag(f){
    f.classList.add('shown');
    if(f.matches('.bars')) f.classList.add('go');
    f.querySelectorAll('.bars').forEach(b=>b.classList.add('go'));
    if(f.matches('.q')) f.classList.add('open');
    const qi = f.closest && f.closest('.qi'); if(qi) qi.classList.add('done');
    updateStep();
  }
  function revealAll(){
    const s = slides[cur];
    s.querySelectorAll('.frag').forEach(showFrag);
    s.querySelectorAll('.q').forEach(q=>q.classList.add('open'));
  }
  function updateStep(){
    const n = pendingFrags(slides[cur]).length;
    stepBtn.classList.toggle('on', n>0);
    stepBtn.textContent = '▸ SEGÜENT PAS ('+n+')';
  }
  stepBtn.addEventListener('click', next);

  function setCur(i){
    if(i===cur && countEl.textContent) { updateStep(); return; }
    cur = i;
    countEl.textContent = String(i+1).padStart(2,'0')+' / '+slides.length;
    prog.style.width = ((i)/(slides.length-1)*100)+'%';
    groups.forEach(g=>g.btn.classList.toggle('on', g.items.includes(i)));
    const onBtn = groups.find(g=>g.items.includes(i));
    if(onBtn) onBtn.btn.scrollIntoView({block:'nearest', inline:'nearest'});
    renderNotes();
    updateStep();
    // barres que no són fragments: anima en arribar
    slides[i].querySelectorAll('.bars:not(.frag)').forEach(b=>b.classList.add('go'));
    try{ if(history.replaceState) history.replaceState(null,'','#'+slides[i].id); }catch(e){}
  }

  // detectar la diapositiva visible en fer scroll manual
  let tick = null;
  deck.addEventListener('scroll', ()=>{
    if(tick || Date.now() < lockUntil) return;
    tick = requestAnimationFrame(()=>{
      tick = null;
      const y = deck.scrollTop + window.innerHeight*0.35;
      let best = 0;
      for(let k=0;k<slides.length;k++){ if(slides[k].offsetTop <= y) best = k; else break; }
      if(best!==cur) setCur(best);
    });
  });

  /* ---------- barra de desplaçament pròpia (rail + percentatge) ---------- */
  const rail = document.createElement('div'); rail.id = 'rail';
  rail.innerHTML = '<div class="trk"><div class="fill"></div></div><div class="pill"><b>0%</b><span></span></div>';
  document.body.appendChild(rail);
  const trk = rail.querySelector('.trk'), rFill = rail.querySelector('.fill'), rPill = rail.querySelector('.pill');
  groups.forEach(g=>{
    const t = document.createElement('button'); t.className = 'tick';
    t.dataset.label = g.exp+' · '+g.label; t.title = '';
    t.addEventListener('click', e=>{ e.stopPropagation(); go(g.first, true); });
    g.tick = t; trk.appendChild(t);
  });
  trk.addEventListener('click', e=>{
    const r = trk.getBoundingClientRect();
    const y = (e.clientY - r.top)/r.height * (deck.scrollHeight - deck.clientHeight);
    let best = 0; slides.forEach((s,k)=>{ if(s.offsetTop <= y + window.innerHeight*0.5) best = k; });
    go(best, true);
  });
  let railHide = null;
  function updRail(show){
    const max = (deck.scrollHeight - deck.clientHeight) || 1;
    const p = Math.max(0, Math.min(1, deck.scrollTop/max));
    rFill.style.height = (p*100)+'%';
    rPill.style.top = (p*100)+'%';
    let k = 0; for(let j=0;j<slides.length;j++){ if(slides[j].offsetTop <= deck.scrollTop + window.innerHeight*0.35) k = j; else break; }
    const g = groups.find(x=>x.items.includes(k));
    rPill.querySelector('b').textContent = Math.round(p*100)+'%';
    rPill.querySelector('span').textContent = (g ? g.label+' · ' : '')+String(k+1).padStart(2,'0')+'/'+slides.length;
    groups.forEach(x=>{
      x.tick.style.top = Math.min(100, slides[x.first].offsetTop/max*100)+'%';
      x.tick.classList.toggle('past', slides[x.first].offsetTop <= deck.scrollTop + 5);
    });
    if(show === false) return;
    rail.classList.add('active'); clearTimeout(railHide);
    railHide = setTimeout(()=>rail.classList.remove('active'), 1200);
  }
  deck.addEventListener('scroll', ()=>updRail(), {passive:true});
  window.addEventListener('resize', ()=>updRail(false));

  /* ---------- notes ---------- */
  function renderNotes(){
    const s = slides[cur];
    const a = s.querySelector('aside.notes');
    const t = s.dataset.title || '';
    let h = '<div class="mono small" style="color:#bdb6a6;margin-bottom:.4rem">'+String(cur+1).padStart(2,'0')+' · '+t+'</div>';
    if(a){
      if(a.dataset.time) h += '<span class="time">⏱ '+a.dataset.time+'</span>';
      h += a.innerHTML;
    } else h += '<p style="color:#9a9384">Sense notes per a aquesta diapositiva.</p>';
    notesBody.innerHTML = h;
  }
  function toggleNotes(){ notes.classList.toggle('on'); }

  function printNotes(){
    const w = window.open('', '_blank');
    if(!w){ alert('El navegador ha bloquejat la finestra emergent. Permet-la per veure les notes.'); return; }
    let h = '<!doctype html><html lang="ca"><head><meta charset="utf-8"><title>Notes · Repàs de lectures</title>'+
      '<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1.5rem;line-height:1.5;color:#1a1916;background:#fff}'+
      'h1{font-family:Bahnschrift,Arial Narrow,sans-serif;text-transform:uppercase}'+
      'section{border-top:2px solid #1a1916;padding:.6rem 0 1rem;break-inside:avoid}'+
      'h2{font-family:Bahnschrift,Arial Narrow,sans-serif;font-size:1.1rem;text-transform:uppercase;margin:.3rem 0}'+
      '.time{display:inline-block;background:#F4D35E;font:700 .8rem Courier New,monospace;padding:.15rem .4rem}'+
      'h5{font:700 .78rem Courier New,monospace;text-transform:uppercase;margin:.7rem 0 .2rem;color:#B3261E}'+
      '.warn{border:1.5px dashed #B3261E;padding:.4rem .6rem}.ex{color:#7a7468;font-size:.8rem}</style></head><body>'+
      '<h1>Repàs de lectures · notes</h1><p class="ex">Explicacions ampliades de cada diapositiva. Pots imprimir-les.</p>';
    slides.forEach((s,i)=>{
      const a = s.querySelector('aside.notes');
      if(!a) return;
      h += '<section><h2>'+String(i+1).padStart(2,'0')+' · '+(s.dataset.title||'')+(s.hasAttribute('data-extra')?' <span class="ex">(si hi ha temps)</span>':'')+'</h2>';
      if(a.dataset.time) h += '<span class="time">⏱ '+a.dataset.time+'</span>';
      h += a.innerHTML + '</section>';
    });
    h += '</body></html>';
    w.document.open(); w.document.write(h); w.document.close();
  }

  /* ---------- teclat ---------- */
  document.addEventListener('keydown', e=>{
    if(e.target && e.target.matches && e.target.matches('input,textarea,select')) return;
    if(e.ctrlKey||e.metaKey||e.altKey) return;
    const k = e.key;
    if(document.getElementById('blackout').classList.contains('on') && k!=='b' && k!=='B'){ document.getElementById('blackout').classList.remove('on'); e.preventDefault(); return; }
    if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(k)){ e.preventDefault(); closeOverlays(); next(); }
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(k)){ e.preventDefault(); closeOverlays(); prev(); }
    else if(k==='Home'){ e.preventDefault(); go(0); }
    else if(k==='End'){ e.preventDefault(); go(slides.length-1); }
    else if(k==='n'||k==='N'){ toggleNotes(); }
    else if(k==='i'||k==='I'||k==='m'||k==='M'){ toggleIndex(); }
    else if(k==='r'||k==='R'){ revealAll(); updateStep(); }
    else if(k==='p'||k==='P'){ printNotes(); }
    else if(k==='b'||k==='B'||k==='.'){ document.getElementById('blackout').classList.toggle('on'); }
    else if(k==='l'||k==='L'){ const on=document.documentElement.classList.toggle('light'); try{localStorage.setItem('repas-light', on?'1':'0');}catch(_){} }
    else if(k==='f'||k==='F'){ if(!document.fullscreenElement) document.documentElement.requestFullscreen().catch(()=>{}); else document.exitFullscreen(); }
    else if(k==='?'||k==='h'||k==='H'){ document.getElementById('help').classList.toggle('on'); }
    else if(k==='Escape'){ closeOverlays(); }
  });
  function closeOverlays(){
    indexEl.classList.remove('on');
    document.getElementById('help').classList.remove('on');
    document.getElementById('modal').classList.remove('on');
  }
  document.getElementById('helpBtn').addEventListener('click', ()=>document.getElementById('help').classList.toggle('on'));
  document.getElementById('help').addEventListener('click', e=>{ if(e.target.id==='help') e.currentTarget.classList.remove('on'); });
  document.getElementById('blackout').addEventListener('click', e=>e.currentTarget.classList.remove('on'));
  document.getElementById('notesClose').addEventListener('click', toggleNotes);
  document.getElementById('notesPrint').addEventListener('click', printNotes);

  /* ---------- preguntes a la sala ---------- */
  document.querySelectorAll('.q').forEach(q=>{
    if(!q.querySelector('.hint')){ const h=document.createElement('span'); h.className='hint'; h.textContent='CLIC PER RESPOSTA'; q.appendChild(h); }
    q.addEventListener('click', ()=>{ q.classList.toggle('open'); if(q.classList.contains('frag')) q.classList.add('shown'); updateStep(); });
  });

  /* ---------- modal (mapa d'examen) ---------- */
  const modal = document.getElementById('modal');
  modal.addEventListener('click', e=>{ if(e.target===modal || e.target.classList.contains('x')) modal.classList.remove('on'); });
  document.querySelectorAll('[data-q]').forEach(c=>{
    c.addEventListener('click', ()=>{
      modal.querySelector('h3').textContent = c.dataset.qt || 'Pregunta';
      modal.querySelector('.qt').textContent = c.dataset.q;
      modal.querySelector('.qx').innerHTML = c.dataset.qx || '';
      modal.classList.add('on');
    });
  });

  /* ---------- flip cards ---------- */
  document.querySelectorAll('.flip').forEach(f=>f.addEventListener('click', ()=>f.classList.toggle('on')));
  /* QA */
  document.querySelectorAll('.qa .qi').forEach(q=>q.addEventListener('click', ()=>{ const r=q.querySelector('.qr'); if(r) showFrag(r); }));

  /* ---------- cadena (finestres trencades) ---------- */
  document.querySelectorAll('.chain').forEach(ch=>{
    const lks = Array.from(ch.querySelectorAll('.lk'));
    const out = document.getElementById(ch.dataset.out);
    lks.forEach((l,i)=>l.addEventListener('click', ()=>{
      lks.forEach((x,j)=>x.classList.toggle('on', j<=i));
      if(out) out.innerHTML = l.dataset.d || '';
    }));
  });

  /* ---------- definició clicable ---------- */
  document.querySelectorAll('.def').forEach(d=>{
    const out = document.getElementById(d.dataset.out);
    d.querySelectorAll('.seg').forEach(s=>s.addEventListener('click', ()=>{
      d.querySelectorAll('.seg').forEach(x=>x.classList.remove('on'));
      s.classList.add('on');
      out.innerHTML = s.dataset.d;
    }));
  });

  /* ---------- diagrama causal (Lectura 2) ---------- */
  /* explorador genèric: .xp amb elements [data-d] → .xp-out */
  document.querySelectorAll('.xp').forEach(x=>{
    const out = x.querySelector('.xp-out');
    const pks = Array.from(x.querySelectorAll('.pk[data-d]'));
    pks.forEach(p=>p.addEventListener('click', ()=>{
      pks.forEach(q=>q.classList.toggle('on', q===p));
      if(out) out.innerHTML = p.dataset.d;
    }));
  });

  const causal = document.getElementById('causal');
  if(causal){
    const modes = {
      1:{show:['nA','nB','corr'], t:'<h4>1 · Correlació</h4><p>Les dues variables <b>varien juntes de manera sistemàtica</b>. Pot ser <b>positiva</b> (alçada ↔ pes) o <b>negativa</b> (quilòmetres del cotxe ↔ preu). No cal que sigui perfecta.</p><p class="red">Necessària, però NO suficient per parlar de causa.</p>'},
      2:{show:['nA','nB','fwd'], t:'<h4>2 · Raó teòrica</h4><p>Cal una <b>explicació coherent</b> de per què A produiria B. Exemple del text: la disciplina dura transmet ràbia i no afecte, i el fill es rebel·la; la disciplina erràtica fa que la mala conducta quedi sovint sense càstig.</p><p class="muted small">Cid i Larrauri ho anomenen el <b>mecanisme causal</b>.</p>'},
      3:{show:['nA','nB','fwd','rev'], t:'<h4>3 · Seqüència temporal</h4><p>La correlació no diu la <b>direcció</b>. Escenari alternatiu: uns pares afectuosos amb un fill que ja delinqueix acaben frustrats i passen a una disciplina dura o inexistent. Llavors <b>la delinqüència causa la disciplina</b>.</p><p class="red">Solució: saber què passa primer → disseny longitudinal.</p>'},
      4:{show:['nA','nB','nC','fwd','spA','spB'], t:'<h4>4 · Absència d\'espurietat</h4><p>Una <b>tercera variable</b> pot causar totes dues coses. Si les famílies amb pocs ingressos tenen més disciplina erràtica <i>i</i> més delinqüència, la relació pot ser <b>espúria</b>.</p><p class="red">Solució: controlar la variable (comparar només famílies de renda baixa entre elles).</p>'},
      5:{show:['nA','nB','fwd'], t:'<h4>I al final… probabilitat</h4><p>Una relació causal és sempre una afirmació <b>probabilística</b>, mai una certesa. Com amb el tabac i el càncer: la majoria de fumadors no el tenen, però en tenen <b>més probabilitat</b>.</p><p>Per què ens interessa? Per <b>intervenir</b>: classes de parentalitat per a famílies d\'alt risc.</p>'}
    };
    const btns = causal.querySelectorAll('.modes button');
    const expl = causal.querySelector('.expl');
    const parts = ['nA','nB','nC','corr','fwd','rev','spA','spB'];
    function setMode(m){
      btns.forEach(b=>b.classList.toggle('on', b.dataset.m==m));
      parts.forEach(p=>{ const el = causal.querySelector('#'+p); if(el){ el.classList.toggle('show', modes[m].show.includes(p)); el.classList.toggle('hide', !modes[m].show.includes(p)); }});
      expl.innerHTML = modes[m].t;
    }
    btns.forEach(b=>b.addEventListener('click', ()=>setMode(b.dataset.m)));
    setMode(1);
  }

  /* ---------- laboratori d'investigació (Lectura 2) ---------- */
  const lab = document.getElementById('lab');
  if(lab){
    const H = {
      sup:{h:'Els adolescents menys supervisats per la família cometen més delictes', src:'Examen 2023-24 · P2',
        vi:'<b>VI:</b> grau de supervisió familiar (els pares saben on és, amb qui i fins a quina hora). <b>VD:</b> conducta delictiva (enquesta d\'autoinforme del darrer any; registres oficials com a complement).',
        rt:'<b>Teoria del control</b> (Hirschi): menys supervisió → menys vincle i menys control → el delicte "costa" menys. També més oportunitats sense adults.',
        co:'Mostra àmplia de joves (instituts). Comprovar que, a <b>menys</b> supervisió, <b>més</b> delictes (correlació negativa supervisió–delicte).',
        sq:'<b>Longitudinal:</b> mesurar la supervisió a T1 i la delinqüència a T2. Risc de <b>causalitat inversa</b>: el fill que delinqueix s\'amaga i menteix, i els pares en perden el control.',
        es:'Controlar: <b>autocontrol</b>, nivell socioeconòmic, estructura familiar, amics delinqüents, edat i gènere. Comparar joves iguals en aquests factors.',
        cn:'Si es compleixen els 4 elements: la manca de supervisió <b>augmenta la probabilitat</b> de delinquir. Política: programes de parentalitat (i avaluar-los).'},
      por:{h:'Qui consumeix pornografia comet més delictes contra la llibertat sexual', src:'Examen 2024-25 · P2',
        vi:'<b>VI:</b> freqüència i tipus de consum de pornografia. <b>VD:</b> delictes contra la llibertat sexual (autoinforme anònim; com que la prevalença és baixa, cal una mostra molt gran o comparar persones condemnades amb un grup control).',
        rt:'<b>Aprenentatge social</b> (Sutherland, Akers): s\'aprenen models i definicions favorables a la violència sexual. També desensibilització.',
        co:'Comprovar que qui en consumeix més presenta més conductes delictives sexuals que qui en consumeix menys.',
        sq:'<b>Longitudinal:</b> el consum ha de ser anterior a l\'inici de la conducta. Inversa / selecció: qui ja té interessos sexuals agressius en busca més.',
        es:'Controlar: actituds masclistes prèvies, baix autocontrol, alcohol, victimització prèvia, grup d\'amics, edat.',
        cn:'Conclusió probabilística. Límit ètic: no es pot fer un experiment que exposi persones i mesuri delictes reals.'},
      alc:{h:'El consum abusiu d\'alcohol augmenta la conducta delictiva', src:'Examen 2025-26 · P2',
        vi:'<b>VI:</b> consum abusiu d\'alcohol (freqüència i quantitat, escales estandarditzades). <b>VD:</b> delictes (autoinforme), sobretot violents.',
        rt:'Desinhibició i pèrdua d\'autocontrol. Exposició a situacions de risc (oci nocturn, baralles). Necessitat de diners per consumir.',
        co:'Bevedors abusius vs no abusius: comprovar que els primers cometen més delictes.',
        sq:'Longitudinal (o registre d\'esdeveniments: l\'alcohol va abans del fet?). Inversa: un estil de vida delictiu porta a beure més.',
        es:'<b>Causa comuna:</b> baix autocontrol o poc control familiar poden explicar tant el consum com el delicte (exemple de Cid i Larrauri amb les drogues). Controlar també edat, gènere i amics.',
        cn:'Si la relació no és espúria, un programa de tractament de l\'alcohol hauria de reduir el delicte: <b>avaluar-lo</b> (Bernard).'},
      ami:{h:'Els joves amb més amics desviats cometen més delictes', src:'Examen 2022-23 · P3',
        vi:'<b>VI:</b> nombre o proporció d\'amics que fan conductes desviades. <b>VD:</b> delictes autoinformats a l\'escola.',
        rt:'<b>Associació diferencial</b> (Sutherland): s\'aprenen tècniques, motius i definicions favorables al delicte dins el grup íntim.',
        co:'Comprovar que a més amics desviats, més delictes (correlació positiva).',
        sq:'"Cadascú amb els seus": qui ja delinqueix pot <b>buscar</b> amics delinqüents (selecció). Cal un disseny longitudinal.',
        es:'Segons la <b>teoria del control</b>, un vincle familiar feble podria causar les dues coses. Disseny: comparar joves amb un <b>vincle familiar semblant</b> al llarg del temps (Cid i Larrauri, citant Bernard).',
        cn:'És el debat clàssic entre associació diferencial (causal) i control (espúria). La recerca decideix, i sempre en termes de probabilitat.'},
      can:{h:'El consum de cànnabis augmenta la delinqüència', src:'Examen 2021-22 · P3',
        vi:'<b>VI:</b> freqüència de consum de cànnabis. <b>VD:</b> delictes <b>diferents</b> dels de drogues (si no, la relació seria tautològica).',
        rt:'Necessitat econòmica per comprar, contacte amb mercats il·legals, efectes de la substància.',
        co:'Consumidors habituals vs no consumidors: més delictes?',
        sq:'Sovint la delinqüència <b>precedeix</b> el consum. Cal veure què comença primer (longitudinal).',
        es:'<b>Causa comuna:</b> autocontrol o control familiar (exemple literal de Cid i Larrauri). Controlar també amics, edat i nivell socioeconòmic.',
        cn:'Si fos espúria, prevenir el consum no reduiria el delicte: caldria actuar sobre el control familiar.'},
      ren:{h:'Tenir millor rendiment acadèmic comporta menys activitat delictiva', src:'Seminari Lectura 2',
        vi:'<b>VI:</b> rendiment acadèmic (notes, repeticions). <b>VD:</b> activitat delictiva autoinformada.',
        rt:'<b>Control</b> (compromís amb objectius convencionals: tens molt a perdre) o <b>anòmia</b> (més oportunitats legítimes).',
        co:'A millors notes, menys delictes (correlació negativa).',
        sq:'Inversa: delinquir, l\'absentisme i el consum poden fer <b>baixar</b> les notes.',
        es:'Controlar: capacitat cognitiva, autocontrol, suport familiar, nivell socioeconòmic.',
        cn:'Política possible: reforç escolar, i avaluar si redueix la delinqüència.'}
    };
    const btns = lab.querySelectorAll('.pick button');
    function setH(k){
      const d = H[k];
      btns.forEach(b=>b.classList.toggle('on', b.dataset.h===k));
      lab.querySelector('.hyp').innerHTML = '“'+d.h+'”<small>'+d.src+'</small>';
      ['vi','rt','co','sq','es','cn'].forEach(id=>{ lab.querySelector('[data-c="'+id+'"] .body').innerHTML = d[id]; });
    }
    btns.forEach(b=>b.addEventListener('click', ()=>setH(b.dataset.h)));
    setH('sup');
  }

  /* ---------- mode clar desat ---------- */
  try{ if(localStorage.getItem('repas-light')==='1') document.documentElement.classList.add('light'); }catch(_){}

  /* ---------- inici ---------- */
  const startId = location.hash ? location.hash.slice(1) : null;
  const startIdx = startId ? slides.findIndex(s=>s.id===startId) : 0;
  countEl.textContent='';
  setCur(startIdx>0?startIdx:0);
  if(startIdx>0) setTimeout(()=>go(startIdx, true), 30);
  setTimeout(()=>updRail(false), 60);
  window.addEventListener('hashchange', ()=>{
    const k = slides.findIndex(s=>s.id===location.hash.slice(1));
    if(k>=0 && k!==cur) go(k, true);
  });
})();
