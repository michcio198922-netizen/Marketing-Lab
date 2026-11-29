/* Marketing Lab desktop - renderer. All data remains on this device. */
(() => {
  'use strict';
  const M = window.ML;
  const desktop = window.desktop || {
    loadData: async () => JSON.parse(localStorage.getItem('marketingLab') || '{"version":1,"decoders":[],"scripts":[],"posts":[]}'),
    saveData: async data => { localStorage.setItem('marketingLab', JSON.stringify(data)); return true; },
    pickVideo: async () => { alert('Podgląd MP4 jest dostępny w aplikacji Windows.'); return null; },
    openLink: async url => { window.open(url, '_blank'); return true; },
    copyText: async text => navigator.clipboard.writeText(text),
    exportBackup: async () => { alert('Eksport działa w aplikacji Windows.'); return false; },
    importBackup: async () => { alert('Import działa w aplikacji Windows.'); return null; },
    exportCsv: async () => { alert('Eksport działa w aplikacji Windows.'); return false; }
  };
  const V = document.getElementById('view');
  let db = { version:1, decoders:[], scripts:[], posts:[] };
  const state = { view:'dashboard', decoderEdit:null, decoderVideo:null, hookEdit:null, hookDraft:null, hookResult:null, postEdit:null, platformFilter:'Wszystkie', compareA:null, compareB:null, libraryTab:'scripts', search:'' };
  let saveQueue = Promise.resolve(); let toastTimer;
  const $ = sel => document.querySelector(sel);
  const E = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const NL = s => E(s).replaceAll('\n','<br>');
  const uid = () => globalThis.crypto?.randomUUID?.() || `ml-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const today = () => new Date().toLocaleDateString('sv-SE');
  const date = value => { try { return value ? new Date(value+'T12:00:00').toLocaleDateString('pl-PL') : '—'; } catch { return '—'; } };
  const percent = n => n == null ? '—' : Number(n).toFixed(1).replace('.',',') + '%';
  const cap = (s,max=500) => String(s ?? '').trim().slice(0,max);
  const F = (form,k) => cap(form.elements.namedItem(k)?.value || '',2000);
  const opt = (arr,current) => arr.map(([value,label])=>`<option value="${E(value)}" ${String(current)===String(value)?'selected':''}>${E(label)}</option>`).join('');
  const badge = (text,color='grey') => `<span class="pill ${color}">${E(text)}</span>`;
  const pageHeader = (kicker,title,desc,action='') => `<div class="page-header"><div><div class="kicker">${E(kicker)}</div><h1 class="page-title">${E(title)}</h1><p class="page-desc">${desc}</p></div><div class="header-actions">${action}</div></div>`;
  const empty = (icon,title,desc,button='') => `<div class="empty"><div class="empty-symbol">${icon}</div><strong>${E(title)}</strong><p>${desc}</p>${button}</div>`;
  const button = (text,action,style='small',extra='') => `<button class="btn ${style}" data-action="${E(action)}" ${extra}>${E(text)}</button>`;
  const field = (label,name,placeholder='',val='',attrs='') => `<div class="field"><label for="${name}">${E(label)}</label><input id="${name}" name="${name}" placeholder="${E(placeholder)}" value="${E(val)}" ${attrs}></div>`;
  const textarea = (label,name,placeholder='',val='',helper='') => `<div class="field full"><label for="${name}">${E(label)}</label><textarea id="${name}" name="${name}" placeholder="${E(placeholder)}">${E(val)}</textarea>${helper?`<small>${E(helper)}</small>`:''}</div>`;
  const select = (label,name,values,val) => `<div class="field"><label for="${name}">${E(label)}</label><select id="${name}" name="${name}">${opt(values,val)}</select></div>`;
  const platforms = [['TikTok','TikTok'],['Instagram','Instagram']];
  const hookTypes = Object.entries(M.hookNames);
  const retentionTypes = [['','Wybierz'],['quick','Szybkie zmiany kadru'],['question','Pytanie bez odpowiedzi'],['reveal','Oczekiwanie na pokazanie wyniku'],['story','Mini-historia'],['visual','Mocny obraz lub detal']];
  const goalTypes = [['attention','Zatrzymanie uwagi'],['engagement','Komentarze, zapisy, udostępnienia'],['interest','Zainteresowanie produktem']];
  const ctas = Object.entries(M.ctaNames);
  const hookStatus = [['Pomysł','Pomysł'],['W produkcji','W produkcji'],['Opublikowany','Opublikowany']];
  const names = {dashboard:'PULPIT',decoder:'VIRAL DECODER',hooks:'HOOK MASTER',analyzer:'CONTENT ANALYZER',library:'BIBLIOTEKA'};
  const find = (type,id) => db[type].find(x=>x.id===id);
  async function save() {
    const snapshot = JSON.parse(JSON.stringify(db));
    const stat = $('#save-status'); if(stat) stat.textContent='Zapisywanie…';
    saveQueue = saveQueue.catch(()=>{}).then(()=>desktop.saveData(snapshot));
    try { await saveQueue; if($('#save-status')) $('#save-status').textContent='Zapisano lokalnie'; }
    catch(e){ if($('#save-status')) $('#save-status').textContent='BŁĄD ZAPISU'; toast('Nie udało się zapisać. Zrób eksport kopii: '+e.message,true); }
  }
  function toast(msg,bad=false) {
    const el=$('#toast'); el.textContent=msg;el.classList.toggle('bad',bad);el.classList.add('visible');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3600);
  }
  function setView(view) {
    if (!(view in names)) return;
    state.view=view;
    document.querySelectorAll('[data-nav]').forEach(x=>x.classList.toggle('active',x.dataset.nav===view));
    $('#crumb').textContent=names[view];render();
  }
  function render(){
    const content = ({dashboard:renderDashboard,decoder:renderDecoder,hooks:renderHooks,analyzer:renderAnalyzer,library:renderLibrary})[state.view]();
    V.innerHTML = content;
  }
  function renderDashboard(){
    const posts=db.posts, scripts=db.scripts, decoders=db.decoders;
    const comps=posts.map(M.postMetrics).filter(x=>x.completion!=null);
    const avg=comps.length ? comps.reduce((a,b)=>a+b.completion,0)/comps.length : null;
    const latest=[...posts].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,4);
    return `<section>
      ${pageHeader('TWÓJ MARKETING · POD KONTROLĄ','Buduj lepszy content','Jedno miejsce na pomysły, analizę popularnych filmów i wyciąganie wniosków z własnych wyników.')}
      <div class="hero"><div class="kicker">OD POMYSŁU DO DANYCH</div><h2>Nie zgaduj, co działa.<br/>Testuj, analizuj, poprawiaj.</h2><p>Rozłóż popularny film na części, zbuduj własny scenariusz i porównaj wyniki TikToka oraz Instagrama.</p><button class="btn primary" data-nav="decoder">◎ &nbsp; Zacznij od analizy filmu</button><div class="spark">✦</div></div>
      <div class="grid-4 mb-20"><div class="stat"><div class="stat-label">Przeanalizowane filmy</div><div class="stat-number">${decoders.length}</div><div class="stat-foot">Viral Decoder</div></div><div class="stat"><div class="stat-label">Scenariusze</div><div class="stat-number">${scripts.length}</div><div class="stat-foot">Hook Master</div></div><div class="stat"><div class="stat-label">Filmy z wynikami</div><div class="stat-number">${posts.length}</div><div class="stat-foot">TikTok + Instagram</div></div><div class="stat"><div class="stat-label">Śr. ukończenie</div><div class="stat-number">${percent(avg)}</div><div class="stat-foot">${comps.length?`Na podstawie ${comps.length} filmów`:'Brak uzupełnionych danych'}</div></div></div>
      <div class="grid-3 mb-20">
        <div class="card hoverable" data-nav="decoder"><div class="flex between mb-10">${badge('KROK 01','blue')}<span class="accent">↗</span></div><div class="card-title">◎ Viral Decoder</div><div class="card-desc">Zobacz, jak działa hook, rytm i struktura popularnej rolki. Zapisz własne wnioski.</div></div>
        <div class="card hoverable" data-nav="hooks"><div class="flex between mb-10">${badge('KROK 02','blue')}<span class="accent">↗</span></div><div class="card-title">✦ Hook Master</div><div class="card-desc">Odpowiedz na kilka pytań i otrzymaj trzy propozycje hooków oraz szkielet filmu.</div></div>
        <div class="card hoverable" data-nav="analyzer"><div class="flex between mb-10">${badge('KROK 03','blue')}<span class="accent">↗</span></div><div class="card-title">▥ Content Analyzer</div><div class="card-desc">Zapisuj statystyki. Sprawdzaj retencję, zaangażowanie i porównuj wyniki.</div></div>
      </div>
      <div class="grid-2"><div class="panel"><div class="panel-header"><h2 class="panel-title">Ostatnio dodane filmy</h2>${button('Zobacz wszystkie','go-analyzer','ghost small')}</div>${latest.length ? latest.map(p=>`<div class="list-row"><div><div class="row-title">${E(p.name)}</div><div class="row-sub">${E(p.platform)} · ${date(p.date)} · ${M.fmt(M.safeNum(p.views))} wyśw.</div></div>${badge(percent(M.postMetrics(p).completion),'blue')}</div>`).join('') : empty('▥','Jeszcze nie ma statystyk','Dodaj pierwszy film w Content Analyzer.')}</div><div class="panel"><h2 class="panel-title mb-20">Twój prosty proces</h2><div class="stack"><div class="helper"><strong>01 — Ucz się na popularnych filmach</strong><br/>W Viral Decoder zaznacz mechanizmy, które zauważasz.</div><div class="helper"><strong>02 — Zrób własną wersję</strong><br/>Hook Master buduje scenariusz z Twoich odpowiedzi.</div><div class="helper"><strong>03 — Sprawdź skuteczność</strong><br/>Zapisz wyniki i wprowadź jedną zmianę w następnym filmie.</div></div></div></div>
    </section>`;
  }
  function renderDecoder(){
    const d = state.decoderEdit ? find('decoders',state.decoderEdit) : null;
    const video = state.decoderVideo || (d?.videoUrl ? {url:d.videoUrl,filename:d.videoName} : null);
    const takeaway = d?.takeaway || '';
    const right = `<div class="panel"><div class="panel-header"><h2 class="panel-title">Podgląd i metoda</h2>${badge('RĘCZNA ANALIZA','grey')}</div>
      <div id="video-preview" class="videobox">${video?.url ? `<video controls preload="metadata" src="${E(video.url)}"></video><div class="tiny mt-12">${E(video.filename||'Wybrany film')}</div>` : `<div class="play">▷</div><strong>Film do analizy</strong><p class="text-sm muted">Wybierz MP4 z dysku albo otwórz link w przeglądarce.</p>`}</div>
      <div class="toolbar mt-12"><button class="btn small" data-action="pick-video">⊕ Wybierz MP4</button><button class="btn small ghost" data-action="open-decoder-link">↗ Otwórz link</button></div>
      <div class="section-divider"></div><h3 class="panel-title mb-10">Jak oceniać viral?</h3><div class="stack gap-sm"><div class="helper"><strong>HOOK</strong><br/>Dlaczego nie przewijasz w pierwszej sekundzie?</div><div class="helper"><strong>RETENCJA</strong><br/>Co daje powód, by obejrzeć do końca?</div><div class="helper"><strong>CTA</strong><br/>Co widz ma zrobić po obejrzeniu?</div></div><p class="note mt-12">Aplikacja nie pobiera ani nie rozpoznaje treści filmów po linku. Wnioski wynikają z Twoich wyborów.</p></div>`;
    return `${pageHeader('ROZKŁADAJ VIRAL NA CZĘŚCI','Viral Decoder','Obejrzyj film konkurencji, odpowiedz na krótkie pytania i zapisz mechanizmy warte przetestowania.',button('Moje analizy →','go-library-decoders','small'))}
      <div class="cols-main"><div class="panel"><div class="panel-header"><h2 class="panel-title">${d?'Edytuj analizę':'Nowa analiza filmu'}</h2>${badge('5 PYTAŃ','blue')}</div>
      <form id="decoder-form" class="stack"><div class="form-grid">
       ${field('Nazwa analizy','d-name','Np. szybki hook o telefonie',d?.name||'','required maxlength="120"')}
       ${select('Platforma','d-platform',platforms,d?.platform||'TikTok')}
       ${field('Link do filmu (opcjonalnie)','d-link','https://www.tiktok.com/...',d?.link||'','type="url"')}
       ${select('1. Jak zaczyna się film?','d-hook',hookTypes,d?.hook||'problem')}
       ${select('2. Co zatrzymuje widza?','d-retention',retentionTypes,d?.retention||'')}
       ${select('3. Jak wygląda film?','d-format',[['face','Osoba przed kamerą'],['faceless','Faceless / bez twarzy'],['product','Produkt na pierwszym planie'],['animation','Animacja / napisy'],['other','Inny']],d?.format||'faceless')}
       ${select('4. Co jest pokazane na końcu?','d-cta',[['profile','Zachęta do profilu'],['comment','Zachęta do komentarza'],['purchase','Produkt / oferta'],['none','Bez CTA'],['other','Inne']],d?.cta||'none')}
       ${select('5. Co najmocniej przyciąga uwagę?','d-attraction',[['visual','Obraz i ruch'],['words','Tekst / słowa'],['emotion','Emocja'],['offer','Korzyść z produktu'],['sound','Dźwięk'],['other','Inne']],d?.attraction||'visual')}
       ${textarea('Mój najważniejszy wniosek','d-takeaway','Co konkretnie chciałbyś wykorzystać w swoim filmie?',takeaway)}
       ${textarea('Dodatkowe obserwacje (opcjonalnie)','d-notes','Np. co działało w montażu, tempo, ujęcia...',d?.notes||'')}
      </div><div class="flex between"><button class="btn ghost" type="button" data-action="reset-decoder">Wyczyść formularz</button><button type="submit" class="btn primary">${d?'Zapisz zmiany':'Zapisz analizę'} &nbsp; →</button></div></form></div>${right}</div>
      ${d ? renderDecoderInsights(d) : `<div class="panel mt-20"><div class="flex between"><div><h3 class="panel-title">Twoje wnioski pojawią się tutaj</h3><p class="panel-sub">Po zapisaniu analizy zobaczysz podsumowanie i przycisk „Wykorzystaj w Hook Masterze”.</p></div><span class="accent">✦</span></div></div>`}`;
  }
  function renderDecoderInsights(d){return `<div class="panel mt-20"><div class="panel-header"><h2 class="panel-title">Wnioski z analizy: ${E(d.name)}</h2>${button('Użyj w Hook Masterze →','decoder-to-hook','secondary small',`data-id="${E(d.id)}"`)}</div><div class="grid-2">${M.decoderTakeaways(d).map((text,i)=>`<div class="insight ${i===0?'tip':''}"><h4>${i+1}. Wniosek</h4><p>${E(text)}</p></div>`).join('')}</div></div>`;}
  function renderHooks(){
    const editing=state.hookEdit ? find('scripts',state.hookEdit):null;
    const d=state.hookDraft || editing || {};
    const inspiration=d.sourceDecoder?find('decoders',d.sourceDecoder):null;
    const sourceOptions=[['','Bez inspiracji z analizy'],...db.decoders.map(x=>[x.id,x.name])];
    return `${pageHeader('OD POMYSŁU DO FILMU','Hook Master','Nie wymyśla treści magicznie. Zadaje Ci konkretne pytania i tworzy edytowalny scenariusz na podstawie Twoich odpowiedzi.',button('Moje scenariusze →','go-library-scripts','small'))}
      <div class="cols-main"><div class="panel"><div class="panel-header"><h2 class="panel-title">${editing?'Edytuj scenariusz':'Zbuduj własny film'}</h2>${badge('KREATOR','blue')}</div>
      <form id="hook-form" class="stack"><div class="form-grid">
       ${field('Co promujesz?','h-product','Np. e-book o ograniczaniu telefonu',d.product||'','required maxlength="120"')}
       ${field('Dla kogo?','h-audience','Np. osoby, które za dużo scrollują',d.audience||'','required maxlength="140"')}
       ${textarea('Jaki problem ma odbiorca?','h-problem','Np. sięga po telefon nawet podczas nauki',d.problem||'')}
       ${textarea('Co realnie daje Twój produkt?','h-benefit','Np. plan stopniowego ograniczenia social mediów',d.benefit||'')}
       ${select('Platforma','h-platform',platforms,d.platform||'TikTok')}
       ${select('Długość filmu','h-duration',[[5,'5 sekund'],[10,'10 sekund'],[15,'15 sekund']],d.duration||10)}
       ${select('Cel filmu','h-goal',goalTypes,d.goal||'attention')}
       ${select('Rodzaj hooka','h-kind',hookTypes,d.kind||inspiration?.hook||'problem')}
       ${select('Zakończenie / CTA','h-cta',ctas,d.cta||'profile')}
       ${select('Inspiracja z Viral Decoder (opcjonalna)','h-source',sourceOptions,d.sourceDecoder||'')}
       ${textarea('Dodatkowa wskazówka do własnego filmu','h-extra','Np. styl stickman, zero lektora, ciemne tło...',d.extra||'')}
      </div><div class="flex between"><button type="button" class="btn ghost" data-action="reset-hook">Nowy pomysł</button><button type="submit" class="btn primary">✦ &nbsp; ${state.hookResult?'Odśwież propozycję':'Utwórz propozycje hooków'}</button></div></form></div>
      <div class="panel"><div class="panel-header"><h2 class="panel-title">Twój rezultat</h2>${badge('BEZ AI','green')}</div>${state.hookResult ? renderHookResult() : `<div class="videobox"><div class="play">✦</div><strong>Odpowiedz na pytania</strong><p class="text-sm muted">Po prawej pojawią się 3 pomysły na hook, harmonogram sekundowy i edytowalne napisy.</p></div><div class="helper mt-20">Nie tworzymy losowych, nieudokumentowanych obietnic. Propozycje wynikają z problemu i korzyści wpisanych przez Ciebie.</div>`}</div></div>`;
  }
  function renderHookResult(){
    const s=state.hookResult;const chosen=s.chosenHook||s.hook;
    const origin=s.sourceDecoder?find('decoders',s.sourceDecoder):null;
    return `<div class="kicker mb-10">PROPOZYCJE PIERWSZYCH 2 SEKUND</div><div class="hook-options mb-20">${s.options.map((x,i)=>`<button class="hook-choice ${x===chosen?'active':''}" data-action="choose-hook" data-index="${i}"><b class="accent">0${i+1}</b><span>${E(x)}</span></button>`).join('')}</div>
      <div class="field mb-20"><label>Twój hook — możesz go dowolnie poprawić</label><textarea id="custom-hook">${E(chosen)}</textarea></div>
      <div class="kicker mb-10">PLAN FILMU · ${s.duration} SEKUND</div><div class="stack gap-sm mb-20">${s.scenes.map((x,i)=>`<div class="timeline-item"><div class="timechip">${x.from}–${x.to} s</div><div class="timeline-content"><strong>${E(x.title)}</strong><textarea id="scene-${i}" rows="3">${E(x.text)}</textarea></div></div>`).join('')}</div>
      ${origin?`<div class="helper mb-20"><strong>Inspiracja:</strong> ${E(origin.name)}<br/>${E(M.decoderTakeaways(origin)[0])}</div>`:''}
      <div class="field mb-20"><label>Nazwa projektu</label><input id="script-title" maxlength="120" value="${E(s.name||s.product+' — '+M.hookNames[s.kind])}"></div>
      <div class="field mb-20"><label>Status</label><select id="script-status">${opt(hookStatus,s.status||'Pomysł')}</select></div>
      <div class="toolbar"><button class="btn primary" data-action="save-script">Zapisz scenariusz</button><button class="btn" data-action="copy-script">Kopiuj tekst filmu</button></div>`;
  }
  function stat(n,title,foot=''){return `<div class="stat"><div class="stat-label">${E(title)}</div><div class="stat-number">${n}</div><div class="stat-foot">${foot}</div></div>`;}
  function renderAnalyzer(){
    const filtered=db.posts.filter(p=>state.platformFilter==='Wszystkie'||p.platform===state.platformFilter).sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
    const p=state.postEdit ? find('posts',state.postEdit) : null;
    const completed=filtered.filter(x=>M.postMetrics(x).completion!=null);
    const average = completed.length ? completed.reduce((a,b)=>a+M.postMetrics(b).completion,0)/completed.length : null;
    const views=filtered.reduce((a,p)=>a+(M.safeNum(p.views)||0),0);
    const compared=state.compareA && state.compareB ? compareRender() : '';
    return `${pageHeader('TIKTOK + INSTAGRAM','Content Analyzer','Wpisuj statystyki własnych filmów, porównuj wyniki i wybieraj jedną rzecz do sprawdzenia w kolejnym teście.',button('Eksport CSV','export-csv','small'))}
      <div class="grid-4 mb-20">${stat(filtered.length,'Filmów w zestawieniu','TikTok + Instagram')}${stat(M.fmt(views),'Łącznie wyświetleń','Dane wpisane ręcznie')}${stat(percent(average),'Średnie ukończenie',`${completed.length} filmów z danymi`)}${stat(db.posts.filter(x=>x.platform==='TikTok').length+' / '+db.posts.filter(x=>x.platform==='Instagram').length,'TikTok / Instagram','Dodane filmy')}</div>
      <div class="cols-main"><div class="panel"><div class="panel-header"><h2 class="panel-title">${p?'Edytuj wyniki filmu':'Dodaj wyniki filmu'}</h2>${badge('RĘCZNE DANE','grey')}</div>
      <form id="post-form" class="stack"><div class="form-grid">
        ${field('Nazwa filmu','p-name','Np. Problem → Rozwiązanie #3',p?.name||'','required maxlength="130"')}
        ${select('Platforma','p-platform',platforms,p?.platform||'TikTok')}
        ${field('Data publikacji','p-date','',p?.date||today(),'type="date" required')}
        ${select('Długość','p-duration',[[5,'5 s'],[10,'10 s'],[15,'15 s'],[20,'20 s'],[30,'30 s'],[60,'60 s']],p?.duration||10)}
        ${field('Wyświetlenia','p-views','Np. 1500',p?.views??'','type="number" min="0" step="1" required')}
        ${field('Polubienia','p-likes','Np. 20',p?.likes??'','type="number" min="0" step="1"')}
        ${field('Komentarze','p-comments','Np. 2',p?.comments??'','type="number" min="0" step="1"')}
        ${field('Udostępnienia','p-shares','Np. 4',p?.shares??'','type="number" min="0" step="1"')}
        ${field('Zapisania','p-saves','Np. 1',p?.saves??'','type="number" min="0" step="1"')}
        ${field('Średni czas oglądania (s)','p-watch','Np. 6.4',p?.avgWatch??'','type="number" min="0" step="0.1"')}
        ${field('Obejrzano do końca (%)','p-completion','Np. 22',p?.completion??'','type="number" min="0" max="100" step="0.1"')}
        ${field('Wejścia na profil (opcjonalne)','p-profile','Np. 8',p?.profileVisits??'','type="number" min="0" step="1"')}
        ${select('Mechanizm hooka','p-hook',hookTypes,p?.hook||'problem')}
        ${select('Powiązany scenariusz','p-script',[['','Brak'],...db.scripts.map(x=>[x.id,x.name||x.product])],p?.scriptId||'')}
        ${textarea('Co przetestowałem / co zmienię następnym razem?','p-notes','Np. krótszy początek, inne ujęcie, CTA...',p?.notes||'')}
      </div><div class="flex between"><button class="btn ghost" type="button" data-action="reset-post">Wyczyść</button><button type="submit" class="btn primary">${p?'Zapisz zmiany':'Dodaj wyniki'} →</button></div></form></div>
      <div class="panel"><div class="panel-header"><h2 class="panel-title">Analiza ostatniego filmu</h2>${badge('HIPOTEZY','amber')}</div>${filtered.length ? renderPostDetail(filtered[0]) : `<div class="videobox"><div class="play">▥</div><strong>Tutaj pojawią się wnioski</strong><p class="text-sm muted">Po wpisaniu wyników aplikacja przeliczy wskaźniki i zasugeruje, co warto przetestować.</p></div>`}</div></div>
      <div class="panel mt-20"><div class="panel-header"><h2 class="panel-title">Moje filmy</h2><div class="toolbar"><select id="platform-filter" aria-label="Filtr platformy" class="filter-select">${opt([['Wszystkie','Wszystkie platformy'],...platforms],state.platformFilter)}</select></div></div>${filtered.length?`<div class="tablewrap"><table class="data-table"><thead><tr><th>FILM</th><th>PLATFORMA</th><th>WYŚW.</th><th>UKOŃCZENIE</th><th>ZAANGAŻ.</th><th>DATA</th><th>AKCJE</th></tr></thead><tbody>${filtered.map(p=>{const m=M.postMetrics(p);return `<tr><td class="name-cell" title="${E(p.name)}">${E(p.name)}</td><td>${badge(p.platform,p.platform==='TikTok'?'blue':'amber')}</td><td>${M.fmt(m.views)}</td><td>${percent(m.completion)}</td><td>${percent(m.engagementRate)}</td><td>${date(p.date)}</td><td><div class="row-actions"><button data-action="inspect-post" data-id="${E(p.id)}">Analiza</button><button data-action="edit-post" data-id="${E(p.id)}">Edytuj</button><button data-action="delete-post" data-id="${E(p.id)}">Usuń</button></div></td></tr>`}).join('')}</tbody></table></div>`:empty('▥','Brak filmów','Dodaj pierwszy wpis po publikacji.')}
      <p class="note mt-12">Zaangażowanie = (lajki + komentarze + udostępnienia + zapisania) / wyświetlenia. Pola bez danych nie są traktowane jako zero w średnich. Różne platformy mogą liczyć metryki inaczej.</p></div>
      <div class="panel mt-20"><div class="panel-header"><h2 class="panel-title">Porównaj dwa filmy</h2>${badge('TEN SAM FORMAT = LEPSZE PORÓWNANIE','blue')}</div>
      <div class="grid-2"><div class="field"><label>Film A</label><select id="compare-a"><option value="">Wybierz film</option>${opt(db.posts.map(x=>[x.id,`${x.platform} · ${x.name}`]),state.compareA||'')}</select></div><div class="field"><label>Film B</label><select id="compare-b"><option value="">Wybierz film</option>${opt(db.posts.map(x=>[x.id,`${x.platform} · ${x.name}`]),state.compareB||'')}</select></div></div><div class="toolbar mt-12"><button class="btn secondary small" data-action="compare-posts">Porównaj</button></div>${compared}
      </div>`;
  }
  function renderPostDetail(p){
    const m=M.postMetrics(p);
    return `<div class="flex between mb-20"><div><div class="strong">${E(p.name)}</div><div class="tiny mt-12">${E(p.platform)} · ${date(p.date)} · ${M.fmt(m.views)} wyśw.</div></div>${badge(`${p.duration} s`,'blue')}</div>
     <div class="metric-row"><span>Ukończenie filmu</span><b>${percent(m.completion)}</b></div>${m.completion!==null?`<progress class="prog-native mb-10" value="${Math.min(100,m.completion)}" max="100"></progress>`:''}
     <div class="metric-row"><span>Średni czas oglądania</span><b>${m.avgWatch == null?'—':M.fmt(m.avgWatch)+' s'}</b></div><div class="metric-row"><span>Zaangażowanie</span><b>${percent(m.engagementRate)}</b></div><div class="metric-row"><span>Zapisania / wyświetlenia</span><b>${percent(m.saveRate)}</b></div><div class="metric-row"><span>Wejścia na profil / wyświetlenia</span><b>${percent(m.profileRate)}</b></div>
     <div class="section-divider"></div><div class="stack gap-sm">${M.analyzePost(p,db.posts).map(i=>`<div class="insight ${i.level}"><h4>${E(i.title)}</h4><p>${E(i.desc)}</p></div>`).join('')}</div><p class="note mt-12">To wskazówki do testów, nie pewne diagnozy algorytmu TikToka lub Instagrama.</p>`;
  }
  function compareRender(){
    const a=find('posts',state.compareA),b=find('posts',state.compareB);
    if(!a||!b||a.id===b.id)return `<div class="helper mt-20">Wybierz dwa różne filmy.</div>`;
    const ma=M.postMetrics(a),mb=M.postMetrics(b);
    const key=x=>x==null?'—':percent(x);
    const pair=(label,x,y)=>`<div class="metric-row"><span>${E(label)}</span><b>${key(x)} &nbsp; / &nbsp; ${key(y)}</b></div>`;
    return `<div class="section-divider"></div><div class="grid-2 mb-10"><div class="helper"><strong>A: ${E(a.name)}</strong><br/>${E(a.platform)} · ${a.duration} s · ${M.fmt(ma.views)} wyśw.</div><div class="helper"><strong>B: ${E(b.name)}</strong><br/>${E(b.platform)} · ${b.duration} s · ${M.fmt(mb.views)} wyśw.</div></div>
    ${pair('Ukończenie A / B',ma.completion,mb.completion)}${pair('Zaangażowanie A / B',ma.engagementRate,mb.engagementRate)}${pair('Zapisania / wyśw. A / B',ma.saveRate,mb.saveRate)}
    <div class="insight ${a.platform===b.platform&&a.duration===b.duration?'tip':'warn'} mt-12"><h4>Jak czytać porównanie?</h4><p>${a.platform===b.platform&&a.duration===b.duration?'Filmy są z tej samej platformy i tej samej długości — to sensowniejsze porównanie. Nadal zwróć uwagę na temat, datę i wielkość próby.':'Filmy różnią się platformą lub długością. Porównanie może być mylące; najlepiej testować podobne filmy w podobnych warunkach.'} Zmieniaj jedną rzecz na raz.</p></div>`;
  }
  function renderLibrary(){
    const isScripts=state.libraryTab==='scripts';
    const items=[...db[isScripts?'scripts':'decoders']].sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt)));
    return `${pageHeader('WSZYSTKO W JEDNYM MIEJSCU','Biblioteka','Twoje scenariusze i zapisane analizy. Dane są przechowywane lokalnie na tym komputerze.')}
    <div class="panel"><div class="panel-header"><h2 class="panel-title">Zapisane projekty</h2><div class="seg-tabs"><button data-action="library-scripts" class="${isScripts?'active':''}">Scenariusze (${db.scripts.length})</button><button data-action="library-decoders" class="${!isScripts?'active':''}">Analizy (${db.decoders.length})</button></div></div>
    ${items.length ? items.map(x=>`<div class="list-row"><div><div class="row-title">${E(x.name||x.product||'Bez nazwy')}</div><div class="row-sub">${isScripts?`${E(x.platform||'TikTok')} · ${x.duration||10} s · ${E(x.hook||'')}`:`${E(x.platform||'TikTok')} · ${E(M.hookNames[x.hook]||'')}`} · ${date((x.updatedAt||x.createdAt||'').slice(0,10))}</div></div><div class="row-right">${isScripts?badge(x.status||'Pomysł',x.status==='Opublikowany'?'green':'blue'):badge('ANALIZA','blue')}${button('Otwórz',isScripts?'edit-script':'edit-decoder','small',`data-id="${E(x.id)}"`)}${button('Usuń',isScripts?'delete-script':'delete-decoder','ghost small',`data-id="${E(x.id)}"`)}</div></div>`).join('') : empty('▤',`Brak ${isScripts?'scenariuszy':'analiz'}`,`Pierwszy projekt utworzysz w ${isScripts?'Hook Master':'Viral Decoder'}.`,button(isScripts?'Do Hook Master':'Do Viral Decoder',isScripts?'go-hooks':'go-decoder','primary small'))}
    </div>`;
  }
  async function onSubmit(e){
    const form=e.target;if(!form?.id) return;e.preventDefault();
    if(form.id==='decoder-form'){
      const existing=state.decoderEdit?find('decoders',state.decoderEdit):null;
      const link=F(form,'d-link');
      if(link){try{const u=new URL(link);if(u.protocol!=='https:'||!/(^|\.)tiktok\.com$|(^|\.)instagram\.com$/i.test(u.hostname))throw Error();}catch {toast('Wklej poprawny link HTTPS do TikToka lub Instagrama, albo zostaw pole puste.',true);return;}}
      const now=new Date().toISOString();
      const item={id:existing?.id||uid(),createdAt:existing?.createdAt||now,updatedAt:now,name:F(form,'d-name'),platform:F(form,'d-platform'),link,hook:F(form,'d-hook'),retention:F(form,'d-retention'),format:F(form,'d-format'),cta:F(form,'d-cta'),attraction:F(form,'d-attraction'),takeaway:F(form,'d-takeaway'),notes:F(form,'d-notes'),videoUrl:state.decoderVideo?.url||existing?.videoUrl||'',videoName:state.decoderVideo?.filename||existing?.videoName||''};
      if(!item.name){toast('Podaj nazwę analizy.',true);return;}
      db.decoders=existing?db.decoders.map(x=>x.id===item.id?item:x):[item,...db.decoders];
      state.decoderEdit=item.id;state.decoderVideo=null;await save();render();toast('Analiza zapisana. Wnioski pojawiły się pod formularzem.');
    }
    if(form.id==='hook-form'){
      const vals={product:F(form,'h-product'),audience:F(form,'h-audience'),problem:F(form,'h-problem'),benefit:F(form,'h-benefit'),platform:F(form,'h-platform'),duration:Number(F(form,'h-duration')),goal:F(form,'h-goal'),kind:F(form,'h-kind'),cta:F(form,'h-cta'),sourceDecoder:F(form,'h-source'),extra:F(form,'h-extra')};
      if(!vals.product||!vals.audience){toast('Uzupełnij produkt i grupę odbiorców.',true);return;}
      const res=M.generateScript(vals);
      state.hookDraft=vals;
      state.hookResult={...res,...vals,name:state.hookResult?.name||'',status:state.hookResult?.status||'Pomysł'};
      render();toast('Gotowe: 3 hooki i scenariusz do edycji.');
    }
    if(form.id==='post-form'){
      const existing=state.postEdit?find('posts',state.postEdit):null;
      const numeric={views:'p-views',likes:'p-likes',comments:'p-comments',shares:'p-shares',saves:'p-saves',avgWatch:'p-watch',completion:'p-completion',profileVisits:'p-profile'};
      const nums={};for(const [k,v] of Object.entries(numeric)){const val=F(form,v);if(val!==''&&M.safeNum(val)==null){toast('Wszystkie statystyki muszą być liczbami nieujemnymi.',true);return;} nums[k]=val;}
      if(M.safeNum(nums.completion)>100){toast('Ukończenie filmu nie może przekraczać 100%.',true);return;}
      const now=new Date().toISOString();const item={id:existing?.id||uid(),createdAt:existing?.createdAt||now,updatedAt:now,name:F(form,'p-name'),date:F(form,'p-date'),platform:F(form,'p-platform'),duration:Number(F(form,'p-duration')),hook:F(form,'p-hook'),scriptId:F(form,'p-script'),notes:F(form,'p-notes'),...nums};
      if(!item.name||!item.date||nums.views===''){toast('Nazwa, data i liczba wyświetleń są obowiązkowe.',true);return;}
      db.posts=existing?db.posts.map(x=>x.id===item.id?item:x):[item,...db.posts];state.postEdit=null;
      await save();render();toast('Wyniki zapisane lokalnie.');
    }
  }
  async function onClick(e){
    const nav=e.target.closest('[data-nav]');if(nav){setView(nav.dataset.nav);return;}
    const el=e.target.closest('[data-action]');if(!el)return;
    const action=el.dataset.action,id=el.dataset.id;
    try{
      if(action==='help'){modalHelp();return;}
      if(action==='close-modal'){closeModal();return;}
      if(action==='export-backup'){const ok=await desktop.exportBackup(db);if(ok)toast('Kopia zapasowa została zapisana.');return;}
      if(action==='import-backup'){
        const imported=await desktop.importBackup();if(!imported)return;
        if(!confirm(`Import zastąpi obecne dane!\nNowa kopia: ${imported.decoders.length} analiz, ${imported.scripts.length} scenariuszy, ${imported.posts.length} filmów.\n\nKontynuować?`))return;
        db=imported;state.decoderEdit=null;state.hookEdit=null;state.hookDraft=null;state.hookResult=null;state.postEdit=null;await save();render();toast('Wczytano kopię zapasową.');return;
      }
      if(action==='export-csv'){if(!db.posts.length){toast('Brak filmów do eksportu.',true);return;}const ok=await desktop.exportCsv(M.toCsv(db.posts));if(ok)toast('Zapisano plik CSV.');return;}
      if(action==='go-library-decoders'){state.libraryTab='decoders';setView('library');return;}
      if(action==='go-library-scripts'){state.libraryTab='scripts';setView('library');return;}
      if(action==='go-analyzer'){setView('analyzer');return;}
      if(action==='go-hooks'){setView('hooks');return;}
      if(action==='go-decoder'){setView('decoder');return;}
      if(action==='library-scripts'){state.libraryTab='scripts';render();return;}
      if(action==='library-decoders'){state.libraryTab='decoders';render();return;}
      if(action==='reset-decoder'){state.decoderEdit=null;state.decoderVideo=null;render();return;}
      if(action==='reset-hook'){state.hookEdit=null;state.hookDraft=null;state.hookResult=null;render();return;}
      if(action==='reset-post'){state.postEdit=null;render();return;}
      if(action==='pick-video'){
        const selected=await desktop.pickVideo();if(!selected)return;
        state.decoderVideo=selected;
        $('#video-preview').innerHTML=`<video controls preload="metadata" src="${E(selected.url)}"></video><div class="tiny mt-12">${E(selected.filename)}</div>`;
        toast('Podgląd załadowany. Plik MP4 pozostaje na Twoim dysku.');return;
      }
      if(action==='open-decoder-link'){
        const link=$('#d-link')?.value?.trim();if(!link){toast('Najpierw wklej link.',true);return;}await desktop.openLink(link);return;
      }
      if(action==='edit-decoder'){
        state.decoderEdit=id;state.decoderVideo=null;setView('decoder');V.scrollTop=0;return;
      }
      if(action==='delete-decoder'){
        if(!confirm('Usunąć analizę? Scenariusze utworzone na jej podstawie zostaną, ale stracą odniesienie do źródła.'))return;
        db.decoders=db.decoders.filter(x=>x.id!==id);if(state.decoderEdit===id)state.decoderEdit=null;await save();render();toast('Usunięto analizę.');return;
      }
      if(action==='decoder-to-hook'){
        const d=find('decoders',id);if(!d)return;
        state.hookEdit=null;state.hookResult=null;
        state.hookDraft={sourceDecoder:d.id,kind:d.hook||'problem',duration:10,platform:d.platform||'TikTok',extra:d.takeaway||''};setView('hooks');return;
      }
      if(action==='choose-hook'){
        if(!state.hookResult)return;
        const i=Number(el.dataset.index);const s=state.hookResult;
        const newHook=s.options[i];if(!newHook)return;
        s.chosenHook=newHook;
        const inp=$('#custom-hook');if(inp)inp.value=newHook;
        const scene=$('#scene-0');if(scene){const old=scene.value;scene.value=old.replace(s.hook,newHook);}
        s.hook=newHook;
        document.querySelectorAll('.hook-choice').forEach(x=>x.classList.toggle('active',Number(x.dataset.index)===i));return;
      }
      if(action==='save-script'){
        const s=state.hookResult;if(!s)return;
        const title=cap($('#script-title')?.value||'',120);if(!title){toast('Podaj nazwę scenariusza.',true);return;}
        const existing=state.hookEdit?find('scripts',state.hookEdit):null;
        const now=new Date().toISOString();
        const scenes=s.scenes.map((v,i)=>({...v,text:cap($(`#scene-${i}`)?.value||'',1000)}));
        const item={...s,id:existing?.id||uid(),name:title,status:$('#script-status')?.value||'Pomysł',chosenHook:cap($('#custom-hook')?.value,500),scenes,createdAt:existing?.createdAt||now,updatedAt:now};
        db.scripts=existing?db.scripts.map(x=>x.id===item.id?item:x):[item,...db.scripts];
        state.hookEdit=item.id;state.hookDraft=item;state.hookResult=item;
        await save();render();toast('Scenariusz zapisany w Bibliotece.');return;
      }
      if(action==='copy-script'){
        const s=state.hookResult;if(!s)return;
        const title=$('#script-title')?.value||'Scenariusz';
        const copy=[title,`HOOK: ${$('#custom-hook')?.value||s.hook}`,...s.scenes.map((v,i)=>`${v.from}–${v.to} s | ${v.title}\n${$(`#scene-${i}`)?.value||v.text}`)].join('\n\n');
        await desktop.copyText(copy);toast('Skopiowano scenariusz.');return;
      }
      if(action==='edit-script'){
        const s=find('scripts',id);if(!s)return;
        state.hookEdit=s.id;state.hookDraft={...s};state.hookResult={...s,options:Array.isArray(s.options)&&s.options.length?s.options:M.generateScript(s).options,scenes:s.scenes||M.generateScript(s).scenes};setView('hooks');return;
      }
      if(action==='delete-script'){
        if(!confirm('Usunąć scenariusz?'))return;
        db.scripts=db.scripts.filter(x=>x.id!==id);if(state.hookEdit===id){state.hookEdit=null;state.hookDraft=null;state.hookResult=null;}
        await save();render();toast('Scenariusz usunięty.');return;
      }
      if(action==='edit-post'){state.postEdit=id;setView('analyzer');V.scrollTop=0;return;}
      if(action==='delete-post'){
        if(!confirm('Usunąć wyniki tego filmu?'))return;
        db.posts=db.posts.filter(x=>x.id!==id);if(state.postEdit===id)state.postEdit=null;
        if(state.compareA===id)state.compareA=null;if(state.compareB===id)state.compareB=null;await save();render();toast('Film usunięty.');return;
      }
      if(action==='inspect-post'){
        const p=find('posts',id);if(p){$('#modal-root').innerHTML=`<div class="modal-wrap"><div class="modal"><div class="flex between mb-20"><h2>Analiza filmu</h2>${button('Zamknij','close-modal','small')}</div>${renderPostDetail(p)}</div></div>`;}return;
      }
      if(action==='compare-posts'){state.compareA=$('#compare-a')?.value||null;state.compareB=$('#compare-b')?.value||null;render();return;}
    } catch (error) {toast('Wystąpił błąd: '+(error.message||error),true);}
  }
  function closeModal(){ $('#modal-root').innerHTML=''; }
  function modalHelp(){
    $('#modal-root').innerHTML=`<div class="modal-wrap"><div class="modal"><div class="flex between mb-20"><h2>Jak używać Marketing Lab?</h2>${button('Zamknij','close-modal','small')}</div>
    <p><b>Viral Decoder:</b> wklej link do TikToka/Reels, kliknij „Otwórz link” i obejrzyj film w przeglądarce. Możesz też wybrać MP4 z dysku. Odpowiedz na 5 pytań — dostaniesz wnioski.</p>
    <p><b>Hook Master:</b> wpisz produkt, odbiorcę, problem i korzyść. Aplikacja zaproponuje 3 hooki i plan 5/10/15 sekund. Popraw tekst i zapisz.</p>
    <p><b>Content Analyzer:</b> ręcznie uzupełnij statystyki TikToka i Instagrama. Porównuj podobne filmy, zamiast kierować się samymi wyświetleniami.</p>
    <div class="insight warn"><h4>Uwaga — brak płatnego AI</h4><p>Program nie analizuje automatycznie filmu ani algorytmów platform, nie pobiera statystyk z internetu i nie generuje ich zmyślonych interpretacji. Wszystkie dane zostają na komputerze. Regularnie eksportuj kopię zapasową.</p></div></div></div>`;
  }
  document.addEventListener('click',onClick);
  document.addEventListener('submit',onSubmit);
  document.addEventListener('change',e=>{
    if(e.target?.id==='platform-filter'){state.platformFilter=e.target.value;render();}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
  (async()=>{
    try{const x=await desktop.loadData();if(x&&Array.isArray(x.decoders)&&Array.isArray(x.scripts)&&Array.isArray(x.posts)) db=x;}
    catch(e){toast('Nie udało się odczytać danych: '+e.message,true);}
    render();
  })();
})();
