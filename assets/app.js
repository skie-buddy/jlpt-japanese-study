"use strict";
const LEVELS=["N5","N4","N3","N2","N1"];
const LVJP={N5:"初級・入門",N4:"初級",N3:"中級",N2:"中上級",N1:"上級"};
const CATS=[["vocab","Vocabulary"],["kanji","Kanji"],["grammar","Grammar"]];
const PAGE=100, LS="jlpt-simple-learned-v1";
const cache={}; let counts=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(name){ if(!cache[name]) cache[name]=fetch("data/"+name+".json").then(r=>{if(!r.ok)throw new Error(name);return r.json()}); return cache[name]; }
function learned(){ try{return JSON.parse(localStorage.getItem(LS)||"{}")}catch(e){return{}} }
function setLearned(id,on){ const m=learned(); if(on)m[id]=1; else delete m[id]; localStorage.setItem(LS,JSON.stringify(m)); }
const vid=(lv,v)=>lv+"-v-"+v[0]+"|"+v[1], kid=(lv,k)=>lv+"-k-"+k[0], gid=g=>g.id;
function progressFor(lv,cat,total){ const m=learned(),pre=lv+"-"+cat[0]+"-"; let n=0;
  if(cat==="grammar"){ for(const id in m) if(id.startsWith("ja-g-"+lv.toLowerCase()+"-")) n++; }
  else for(const id in m) if(id.startsWith(pre)) n++;
  return {n,total,pct:total?Math.round(n/total*100):0}; }
function checkbox(id){ return `<input type="checkbox" class="learn" data-id="${esc(id)}" ${learned()[id]?"checked":""} aria-label="Mark as learned">`; }
document.addEventListener("change",e=>{ if(e.target.classList.contains("learn")){ setLearned(e.target.dataset.id,e.target.checked);
  const tr=e.target.closest("tr,.gram"); if(tr)tr.classList.toggle("learned",e.target.checked); updateProgressLine(); }});
function updateProgressLine(){ const el=$("#progLine"); if(el&&el.dataset.lv){ const p=progressFor(el.dataset.lv,el.dataset.cat,+el.dataset.total);
  el.textContent=`Learned ${p.n} / ${p.total} (${p.pct}%)`; } }
function nav(active){ $("#levelNav").innerHTML=LEVELS.map(l=>`<a href="#/${l}/vocab" class="${l===active?"on":""}">${l}</a>`).join(""); }
async function home(){ nav(""); counts=counts||await load("counts"); const m=learned();
  const cards=LEVELS.map(lv=>{ const c=counts[lv], tot=c.vocab+c.kanji+c.grammar;
    const done=["vocab","kanji","grammar"].reduce((a,cat)=>a+progressFor(lv,cat,c[cat]).n,0);
    return `<a class="levelCard" href="#/${lv}/vocab"><div class="lv">${lv}</div><div class="jp">${LVJP[lv]}</div>
    <ul><li>Vocabulary: ${c.vocab.toLocaleString()}</li><li>Kanji: ${c.kanji.toLocaleString()}</li><li>Grammar: ${c.grammar}</li></ul>
    <div class="bar"><i style="width:${tot?done/tot*100:0}%"></i></div><p class="count">Learned ${done.toLocaleString()} / ${tot.toLocaleString()}</p></a>`}).join("");
  const totAll=LEVELS.reduce((a,lv)=>a+counts[lv].vocab+counts[lv].kanji+counts[lv].grammar,0);
  $("#app").innerHTML=`<h1>JLPT Japanese Study Lists</h1>
  <p class="sub">Simple, organised lists for JLPT N5, N4, N3, N2 and N1. Open a level, study its vocabulary, kanji and grammar, tick the checkbox when you have learned an item, then move to the next level. Total: <strong>${totAll.toLocaleString()} items</strong> (10,000 vocabulary · 2,000 kanji · 852 grammar).</p>
  <div class="levels">${cards}</div>
  <div class="note"><strong>Honest coverage note.</strong> JLPT does not publish a complete official list, so these are community-estimate study lists, not official JLPT lists. Vocabulary and kanji readings/meanings come from JMdict / KANJIDIC2 (EDRDG). Example sentences are real Tatoeba sentences where available (shown per level on each list). Grammar explanations are original project content, AI-assisted and not human-reviewed. See <a href="#/sources">Sources &amp; attribution</a>.</div>`;
}
function controlsHTML(cat){ const sorts=cat==="vocab"?`<option value="study">Study order</option><option value="romaji">Romaji A–Z</option><option value="reading">Hiragana order</option><option value="english">English A–Z</option>`
  :cat==="kanji"?`<option value="study">Study order</option><option value="english">Meaning A–Z</option>`:`<option value="study">Study order</option><option value="title">Pattern A–Z</option>`;
  return `<div class="controls"><input type="search" id="listSearch" placeholder="Search in this list…" aria-label="Search in this list">
  <select id="sortSel" aria-label="Sort">${sorts}</select>
  <select id="learnSel" aria-label="Learned filter"><option value="">All items</option><option value="no">Not learned yet</option><option value="yes">Learned</option></select>
  <span class="count" id="listCount"></span></div><div id="listBody"></div><div class="pager" id="pager"></div>`; }
