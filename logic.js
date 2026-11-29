/* Pure, offline marketing helpers. No API and no automatic analysis of social videos. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ML = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const pct = (n, d) => d > 0 && n !== null ? 100 * n / d : null;
  const safeNum = v => {
    if (v === '' || v == null || typeof v === 'undefined') return null;
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const rate = (n, d, dp = 1) => (n == null || !d) ? '—' : (n / d * 100).toFixed(dp).replace('.', ',') + '%';
  const fmt = n => n == null ? '—' : Number(n).toLocaleString('pl-PL');
  const trim = (v, max = 350) => String(v ?? '').trim().slice(0, max);
  function postMetrics(post) {
    const views = safeNum(post.views) ?? 0;
    const likes = safeNum(post.likes), comments = safeNum(post.comments), saves = safeNum(post.saves), shares = safeNum(post.shares);
    const known = [likes, comments, saves, shares].filter(x => x !== null);
    return {
      views,
      engagementRate: known.length ? pct(known.reduce((a,b)=>a+b,0), views) : null,
      likeRate: pct(likes, views), saveRate: pct(saves, views), shareRate: pct(shares, views),
      profileRate: pct(safeNum(post.profileVisits), views),
      completion: safeNum(post.completion),
      avgWatch: safeNum(post.avgWatch),
      watchRatio: safeNum(post.duration) ? pct(safeNum(post.avgWatch), safeNum(post.duration)) : null,
      hasLowSample: views < 200
    };
  }
  function analyzePost(post, group = []) {
    const m = postMetrics(post); const findings = [];
    if (m.views < 200) findings.push({level:'warn',title:'Mała próba',desc:'Poniżej 200 wyświetleń wyniki mogą się mocno wahać. Nie wyciągaj jeszcze twardych wniosków.'});
    const comparable = group.filter(x => x.id !== post.id && x.platform === post.platform && Number(x.duration) === Number(post.duration) && safeNum(x.views) >= 200);
    const med = arr => { if (!arr.length) return null; const s = [...arr].sort((a,b)=>a-b); return s.length%2 ? s[(s.length-1)/2] : (s[s.length/2-1] + s[s.length/2])/2; };
    const cMed = med(comparable.map(p => postMetrics(p).completion).filter(v => v !== null));
    if (m.completion !== null) {
      if (cMed !== null && m.views >= 200) {
        findings.push(m.completion < cMed ? {level:'tip',title:'Słabsze ukończenie względem Twoich filmów',desc:`Ten film ma ${m.completion.toFixed(1).replace('.',',')}% ukończeń, mediana porównywalnych filmów: ${cMed.toFixed(1).replace('.',',')}%. Sprawdź pierwsze 2 sekundy, tempo i moment, w którym pojawia się korzyść.`} : {level:'good',title:'Ukończenie nie jest poniżej Twojej mediany',desc:`W podobnych filmach mediana wynosi ${cMed.toFixed(1).replace('.',',')}%. Sprawdź, co warto powtórzyć, zamiast zmieniać wszystko naraz.`});
      } else if (m.completion < 20) {
        findings.push({level:'tip',title:'Przetestuj początek filmu',desc:'Ukończenie poniżej 20% to sygnał do przetestowania krótszego wstępu. Nie znamy przyczyny — sprawdź to w następnym filmie.'});
      } else {
        findings.push({level:'info',title:'Sprawdź ukończenie na tle własnych filmów',desc:'Po dodaniu kilku filmów tej samej długości aplikacja będzie porównywać je ze sobą.'});
      }
    } else findings.push({level:'info',title:'Brak danych o ukończeniu',desc:'Jeśli platforma pokazuje procent obejrzeń do końca, uzupełnij go, żeby porównania były dokładniejsze.'});
    if (m.watchRatio !== null && m.watchRatio < 40 && m.views >= 200) findings.push({level:'tip',title:'Niski średni czas oglądania',desc:'Przetestuj szybsze pokazanie problemu i rezultatu. Średni czas oglądania może uwzględniać powtórne odtworzenia.'});
    if (m.engagementRate !== null && m.views >= 200 && m.engagementRate < 1) findings.push({level:'tip',title:'Sprawdź, czy film zachęca do reakcji',desc:'Względnie mało interakcji. Możesz przetestować konkretną korzyść lub pytanie, zamiast dodawać przypadkowe CTA.'});
    if (!findings.length) findings.push({level:'info',title:'Zapisano dane',desc:'Dodaj więcej filmów, żeby porównywać podobne formaty i wyciągać wiarygodniejsze wnioski.'});
    return findings.slice(0, 4);
  }
  const hookNames = { problem:'Problem → rozwiązanie', curiosity:'Ciekawość', mistake:'Typowy błąd', contrast:'Kontrast', demo:'Demonstracja' };
  const ctaNames = { profile:'Zobacz profil', comment:'Napisz w komentarzu', save:'Zapisz film', learn:'Dowiedz się więcej', none:'Bez CTA' };
  const segment = (duration) => Number(duration) === 5 ? [2,2,1] : Number(duration) === 15 ? [3,9,3] : [2,6,2];
  const cleanSentence = v => trim(v, 120).replace(/[.!?\s]+$/, '');
  function generateScript(input) {
    const product = cleanSentence(input.product) || 'ten produkt';
    const pain = cleanSentence(input.problem) || 'ten problem';
    const benefit = cleanSentence(input.benefit) || 'prostsze rozwiązanie';
    const audience = cleanSentence(input.audience) || 'osób, które tego potrzebują';
    const kind = input.kind in hookNames ? input.kind : 'problem';
    const duration = [5,10,15].includes(Number(input.duration)) ? Number(input.duration) : 10;
    const cta = ctaNames[input.cta] || ctaNames.profile;
    const options = {
      problem:[`Masz dość: ${pain}?`,`A jeśli ${pain} nie musi tak wyglądać?`,`Gdy pojawia się ${pain}, zobacz to.`],
      curiosity:[`Co zmieniło się, gdy odkryłem ${product}?`,`Mały szczegół, a może ułatwić: ${benefit}.`,`Większość nie zauważa tego w ${product}.`],
      mistake:[`Ten błąd utrudnia: ${benefit}.`,`Przestań robić to, gdy: ${pain}.`,`Sprawdź, czy też popełniasz ten błąd.`],
      contrast:[`Zamiast: ${pain} — spróbuj tego.`,`Przed: ${pain}. Po: ${benefit}.`,`Dwie drogi. Jedna prowadzi do: ${benefit}.`],
      demo:[`Zobacz ${product} w działaniu.`,`W ${duration} sekund pokażę: ${benefit}.`,`Jak wygląda ${benefit}? Sprawdź.`]
    };
    const [a,b,c] = segment(duration);
    const hook = options[kind][0];
    const visual = ({ problem:`Pokaż sytuację ilustrującą problem: ${pain}`,curiosity:`Zacznij od nieoczywistego szczegółu ${product}`,mistake:`Pokaż częsty błąd związany z: ${pain}`,contrast:`Zestaw „przed” i „po”`,demo:`Pokaż produkt ${product} w użyciu` })[kind];
    const middle = `Pokaż produkt: ${product}. Wskaż realną korzyść: ${benefit}. Nie obiecuj rezultatu bez dowodu.`;
    return {options:options[kind], hook, scenes:[{from:0,to:a,title:'HOOK / START',text:`${hook}\nObraz: ${visual}`},{from:a,to:a+b,title:'ROZWINIĘCIE',text:middle},{from:a+b,to:a+b+c,title:'ZAKOŃCZENIE',text:cta === 'Bez CTA' ? 'Zostaw mocny obraz produktu lub puentę.' : `Napis na ekranie: ${cta}.`}],duration,kind,product,audience,problem:pain,benefit,cta:input.cta||'profile',platform:input.platform||'TikTok'};
  }
  function decoderTakeaways(decoder) {
    const hook = decoder.hook || 'problem';
    const notes = {
      problem:'Zacznij od wyraźnego problemu widza, dopiero potem pokaż rozwiązanie.',
      curiosity:'Pokaż lukę informacyjną w pierwszej sekundzie, a odpowiedź ujawnij w dalszej części.',
      mistake:'Nazwij konkretny błąd i pokaż sposób, jak go uniknąć.',
      contrast:'Użyj czytelnego wizualnego kontrastu „przed / po” bez przesadzonych obietnic.',
      demo:'Pokaż produkt w działaniu jak najszybciej, bez zbędnego wstępu.'
    };
    const retention = {
      quick:'Przetestuj częstsze zmiany kadru lub rytmu.',
      question:'Zadaj jedno konkretne pytanie na początku.',
      reveal:'Zbuduj krótkie oczekiwanie na pokazanie wyniku.',
      story:'Prowadź prostą mini-historię od problemu do rozwiązania.',
      visual:'Pokaż efekt lub ciekawy detal zamiast tłumaczyć go długim tekstem.'
    };
    const out = [notes[hook] || notes.problem];
    if (decoder.retention && retention[decoder.retention]) out.push(retention[decoder.retention]);
    if (trim(decoder.takeaway)) out.push('Twój wniosek: ' + trim(decoder.takeaway, 200));
    out.push('To hipotezy do przetestowania — sam viral nie dowodzi, dlaczego film odniósł sukces.');
    return out;
  }
  function toCsv(posts) {
    const cols = [
      ['platform','Platforma'],['name','Film'],['date','Data'],['duration','Długość (s)'],['views','Wyświetlenia'],['likes','Lajki'],['comments','Komentarze'],['shares','Udostępnienia'],['saves','Zapisania'],['avgWatch','Śr. czas oglądania (s)'],['completion','Ukończenie (%)'],['profileVisits','Wejścia na profil'],['hook','Hook']
    ];
    const q = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    return [cols.map(([,n])=>q(n)).join(';'), ...posts.map(p => cols.map(([k])=>q(p[k])).join(';'))].join('\r\n');
  }
  return { safeNum, pct, rate, fmt, trim, postMetrics, analyzePost, generateScript, decoderTakeaways, toCsv, hookNames, ctaNames };
});
