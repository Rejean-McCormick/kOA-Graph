/* kOA Graph renders public, approved kOA-Audit aggregates only.
   No local reports, secrets, private review state or automated conformity claims. */
(() => {
  'use strict';
  const root = document.getElementById('audit-display');
  if (!root) return;
  let state, failed = false, history = null;
  const bi = (fr,en) => document.documentElement.lang === 'en' ? en : fr;
  const num = v => Number.isFinite(v) ? new Intl.NumberFormat(bi('fr-CA','en-CA'), {maximumFractionDigits:2}).format(v) : '—';
  const pct = v => Number.isFinite(v) ? num(v)+' %' : '—';
  const esc = v => String(v ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const good = text => '<span class="au-good">'+esc(text)+'</span>';
  const n = (v)=>esc(num(v));
  const evidence = v => Number.isFinite(v) && v >= 0;
  const valid = (v,f,d)=>v && v.format===f && v.date===d && v.authority==='OBSERVATIONS_ONLY_NOT_CERTIFICATION';
  const fetchOK = async (url,kind='json') => {
    const r=await fetch(url,{cache:'no-cache',credentials:'same-origin'});
    if(!r.ok)throw new Error('HTTP '+r.status);
    return kind==='text'?r.text():r.json();
  };
  // Resolve the existing generated stable pointer, never guess a date or follow an external URL.
  async function load() {
    const page=await fetchOK('audits/latest/index.html','text');
    const doc=new DOMParser().parseFromString(page,'text/html');
    const href=doc.querySelector('link[rel="canonical"]')?.getAttribute('href')||'';
    const m=/^\.\.\/(\d{4}-\d{2}-\d{2})\/(quality\/)?index\.html$/.exec(href);
    if(!m) throw new Error('Invalid audit pointer');
    const date=m[1], base='audits/'+date+'/';
    const a=await fetchOK(base+'summary.json');
    if(!valid(a,'koa.audit.public-aggregate.v1',date)||!Array.isArray(a.repositories)||!Array.isArray(a.tools))throw new Error('Unrecognized public audit');
    let q=null;
    if(m[2]) {
      q=await fetchOK(base+'quality/summary.json');
      if(!valid(q,'koa.audit.public-quality-aggregate.v1',date)||!Array.isArray(q.repositories))throw new Error('Unrecognized quality audit');
    }
    return {a,q,date,base};
  }
  function pill(status,text) {
    const cl=({good:'good',partial:'partial',fail:'fail',unknown:''})[status]||'';
    return '<span class="au-pill '+cl+'">'+esc(text)+'</span>';
  }
  function metric(label,value,caption,cls='') {
    return '<article class="au-card"><span class="au-card-label">'+esc(label)+'</span><strong class="au-value '+cls+'">'+esc(value)+'</strong><span class="au-foot">'+esc(caption)+'</span></article>';
  }
  const heading=(title,desc)=>'<div class="au-heading"><div><h2>'+esc(title)+'</h2><p class="au-note">'+esc(desc)+'</p></div></div>';
  function bar(width,cls='') {return '<div class="au-track" aria-hidden="true"><div class="au-fill '+cls+'" style="width:'+Math.min(100,Math.max(0,Number.isFinite(width)?width:0))+'%"></div></div>';}
  function scanRow(label,b,a,max) {
    if(!evidence(b)||!evidence(a))return '';
    const diff=b>0?(b-a)/b*100:null;
    return '<div><div class="au-bar-top"><strong>'+esc(label)+'</strong><strong class="'+(diff>0?'au-good':'au-muted')+'">'+esc(diff===null?'—':(diff>0?'−':'')+pct(Math.abs(diff)))+'</strong></div>'+
      '<div class="au-barline"><span>'+bi('Avant','Before')+'</span>'+bar(b/max*100)+'<strong>'+n(b)+'</strong></div>'+
      '<div class="au-barline"><span>'+bi('Après','After')+'</span>'+bar(a/max*100,'good')+'<strong>'+n(a)+'</strong></div></div>';
  }
  function severity(a) {
    const d=a.dependency_alerts?.trivy;
    if(!d || !['critical','high','medium','low'].every(k=>evidence(d[k]?.after)))return '';
    const rows=[['critical',bi('Critiques','Critical')],['high',bi('Élevées','High')],['medium',bi('Modérées','Medium')],['low',bi('Faibles','Low')]];
    return '<div class="au-severity" aria-label="'+bi('Gravité Trivy après correctifs','Trivy severity after remediation')+'">'+rows.map(([k,l])=>'<div><strong class="'+(d[k].after===0?'au-good':k==='medium'?'au-warning':'au-muted')+'">'+n(d[k].after)+'</strong><span>'+esc(l)+'</span></div>').join('')+'</div><p class="au-foot" style="margin-bottom:12px">'+bi('Gravité Trivy après correctifs, dans le périmètre analysé.','Trivy severity after remediation, within analyzed scope.')+'</p>';
  }
  function grouped(items) {
    const total=items.reduce((v,item)=>v+(evidence(item[0])?item[0]:0),0);
    return '<div class="au-stacked" aria-hidden="true">'+items.map(([v,c])=>'<span class="'+c+'" style="width:'+(total&&evidence(v)?v/total*100:0)+'%"></span>').join('')+'</div><div class="au-legend">'+items.map(([v,c,desc])=>'<div><span class="au-dot '+c+'"></span><span><strong>'+n(v)+'</strong><br>'+esc(desc)+'</span></div>').join('')+'</div>';
  }
  function standards(a,q) {
    const e=a.test_evidence||{}, t=q?.totals||{}, inv=a.inventory||{}, limits=a.coverage_limits||{};
    const hasTest=evidence(e.passed), hasFormats=evidence(q?.format_checks_passed), hasRestore=evidence(t.capture_copy_restore_pass), scans=a.tools.some(x=>x.tool==='trivy'||x.tool==='grype');
    const ref=(id,fr,en,url,has,proof,gap)=>({id,domain:bi(fr,en),url,has,proof,gap});
    const rows=[
      ref('ISO/IEC 25010:2023','Qualité du produit logiciel','Software product quality','https://www.iso.org/standard/78176.html',hasTest,
        bi(num(e.passed)+' tests natifs réussis; analyse de modularité, maintenabilité et sécurité.',num(e.passed)+' native tests passed; modularity, maintainability and security analysis.'),
        bi('Évaluer toutes les caractéristiques applicables, dont performance, utilisabilité et fiabilité en opération.','Evaluate all applicable characteristics, including performance, usability and operational reliability.')),
      ref('ISO/IEC 27001:2022','Management de la sécurité','Information security management','https://www.iso.org/standard/27001',scans,
        bi('Analyse des dépendances, du code et des secrets; preuve de correction datée.','Dependency, code and secret scanning; dated remediation evidence.'),
        bi('SMSI, analyse de risques, déclaration d’applicabilité et audit organisationnel non établis.','ISMS, risk assessment, statement of applicability and organizational audit not established.')),
      ref('ISO/IEC 27002:2022','Mesures de sécurité','Information security controls','https://www.iso.org/standard/75652.html',scans,
        bi(num(limits.gitleaks_unchanged_signals)+' signaux secrets à qualifier; analyse de code et dépendances.',''+num(limits.gitleaks_unchanged_signals)+' secret signals to review; code and dependency scans.'),
        bi('Valider les mesures applicables, les accès, les incidents et l’efficacité opérationnelle.','Validate applicable controls, access, incidents and operational effectiveness.')),
      ref('OWASP ASVS 5.0','Sécurité des applications web','Web application security','https://asvs.owasp.org/',a.tools.some(x=>x.tool==='semgrep'),
        bi('Semgrep et correctifs de code; analyses statiques de sécurité.','Semgrep and code remediation; static security analysis.'),
        bi('Tests des exigences ASVS par application, authentification et autorisations en exécution.','Requirement-level ASVS testing per application, runtime authentication and authorization.')),
      ref('NIST SP 800-218 · SSDF','Développement logiciel sécurisé','Secure software development','https://csrc.nist.gov/Pubs/sp/800/218/Final',scans,
        bi(num(inv.package_entries)+' entrées de paquets recensées; comparaison et correction des alertes.',''+num(inv.package_entries)+' software package entries; comparison and remediation of alerts.'),
        bi('Inventaires incomplets; préciser les pratiques SSDF et les preuves de clôture.','Incomplete inventories; validate SSDF practices and closure evidence.')),
      ref('ISO/IEC/IEEE 29119-2:2021','Processus de test','Testing processes','https://committee.iso.org/standard/79428.html',hasTest,
        bi(num(e.passed)+' tests réussis, '+num(e.skipped)+' ignorés et '+num(e.historical_blocked)+' cas historiques bloqués.',''+num(e.passed)+' passed, '+num(e.skipped)+' skipped and '+num(e.historical_blocked)+' historical cases blocked.'),
        bi('Traçabilité exigences → tests, planification, gestion et clôture des tests.','Requirements-to-test traceability, test planning, management and closure.')),
      ref('ISO/IEC/IEEE 12207:2026','Cycle de vie logiciel','Software life cycle','https://www.iso.org/standard/90219.html',hasTest,
        bi('Campagnes datées, validations, captures et corrections suivies.','Dated campaigns, validations, captures and tracked corrections.'),
        bi('Évaluer les processus de cycle de vie applicables et leur exécution.','Evaluate applicable lifecycle processes and their execution.')),
      ref('ISO/IEC 25012:2008','Qualité des données','Data quality','https://www.iso.org/standard/35736.html',hasFormats,
        bi(num(q?.format_checks_passed)+' contrôles de formats réussis; empreintes des captures.',''+num(q?.format_checks_passed)+' format checks passed; capture fingerprints.'),
        bi('Exactitude, complétude métier et règles d’intégrité transversales non démontrées.','Accuracy, business completeness and cross-system integrity rules not demonstrated.')),
      ref('ISO 22301:2019','Continuité d’activité','Business continuity','https://www.iso.org/standard/22301',hasRestore,
        bi(num(t.capture_copy_restore_pass)+' restaurations de captures réussies.',''+num(t.capture_copy_restore_pass)+' capture restorations passed.'),
        bi('Reprise du service, objectifs de récupération et exercice de continuité en conditions réelles.','Service recovery, recovery objectives and real continuity exercises.')),
      ref('ISO/IEC 42001:2023','Management de l’IA','AI management','https://www.iso.org/standard/42001',false,
        bi('Aucune campagne de management de l’IA publiée.','No published AI management system campaign.'),
        bi('Inventorier les usages, risques, responsabilités, contrôle humain et suivi.','Inventory uses, risks, responsibilities, human oversight and monitoring.'))
    ];
    return heading(bi('Référentiels internationaux','International frameworks'),bi('Correspondances de preuves proposées : aucun référentiel n’est déclaré conforme par un simple scan.','Proposed evidence crosswalk: no framework is declared compliant based on scans alone.'))+
      '<div class="au-standards">'+rows.map(r=>'<article class="au-standard"><header><div><h3>'+esc(r.id)+'</h3><p class="au-domain">'+esc(r.domain)+'</p></div>'+pill(r.has?'partial':'unknown',r.has?bi('Éléments de preuve','Evidence available'):bi('Non évalué','Not assessed'))+'</header>'+
        '<p>'+esc(r.has?r.proof:bi('Aucune preuve suffisante publiée pour établir ce rapprochement.','Insufficient published evidence for this mapping.'))+'</p><p class="au-gap"><strong>'+bi('À compléter : ','Remaining: ')+'</strong>'+esc(r.gap)+'</p><a href="'+r.url+'" rel="noopener noreferrer" target="_blank">'+bi('Référentiel officiel ↗','Official framework ↗')+'</a></article>').join('')+'</div>'+
      '<p class="au-limits">'+bi('La matrice est une lecture transversale des preuves, pas un audit article par article. Les 53 pratiques de sécurité et 33 pratiques d’architecture kOA sont des critères internes distincts, non des validations automatiquement acquises.','The matrix is an evidence crosswalk, not a clause-by-clause audit. The 53 kOA security practices and 33 architecture practices are separate internal criteria, not automatically passed controls.')+'</p>';
  }
  function coverage(v,outcome) {
    if(!evidence(v))return '—';
    return '<div class="au-coverage">'+bar(v,outcome==='PASS'?'good':'')+'<span>'+esc(pct(v))+'</span></div>';
  }
  function repos(a,q) {
    const rows=new Map((q?.repositories||[]).map(r=>[r.repository,r]));
    return heading(bi('Tests et couverture par dépôt','Tests and coverage by repository'),bi('Tests natifs et compilations distincts des essais sur copies capturées. Les pages générées ne sont pas des tests.','Native tests and builds are separate from scenarios on captured copies. Generated pages are not tests.'))+
    '<div class="au-table-wrap" role="region" tabindex="0" aria-label="'+bi('Résultats par dépôt','Repository results')+'"><table><thead><tr><th>'+bi('Dépôt','Repository')+'</th><th>'+bi('Fichiers','Files')+'</th><th>'+bi('Tests réussis / build','Passed tests / build')+'</th><th>'+bi('Lignes¹','Lines¹')+'</th><th>'+bi('Branches¹','Branches¹')+'</th><th>'+bi('Scénario de couverture¹','Coverage scenario¹')+'</th><th>'+bi('Tous les scénarios','All scenarios')+'</th></tr></thead><tbody>'+
    a.repositories.map(r=>{
      const f=r.functional_tests, c=rows.get(r.repository)?.python_coverage;
      const result=f?good(num(f.passed))+' <span class="au-foot">'+bi('réussis','passed')+'</span><div class="au-foot">'+(f.failed?num(f.failed)+' '+bi('échecs','failed')+' · ':'')+(f.skipped?num(f.skipped)+' '+bi('ignorés','skipped')+' · ':'')+(f.historical_blocked?num(f.historical_blocked)+' '+bi('hist. bloqués','hist. blocked'):'')+'</div>':evidence(r.static_build_pages)?good(num(r.static_build_pages))+' <span class="au-foot">'+bi('pages générées','pages built')+'</span>':'—';
      const counts=rows.get(r.repository)?.scenario_counts;
      const scenarios=counts && Object.keys(counts).length
        ? [['PASS','good',bi('Réussites','Passed')],['FAIL','fail',bi('Échecs','Failed')],['BLOCKED','partial',bi('Blocages','Blocked')]]
          .filter(([k])=>Number.isInteger(counts[k]) && counts[k]>0)
          .map(([k,kind,label])=>pill(kind,label+' · '+num(counts[k]))).join(' ')
        : '';
      const status=c?.status;
      const tag=status==='PASS'?pill('good',bi('Réussi','Passed')):status==='FAIL'?pill('fail',bi('Échec sur copie','Copy failed')):status==='BLOCKED'?pill('partial',bi('Bloqué','Blocked')):pill('unknown',bi('Non mesuré','Not measured'));
      return '<tr><td><strong>'+esc(r.repository)+'</strong></td><td>'+n(r.captured_files)+'</td><td>'+result+'</td><td>'+coverage(c?.line_percent,status)+'</td><td>'+coverage(c?.branch_percent,status)+'</td><td>'+tag+'</td><td>'+(scenarios||pill('unknown',bi('Non mesuré','Not measured')))+'</td></tr>';
    }).join('')+'</tbody></table></div><p class="au-note" style="margin-top:9px">'+bi('¹ Couverture des candidats de production Python sur copies, pas de tout le système. Les échecs en copie ne démontrent pas une panne du système actif.','¹ Python production-candidate coverage on copies, not the entire system. Copy failures do not demonstrate failure of the live system.')+'</p>';
  }
  function axisDetails(a,q) {
    const t=q?.totals||{}, inv=a.inventory||{}, e=a.test_evidence||{}, tools=new Map(a.tools.map(x=>[x.tool,x]));
    const axes=[
      [bi('Sécurité','Security'),bi('Alertes Trivy : ','Trivy alerts: ')+num(tools.get('trivy')?.observations_after),bi('Qualifier les signaux et compléter les contrôles.','Review signals and complete controls.')],
      [bi('Dépendances et inventaire','Dependencies and inventory'),num(inv.package_entries)+' '+bi('entrées de paquets','package entries'),num(inv.empty_repositories)+' '+bi('inventaires vides à qualifier.','empty inventories to assess.')],
      [bi('Complexité et modularité','Complexity and modularity'),num(t.large_function_candidates)+' '+bi('fonctions candidates','candidate functions'),bi('Revue architecturale des seuils et cycles.','Architectural review of thresholds and cycles.')],
      [bi('Redondance','Redundancy'),num(t.exact_source_duplicate_groups)+' '+bi('groupes exacts internes','exact internal groups'),bi('Distinguer réemploi, copies générées et dette.','Distinguish reuse, generated copies and debt.')],
      [bi('Maintenabilité','Maintainability'),num(tools.get('ruff')?.observations_after)+' '+bi('signaux Ruff','Ruff signals'),bi('Qualifier avertissements; dette non mesurée.','Review warnings; debt not measured.')],
      [bi('Maîtrise des connaissances','Knowledge management'),num(t.relative_document_link_candidates)+' '+bi('liens candidats','candidate links'),bi('Valider liens absents des captures et couverture documentaire.','Validate missing capture links and documentation coverage.')],
      [bi('Couverture et tests','Coverage and tests'),num(e.passed)+' '+bi('tests natifs réussis','native tests passed'),bi('Compléter les scénarios bloqués et la couverture.','Complete blocked scenarios and coverage.')],
      [bi('Architecture et intentions','Architecture and intentions'),num(q?.declared_cross_repository_contracts)+' '+bi('contrats déclarés dans la campagne complémentaire','contracts declared in supplementary campaign'),bi('Contrats de référence et conformité à éprouver.','Test reference contracts and conformity.')],
      [bi('Résilience','Resilience'),num(t.capture_copy_restore_pass)+' '+bi('restaurations de captures','capture restorations'),bi('Reprise opérationnelle non démontrée.','Operational recovery not demonstrated.')],
      [bi('Performance','Performance'),bi('Non mesurée globalement','Not globally measured'),bi('Banc de performance représentatif.','Representative performance benchmark.')],
      [bi('Intégrité des données','Data integrity'),num(q?.format_checks_passed)+' '+bi('formats validés','formats parsed'),bi('Invariants métier et cohérence de bout en bout.','Business invariants and end-to-end consistency.')],
      [bi('Clôture des anomalies','Anomaly closure'),num(a.observations?.after)+' '+bi('observations brutes','raw observations'),bi('Décisions humaines et revalidation.','Human decisions and revalidation.')],
      [bi('Opérabilité','Operability'),num(e.static_build_pages)+' '+bi('pages générées','pages built'),bi('Exploitation et reprise en service à éprouver.','Test operation and service recovery.')]
    ];
    return '<details><summary>'+bi('Les 13 axes de contrôle kOA et leurs limites','The 13 kOA audit axes and their limits')+'</summary><div class="au-table-wrap"><table><thead><tr><th>'+bi('Axe','Axis')+'</th><th>'+bi('Évidence','Evidence')+'</th><th>'+bi('À compléter','Remaining')+'</th></tr></thead><tbody>'+axes.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
  }
  function older() {
    if(!history)return '';
    const all=[...(history.specialized||[]),...(history.additional_observations||[])];
    return '<details><summary>'+bi('Qualifications historiques et diagnostics spécialisés','Historical qualifications and specialized diagnostics')+' · '+n(all.length)+' '+bi('résultats distincts','separate results')+'</summary><p class="au-note">'+bi('Les exécutions historiques peuvent se recouper; elles ne sont pas additionnées aux tests de la dernière campagne.','Historical runs may overlap; they are not added to the latest campaign tests.')+'</p><div class="au-table-wrap"><table><thead><tr><th>'+bi('Système / scénario','System / scenario')+'</th><th>'+bi('Date UTC','UTC date')+'</th><th>'+bi('État','Status')+'</th><th>'+bi('Tests réussis','Passed tests')+'</th></tr></thead><tbody>'+all.map(r=>'<tr><td>'+esc(r.owner)+' · '+esc(r.selection)+'</td><td>'+esc(String(r.ended_at||'').slice(0,10))+'</td><td>'+pill(r.verdict==='PASS'?'good':r.verdict==='FAIL'?'fail':'partial',r.verdict)+'</td><td>'+n(r.metrics?.passed)+'</td></tr>').join('')+'</tbody></table></div><p style="margin-top:12px"><a href="validations.html">'+bi('Consulter les preuves historiques détaillées ↗','View detailed historical evidence ↗')+'</a></p></details>';
  }
  function render() {
    if(!state) {
      root.innerHTML='<div class="au-empty"><h2>'+bi('Résultats de l’audit','Audit results')+'</h2><p class="au-note" role="status">'+(failed?bi('Les données publiques du dernier audit sont indisponibles. Aucun ancien résultat n’est présenté comme courant.','The latest public audit data is unavailable. No older result is shown as current.'):bi('Chargement du dernier audit publié…','Loading latest published audit…'))+'</p><a href="audits/latest/">'+bi('Consulter le rapport','View report')+'</a></div>';
      return;
    }
    const {a,q,date,base}=state, e=a.test_evidence||{}, t=q?.totals||{}, scope=a.scope||{}, scen=q?.scenarios||{}, axes=q?.axis_states||{};
    const tr=a.tools.find(x=>x.tool==='trivy')||{}, gr=a.tools.find(x=>x.tool==='grype')||{};
    const max=Math.max(1,tr.observations_before||0,tr.observations_after||0,gr.observations_before||0,gr.observations_after||0);
    const red=tr.observations_before>0?100*(tr.observations_before-tr.observations_after)/tr.observations_before:null;
    let html='<header class="au-hero"><div class="au-hero-copy"><p class="au-kicker">kOA Audit · '+esc(bi('Résultats publiés','Published results'))+'</p><h1>'+bi('Audit de qualité<br>et sécurité','Quality &amp; security<br>audit')+'</h1><p class="au-intro">'+bi('Les résultats vérifiables du socle numérique : tests exécutés, amélioration mesurée, couverture des contrôles et correspondances avec les référentiels.','Verifiable results for the digital foundation: executed tests, measured improvements, check coverage and framework crosswalk.')+'</p><div class="au-meta"><span>'+esc(date)+'</span><span>· '+n(scope.repositories)+' '+bi('dépôts audités','repositories audited')+'</span><span>· '+bi('Preuves datées, non certifiantes','Dated evidence, not certification')+'</span></div></div><div class="au-actions"><a class="au-btn primary" href="audits/latest/">'+bi('Rapport complet ↗','Full report ↗')+'</a><a class="au-btn" href="'+base+'summary.json">JSON ↗</a></div></header>';
    html+='<div class="au-grid">'+
       metric(bi('Tests natifs réussis','Native tests passed'),num(e.passed),num(e.failed)+' '+bi('échec natif · ','native failures · ')+num(e.skipped)+' '+bi('ignorés · ','skipped · ')+num(e.historical_blocked)+' '+bi('hist. bloqués','hist. blocked'),'au-good')+
       metric(bi('Fichiers de la capture','Captured files'),num(t.verified_files??scope.captured_files_each),q?bi('Empreintes vérifiées','Fingerprints verified'):bi('Fichiers capturés','Captured files'))+
       metric(bi('Alertes Trivy · réduction','Trivy alerts · reduction'),red===null?'—':(red>=0?'−':'+')+pct(Math.abs(red)),num(tr.observations_before)+' → '+num(tr.observations_after)+' '+bi('alertes','alerts'),red>0?'au-good':'')+
       metric(bi('Contrôles de formats','Format checks'),num(q?.format_checks_passed),q?num(t.format_checks)+' '+bi('analysés · syntaxe','checked · syntax'):bi('Non mesuré','Not measured'),q?'au-good':'')+'</div>';
    html+='<div class="au-split"><article class="au-panel"><h2>'+bi('Dépendances : amélioration mesurée','Dependencies: measured improvement')+'</h2><p class="au-note">'+bi('Comparaison avant / après correctifs, par scanner.','Before / after remediation, per scanner.')+'</p><div class="au-bars">'+scanRow('Trivy',tr.observations_before,tr.observations_after,max)+scanRow('Grype',gr.observations_before,gr.observations_after,max)+'</div>'+severity(a)+'<p class="au-note">'+bi('Les scanners peuvent signaler les mêmes vulnérabilités. Inventaires incomplets; les chiffres ne prouvent pas l’absence de failles.','Scanners may report the same vulnerabilities. Incomplete inventories; counts do not establish absence of vulnerabilities.')+'</p></article>';
    html+='<article class="au-panel"><h2>'+bi('Étendue des preuves de qualité','Quality evidence coverage')+'</h2><p class="au-note">'+bi('Axes × dépôts : présence de preuves, pas conformité.','Axes × repositories: evidence presence, not conformity.')+'</p>'+
      (q?grouped([[axes.EVIDENCE_AVAILABLE_REVIEW_REQUIRED,'success',bi('Preuves à examiner','Evidence to review')],[axes.PARTIAL_REVIEW_REQUIRED,'warning',bi('Preuves partielles','Partial evidence')],[axes.UNKNOWN,'unknown',bi('Inconnus','Unknown')],[axes.UNKNOWN_NO_EXECUTED_SCENARIO,'unknown',bi('Sans scénario exécuté','No scenario executed')]])+'<p class="au-note" style="margin-top:15px">'+n(scen.PASS)+' '+bi('scénarios complémentaires réussis, ','supplementary scenarios passed, ')+n(scen.FAIL)+' '+bi('en échec, ','failed, ')+n(scen.BLOCKED)+' '+bi('bloqués.','blocked.')+'</p>':'<p class="au-note">'+bi('Pas de campagne complémentaire publiée pour cette date.','No supplementary campaign published for this date.')+'</p>')+'</article></div>';
    html+='<nav class="au-subnav" aria-label="'+bi('Navigation de l’audit','Audit navigation')+'"><button type="button" class="au-btn" data-audit-scroll="audit-standards">'+bi('Référentiels','Frameworks')+'</button><button type="button" class="au-btn" data-audit-scroll="audit-repos">'+bi('Tests par dépôt','Tests by repository')+'</button><button type="button" class="au-btn" data-audit-scroll="validation-dossiers">'+bi('Fiches de validation','Validation records')+'</button></nav>';
    html+='<div id="audit-standards">'+standards(a,q)+'</div><div id="audit-repos">'+repos(a,q)+'</div>';
    html+=heading(bi('Contrôles et résultats complémentaires','Supplementary checks and results'),bi('Résultats de captures et analyses mesurées; ne valent pas une qualification de production.','Measured capture and analysis results; not production qualification.'));
    html+='<div class="au-grid">'+metric(bi('Restaurations de captures','Capture restorations'),q?num(t.capture_copy_restore_pass)+' / '+num(scope.repositories):'—',bi('Pas de reprise de service','Not service recovery'),q?'au-good':'')+metric(bi('Pages compilées','Pages built'),num(e.static_build_pages),bi('Compilations distinctes des tests','Builds separate from tests'))+metric(bi('Observations brutes','Raw observations'),num(a.observations?.after),num(a.observations?.before)+' '+bi('avant correctifs; à qualifier','before remediation; review required'))+metric(bi('Inventaires non vides','Nonempty inventories'),num(a.inventory?.nonempty_repositories)+' / '+num(scope.repositories),num(a.inventory?.empty_repositories)+' '+bi('vides; couverture incomplète','empty; incomplete coverage'))+'</div>';
    html+=axisDetails(a,q)+older()+'<p class="au-limits">'+bi('Les résultats proviennent des agrégats publics de kOA-Audit et des qualifications locales datées. Aucun score de conformité, certificat ISO ou verdict de sécurité globale ne se déduit de cette vue.','Results come from kOA-Audit public aggregates and dated local qualifications. This view does not establish a conformity score, ISO certification or global security verdict.')+'</p>';
    root.innerHTML=html;
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button[data-audit-scroll]');if(b)document.getElementById(b.dataset.auditScroll)?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
  window.addEventListener('koa:languagechange',render);
  async function refresh() {
    state=null;failed=false;render();
    try {state=await load();} catch(e) {failed=true;console.warn('Public audit unavailable:',e.message);}
    try {const h=await fetchOK('data/qualifications.json');history=h.format==='koa.public_qualification.v1'?h:null;} catch (_) {history=null;}
    render();
  }
  document.getElementById('refresh')?.addEventListener('click',refresh);
  refresh();
})();