async function levelPage(lv,cat,page,query){ nav(lv); counts=counts||await load("counts"); const c=counts[lv];
  const p=progressFor(lv,cat,c[cat]);
  $("#app").innerHTML=`<h1>JLPT ${lv} <span class="count" style="font-size:1rem">${LVJP[lv]}</span></h1>
  <div class="tabs">${CATS.map(([k,label])=>`<a href="#/${lv}/${k}" class="${k===cat?"on":""}">${label} (${c[k].toLocaleString()})</a>`).join("")}</div>
  <p class="count" id="progLine" data-lv="${lv}" data-cat="${cat}" data-total="${c[cat]}">Learned ${p.n} / ${p.total} (${p.pct}%)</p>
  ${cat==="vocab"?`<p class="count">Example sentences available for ${c.vocabExample.toLocaleString()} of ${c.vocab.toLocaleString()} words (Tatoeba).</p>`:""}
  ${cat==="kanji"?`<p class="count">Tap a kanji to see readings, example words and stroke order.</p>`:""}
  ${controlsHTML(cat)}`;
  const data=await load(lv+"-"+cat);
  let vocabDict=null;
  if(cat==="grammar"){ const v=await load(lv+"-vocab"); vocabDict=v.filter(x=>x[0].length>=2).sort((a,b)=>b[0].length-a[0].length); }
  let state={page:page||1,q:query||"",sort:"study",learn:""};
  const idOf=item=>cat==="vocab"?vid(lv,item):cat==="kanji"?kid(lv,item):gid(item);
  const hay=item=>cat==="vocab"?item.join(" ").toLowerCase():cat==="kanji"?[item[0],item[1],item[2],item[3]].join(" ").toLowerCase():(item.title+" "+item.meaning+" "+item.form+" "+item.explanation).toLowerCase();
  function filtered(){ let rows=data.map((item,i)=>({item,i}));
    if(state.q){ const q=state.q.toLowerCase(); rows=rows.filter(r=>hay(r.item).includes(q)); }
    if(state.learn){ const m=learned(); rows=rows.filter(r=>state.learn==="yes"?!!m[idOf(r.item)]:!m[idOf(r.item)]); }
    const key={romaji:r=>r.item[2],reading:r=>r.item[1],english:r=>(cat==="kanji"?r.item[3]:r.item[3]).toLowerCase(),title:r=>r.item.title}[state.sort];
    if(key)rows.sort((a,b)=>String(key(a)).localeCompare(String(key(b)),"ja"));
    return rows; }
  function furigana(text){ if(!vocabDict)return esc(text); let out="",i=0;
    while(i<text.length){ let hit=null;
      for(const v of vocabDict){ if(v[0][0]===text[i]&&text.startsWith(v[0],i)&&v[0]!==v[1]){hit=v;break;} }
      if(hit){ out+=`<ruby>${esc(hit[0])}<rt>${esc(hit[1])}</rt></ruby>`; i+=hit[0].length; }
      else{ out+=esc(text[i]); i++; } }
    return out; }
  function render(){ const rows=filtered(),pages=Math.max(1,Math.ceil(rows.length/PAGE));
    state.page=Math.min(state.page,pages);
    const slice=rows.slice((state.page-1)*PAGE,state.page*PAGE),m=learned();
    $("#listCount").textContent=`${rows.length.toLocaleString()} items · page ${state.page} of ${pages}`;
    let html="";
    if(cat==="vocab") html=`<table><thead><tr><th>✓</th><th>Japanese</th><th>Hiragana</th><th>Romaji</th><th>English meaning</th><th>Example</th></tr></thead><tbody>${
      slice.map(({item:v})=>`<tr class="${m[vid(lv,v)]?"learned":""}"><td>${checkbox(vid(lv,v))}</td><td class="w">${esc(v[0])}</td><td class="rd">${esc(v[1])}</td><td class="rom">${esc(v[2])}</td><td>${esc(v[3])} <span class="pos">${esc(v[4])}</span></td><td>${v[5]?`<div class="ex">${esc(v[5])}</div><div class="exEn">${esc(v[6])}</div>`:""}</td></tr>`).join("")}</tbody></table>`;
    else if(cat==="kanji") html=`<table><thead><tr><th>✓</th><th>Kanji</th><th>Meaning</th><th>Onyomi</th><th>Kunyomi</th><th>Example words</th></tr></thead><tbody>${
      slice.map(({item:k})=>`<tr class="${m[kid(lv,k)]?"learned":""}"><td>${checkbox(kid(lv,k))}</td><td><button class="kanjiBig" data-kanji="${esc(k[0])}">${esc(k[0])}</button></td><td>${esc(k[3])}</td><td class="rd">${esc(k[1]||"—")}</td><td class="rd">${esc(k[2]||"—")}</td><td>${k[6].slice(0,3).map(c=>`${esc(c[0])}（${esc(c[1])}）`).join("、")}</td></tr>`).join("")}</tbody></table>`;
    else html=slice.map(({item:g})=>`<details class="gram ${m[gid(g)]?"learned":""}" id="g-${esc(g.id)}"><summary>${checkbox(gid(g))} <strong>${esc(g.title)}</strong> ${g.meaning?`<span class="mean">— ${esc(g.meaning)}</span>`:""}</summary>
      <div class="gramBody"><p><span class="form">${esc(g.form)}</span> <span class="pos">${esc(g.category)}</span></p><p>${esc(g.explanation)}</p>
      ${g.examples.map(e=>`<p class="ex">${furigana(e.t)}<br><span class="exEn">${esc(e.en)}</span></p>`).join("")}</div></details>`).join("");
    $("#listBody").innerHTML=html||`<p class="count">No items match.</p>`;
    $("#pager").innerHTML=pages>1?`<button class="ghost" id="prevPg" ${state.page<=1?"disabled":""}>← Previous</button><span>Page ${state.page} / ${pages}</span><button class="ghost" id="nextPg" ${state.page>=pages?"disabled":""}>Next →</button>`:"";
    const prev=$("#prevPg"),next=$("#nextPg");
    if(prev)prev.onclick=()=>{state.page--;render();scrollTo(0,0)};
    if(next)next.onclick=()=>{state.page++;render();scrollTo(0,0)};
    document.querySelectorAll(".kanjiBig").forEach(b=>b.onclick=()=>kanjiDetail(lv,data.find(k=>k[0]===b.dataset.kanji)));
  }
  $("#listSearch").value=state.q;
  $("#listSearch").addEventListener("input",e=>{state.q=e.target.value.trim();state.page=1;render()});
  $("#sortSel").onchange=e=>{state.sort=e.target.value;state.page=1;render()};
  $("#learnSel").onchange=e=>{state.learn=e.target.value;state.page=1;render()};
  render();
  if(query){ const det=document.querySelector("details.gram"); if(det&&cat==="grammar"){det.open=true;} }
}
async function kanjiDetail(lv,k){ if(!k)return; const strokes=await load(lv+"-strokes").catch(()=>({}));
  const paths=strokes[k[0]]||[];
  $("#modalBody").innerHTML=`<div class="bigKanji">${esc(k[0])}</div>
  <p style="text-align:center"><span class="tag">${lv}</span> ${k[4]} strokes ${k[5].length?`· components: ${esc(k[5].join(" "))}`:""}</p>
  <p><strong>Meaning:</strong> ${esc(k[3])}<br><strong>Onyomi:</strong> ${esc(k[1]||"—")}<br><strong>Kunyomi:</strong> ${esc(k[2]||"—")}</p>
  ${paths.length?`<svg class="strokeSvg" width="180" height="180" viewBox="0 0 109 109">${paths.map((d,i)=>`<path d="${esc(d)}" pathLength="100" style="stroke-dasharray:100;stroke-dashoffset:100;animation:draw .6s ${i*0.55}s forwards"/>`).join("")}</svg>
  <style>@keyframes draw{to{stroke-dashoffset:0}}</style><p class="count" style="text-align:center">Stroke order (KanjiVG)</p>`:""}
  <h3>Example words</h3><table><tbody>${k[6].map(c=>`<tr><td class="w">${esc(c[0])}</td><td class="rd">${esc(c[1])}</td><td>${esc(c[2])}</td></tr>`).join("")}</tbody></table>
  ${k[7][0]?`<p class="ex">${esc(k[7][0])}<br><span class="exEn">${esc(k[7][1])}</span></p>`:""}
  ${k[8].length?`<p><strong>Often confused with:</strong> ${esc(k[8].join(" "))}</p>`:""}
  <p>${checkbox(kid(lv,k))} Mark as learned</p>`;
  $("#modal").hidden=false; }
$("#modalClose").onclick=()=>$("#modal").hidden=true;
$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")$("#modal").hidden=true});
async function searchPage(q,lv,cat){ nav(lv||""); const idx=await load("search-index"); const needle=(q||"").toLowerCase();
  const match=a=>a.join(" ").toLowerCase().includes(needle);
  const groups=[];
  if(!cat||cat==="vocab"){ const r=idx.vocab.filter(v=>(!lv||v[4]===lv)&&match(v)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Vocabulary (${r.length}${r.length===200?"+, first 200":""})</h3><table><tbody>${r.map(v=>`<tr><td><span class="tag">${v[4]}</span></td><td class="w">${esc(v[0])}</td><td class="rd">${esc(v[1])}</td><td class="rom">${esc(v[2])}</td><td>${esc(v[3])}</td><td><a href="#/${v[4]}/vocab?q=${encodeURIComponent(v[0])}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  if(!cat||cat==="kanji"){ const r=idx.kanji.filter(k=>(!lv||k[4]===lv)&&match(k)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Kanji (${r.length})</h3><table><tbody>${r.map(k=>`<tr><td><span class="tag">${k[4]}</span></td><td class="w">${esc(k[0])}</td><td>${esc(k[1])}</td><td class="rd">${esc(k[2])}</td><td class="rd">${esc(k[3])}</td><td><a href="#/${k[4]}/kanji?q=${encodeURIComponent(k[0])}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  if(!cat||cat==="grammar"){ const r=idx.grammar.filter(g=>(!lv||g[3]===lv)&&match(g)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Grammar (${r.length})</h3><table><tbody>${r.map(g=>`<tr><td><span class="tag">${g[3]}</span></td><td><strong>${esc(g[0])}</strong></td><td>${esc(g[1])}</td><td>${esc(g[2])}</td><td><a href="#/${g[3]}/grammar?q=${encodeURIComponent(g[0].split(/[（(]/)[0].trim())}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  $("#app").innerHTML=`<h1>Search: “${esc(q)}”</h1>${needle?groups.join(""):'<p class="count">Type a word, kanji, reading, English meaning or grammar pattern above.</p>'}`;
}
function sourcesPage(){ nav(""); $("#app").innerHTML=`<h1>Sources &amp; attribution</h1>
<p>JLPT does not publish a complete official vocabulary, kanji or grammar list. The level lists on this site are <strong>community estimates</strong> for study, clearly labelled as such.</p>
<table><thead><tr><th>Source</th><th>Licence</th><th>Used for</th></tr></thead><tbody>
<tr><td><a href="https://www.edrdg.org/jmdict/j_jmdict.html">JMdict</a> (EDRDG)</td><td>CC BY-SA 4.0</td><td>Vocabulary headwords, hiragana readings, English meanings. JLPT level tags are curated estimates (Waller/tanos lists, CC BY, via open-anki-jlpt-decks, MIT).</td></tr>
<tr><td><a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC2</a> + KRADFILE (EDRDG)</td><td>CC BY-SA 4.0 / 3.0</td><td>Kanji meanings, onyomi/kunyomi, stroke counts, components. Kanji level pathway is a curated estimate.</td></tr>
<tr><td><a href="https://tatoeba.org/">Tatoeba</a></td><td>CC BY 2.0 FR (per sentence)</td><td>Real example sentences with English translations, where a matching sentence exists.</td></tr>
<tr><td><a href="https://kanjivg.tagaini.net/">KanjiVG</a></td><td>CC BY-SA 3.0</td><td>Kanji stroke-order paths shown in the kanji detail view.</td></tr>
<tr><td>Grammar lessons (original project content)</td><td>CC BY 4.0</td><td>Grammar patterns, formations, explanations and first examples. AI-assisted, <strong>not human-reviewed</strong> — check nuance with a teacher or native speaker for high-stakes use.</td></tr>
<tr><td><a href="https://github.com/evanclan/OpenJLPT">OpenJLPT</a></td><td>—</td><td>Documented as a possible source, <strong>not imported</strong> in this version (provenance/licence not yet verified in our dataset pipeline).</td></tr>
</tbody></table>
<p>Romaji is generated from the hiragana reading (Hepburn). Furigana on grammar examples is matched from JMdict vocabulary readings and is partial.</p>
<h2>Coverage</h2><p id="cov">Loading counts…</p>`;
 load("counts").then(c=>{counts=c;$("#cov").innerHTML=LEVELS.map(lv=>`${lv}: ${c[lv].vocab.toLocaleString()} vocabulary (${c[lv].vocabExample.toLocaleString()} with example sentences), ${c[lv].kanji.toLocaleString()} kanji (${c[lv].kanjiStroke.toLocaleString()} with stroke order), ${c[lv].grammar} grammar points.`).join("<br>")});
}
function router(){ const h=location.hash.replace(/^#\/?/,""); const [path,qs]=h.split("?");
  const parts=path.split("/").filter(Boolean); const params=new URLSearchParams(qs||"");
  window.scrollTo(0,0);
  if(parts.length===0)return home();
  if(parts[0]==="sources")return sourcesPage();
  if(parts[0]==="search")return searchPage(params.get("q")||"",params.get("lv")||"",params.get("cat")||"");
  if(LEVELS.includes(parts[0]))return levelPage(parts[0],CATS.some(c=>c[0]===parts[1])?parts[1]:"vocab",1,params.get("q")||"");
  return home(); }
window.addEventListener("hashchange",router);
$("#searchLevel").innerHTML='<option value="">All levels</option>'+LEVELS.map(l=>`<option>${l}</option>`).join("");
function doSearch(){ const q=$("#globalSearch").value.trim();
  location.hash=`#/search?q=${encodeURIComponent(q)}&lv=${$("#searchLevel").value}&cat=${$("#searchCat").value}`; if(location.hash.includes("search"))router(); }
$("#searchBtn").onclick=doSearch;
$("#globalSearch").addEventListener("keydown",e=>{if(e.key==="Enter")doSearch()});
$("#resetBtn").onclick=()=>{ if(confirm("Reset all learned checkboxes? This cannot be undone.")){localStorage.removeItem(LS);router();} };
$("#exportBtn").onclick=()=>{ const blob=new Blob([JSON.stringify({app:"jlpt-japanese-study",learned:learned()},null,1)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="jlpt-study-progress.json";a.click(); };
$("#importFile").addEventListener("change",e=>{ const f=e.target.files[0]; if(!f)return;
  f.text().then(t=>{ const d=JSON.parse(t); const m=d.learned||d; localStorage.setItem(LS,JSON.stringify(m)); alert("Progress imported."); router(); })
  .catch(()=>alert("Could not import that file.")); });
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
router();
