"use strict";
const LEVELS=["N5","N4","N3","N2","N1"];
const LVJP={N5:"初級・入門",N4:"初級",N3:"中級",N2:"中上級",N1:"上級"};
const CATS=[["vocab","Vocabulary"],["kanji","Kanji"],["grammar","Grammar"]];
const PAGE=100, LS="jlpt-simple-learned-v1";
const cache={}; let counts=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(name){ if(!cache[name]) cache[name]=fetch("data/"+name+".json").then(r=>{if(!r.ok)throw new Error(name);return r.json()}); return cache[name]; }
// OpenJLPT (CC BY-SA 4.0) — loaded at runtime from its public repo, not bundled.
// Paths verified from repo README + Sachin's reference file: data/json/{vocab,kanji,grammar}/n{5..1}.json
const OPENJLPT_BASES=["https://cdn.jsdelivr.net/gh/evanclan/OpenJLPT@main/data/json",
  "https://raw.githubusercontent.com/evanclan/OpenJLPT/main/data/json"];
const ojCache={};
async function loadOpenJLPT(cat,lv){
  const key=cat+"/"+lv.toLowerCase();
  if(ojCache[key])return ojCache[key];
  let lastErr;
  for(const base of OPENJLPT_BASES){
    try{
      const ctl=new AbortController(); const t=setTimeout(()=>ctl.abort(),8000);
      const r=await fetch(base+"/"+key+".json",{cache:"force-cache",signal:ctl.signal}); clearTimeout(t);
      if(!r.ok)throw new Error("HTTP "+r.status);
      const data=await r.json(); if(!Array.isArray(data))throw new Error("Unexpected OpenJLPT format");
      ojCache[key]=data; return data;
    }catch(e){ lastErr=e; }
  }
  throw lastErr||new Error("OpenJLPT unavailable");
}
function ojFurigana(src){ if(!src)return "";
  return String(src).split(/(\{[^{}]+\|[^{}]+\})/g).map(part=>{
    const m=part.match(/^\{([^|]+)\|([^}]+)\}$/);
    return m?`<ruby>${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>`:esc(part); }).join(""); }
function mapOpenJLPT(cat,lv,items,local){
  const out=[];
  if(cat==="vocab"){
    const seen=new Set(local.map(v=>v[0]+"|"+v[1]));
    for(const it of items){ const k=it.word+"|"+it.reading; if(seen.has(k))continue; seen.add(k);
      const ex=(it.examples||[])[0]||{};
      const row=[it.word,it.reading||it.word,it.romaji||"",(it.meanings||[]).join("; "),(it.pos||[]).join(", "),ex.ja||"",ex.en||"","OpenJLPT"];
      row._set="openjlpt"; row._oid="openjlpt-vocab-"+lv+"-"+(it.id||k); row._examples=it.examples||[];
      row._other=[...(it.other_forms||[]),...(it.other_readings||[])].join("、"); out.push(row); }
  }else if(cat==="kanji"){
    const seen=new Set(local.map(k=>k[0]));
    for(const it of items){ if(seen.has(it.character))continue; seen.add(it.character);
      const row=[it.character,(it.onyomi||[]).join("、"),(it.kunyomi||[]).join("、"),(it.meanings||[]).join("; "),
        it.strokes||0,it.radical?[it.radical]:[],(it.words||[]).slice(0,6).map(w=>[w,"",""]),["",""],[],it.grade||null,it.freq||null];
      row._set="openjlpt"; row._oid="openjlpt-kanji-"+lv+"-"+it.character;
      row._nanori=(it.nanori||[]).join("、"); row._supp=!!it.supplementary; out.push(row); }
  }else{
    const norm=t=>String(t).replace(/[〜~\s]/g,"").split(/[（(]/)[0];
    const seen=new Set(local.map(g=>norm(g.title)));
    for(const it of items){ if(seen.has(norm(it.pattern)))continue; seen.add(norm(it.pattern));
      out.push({id:"openjlpt-grammar-"+lv+"-"+it.id,title:it.pattern,meaning:it.meaning||"",
        category:(it.tags||[]).join(", "),form:it.formation||"",explanation:it.notes||"",
        examples:(it.examples||[]).map(e=>({t:e.ja,en:e.en,furigana:e.furigana,src:"OpenJLPT"})),
        errors:[],_set:"openjlpt"}); }
  }
  return out;
}
function learned(){ try{return JSON.parse(localStorage.getItem(LS)||"{}")}catch(e){return{}} }
function setLearned(id,on){ const m=learned(); if(on)m[id]=1; else delete m[id]; localStorage.setItem(LS,JSON.stringify(m)); }
const vid=(lv,v)=>lv+"-v-"+v[0]+"|"+v[1], kid=(lv,k)=>lv+"-k-"+k[0], gid=g=>g.id;
function progressFor(lv,cat,total){ const m=learned(),pre=lv+"-"+cat[0]+"-"; let n=0;
  for(const id in m){ if(id.startsWith("openjlpt-"+cat+"-"+lv+"-"))n++;
    else if(cat==="grammar"){ if(id.startsWith("ja-g-"+lv.toLowerCase()+"-"))n++; }
    else if(id.startsWith(pre))n++; }
  return {n,total,pct:total?Math.round(n/total*100):0}; }
const LS_HIDE="jlpt-hide-meanings-v1";
function hideMeanings(){ try{ const v=localStorage.getItem(LS_HIDE); return v===null?true:v==="1"; }catch(e){ return true; } }
function setHideMeanings(on){ try{ localStorage.setItem(LS_HIDE,on?"1":"0"); }catch(e){} }
function checkbox(id){ return `<input type="checkbox" class="learn" data-id="${esc(id)}" ${learned()[id]?"checked":""} aria-label="Mark as learned">`; }
document.addEventListener("change",e=>{ if(e.target.classList.contains("learn")){ setLearned(e.target.dataset.id,e.target.checked);
  const tr=e.target.closest("tr,.gram"); if(tr)tr.classList.toggle("learned",e.target.checked); updateProgressLine(); }});
function updateProgressLine(){ const el=$("#progLine"); if(el&&el.dataset.lv){ const p=progressFor(el.dataset.lv,el.dataset.cat,+el.dataset.total);
  el.textContent=`Learned ${p.n} / ${p.total} (${p.pct}%)`; } }
function nav(active){ $("#levelNav").innerHTML=LEVELS.map(l=>`<a href="#/${l}/vocab" class="${l===active?"on":""}">${l}</a>`).join("")+`<a href="#/game" class="gameNav ${active==="game"?"on":""}">🎮 Game</a>`; }
async function home(){ nav(""); counts=counts||await load("counts"); const m=learned();
  const cards=LEVELS.map(lv=>{ const c=counts[lv], tot=c.vocab+c.kanji+c.grammar;
    const done=["vocab","kanji","grammar"].reduce((a,cat)=>a+progressFor(lv,cat,c[cat]).n,0);
    return `<a class="levelCard" href="#/${lv}/vocab"><div class="lv">${lv}</div><div class="jp">${LVJP[lv]}</div>
    <ul><li>Vocabulary: ${c.vocab.toLocaleString()} <span class="count">(${c.vocabCore.toLocaleString()} core + ${c.vocabExt.toLocaleString()} extended)</span></li><li>Kanji: ${c.kanji.toLocaleString()} <span class="count">(${c.kanjiCore.toLocaleString()} core + ${c.kanjiExt.toLocaleString()} extended)</span></li><li>Grammar: ${c.grammar}</li></ul>
    <div class="bar"><i style="width:${tot?done/tot*100:0}%"></i></div><p class="count">Learned ${done.toLocaleString()} / ${tot.toLocaleString()}</p></a>`}).join("");
  const totAll=LEVELS.reduce((a,lv)=>a+counts[lv].vocab+counts[lv].kanji+counts[lv].grammar,0);
  const sum=k=>LEVELS.reduce((a,lv)=>a+counts[lv][k],0);
  $("#app").innerHTML=`<div class="hero"><div><div class="eyebrow">Your Japanese study companion</div><h1>Learn Japanese<br>step by step.</h1></div><div class="heroJp" aria-hidden="true">日本語</div></div>
  <h2 style="margin-top:0">JLPT Japanese Study Lists</h2>
  <p class="sub">Simple, organised lists for JLPT N5, N4, N3, N2 and N1. Open a level, study its vocabulary, kanji and grammar, tick the checkbox when you have learned an item, then move to the next level. Lists start in <strong>Hide meanings</strong> study mode — only the word/kanji/pattern shows; tap it to reveal the meaning. Total: <strong>${totAll.toLocaleString()} items</strong> (${sum("vocab").toLocaleString()} vocabulary · ${sum("kanji").toLocaleString()} kanji · ${sum("grammar")} grammar). Each list has a <strong>Core</strong> set (curated JLPT estimate — study these first) and an <strong>Extended</strong> set (more real dictionary words/kanji, level estimated by frequency and kanji difficulty).</p>
  <a class="gameBanner" href="#/game"><span class="gameBannerIcon">🎮</span><span><strong>Game Mode — guess kanji &amp; vocab!</strong><br><span class="count">Single player or two players pass-and-play with a friend · N5–N1</span></span><span class="gameBannerGo">Play →</span></a>
  <div class="levels">${cards}</div>
  <div class="note"><strong>Honest coverage note.</strong> JLPT does not publish a complete official list, so these are community-estimate study lists, not official JLPT lists. Vocabulary and kanji readings/meanings come from JMdict / KANJIDIC2 (EDRDG). Example sentences are real Tatoeba sentences where available (shown per level on each list). Extended vocabulary is real JMdict “common” entries not in the core lists, assigned to a level by frequency band and hardest-kanji difficulty — an estimate, so a few may feel easier or harder than their level. Extended kanji are the remaining jōyō/jinmeiyō/hyōgai kanji from KANJIDIC2 (core already covers almost all jōyō, so lower levels add only a few; N1 adds a large reference set). Grammar explanations are original project content, AI-assisted and not human-reviewed; no extra grammar patterns were invented. See <a href="#/sources">Sources &amp; attribution</a>.</div>
  <div class="note" style="margin-top:12px"><strong>OpenJLPT included.</strong> Each list also loads <a href="https://github.com/evanclan/OpenJLPT" target="_blank" rel="noopener">OpenJLPT</a> (CC BY-SA 4.0) live from its public repository via jsDelivr (raw GitHub fallback) — 7,811 words · 2,383 kanji · 526 grammar points upstream; items already in Core/Extended are de-duplicated, the rest appear with an <span class="badge openjlpt">OpenJLPT</span> badge. If you are offline, local Core/Extended lists still work.</div>`;
}
function controlsHTML(cat){ const sorts=cat==="vocab"?`<option value="study">Study order</option><option value="romaji">Romaji A–Z</option><option value="reading">Hiragana order</option><option value="english">English A–Z</option>`
  :cat==="kanji"?`<option value="study">Study order</option><option value="english">Meaning A–Z</option>`:`<option value="study">Study order</option><option value="title">Pattern A–Z</option>`;
  return `<div class="controls"><input type="search" id="listSearch" placeholder="Search in this list…" aria-label="Search in this list">
  <select id="sortSel" aria-label="Sort">${sorts}</select>
  <select id="learnSel" aria-label="Learned filter"><option value="">All items</option><option value="no">Not learned yet</option><option value="yes">Learned</option></select>
  <select id="setSel" aria-label="Source filter"><option value="">All sources</option><option value="core">Core only</option>${cat!=="grammar"?`<option value="ext">Extended only</option>`:""}<option value="openjlpt">OpenJLPT only</option></select>
  <button type="button" class="ghost" id="hideToggle" aria-pressed="true"></button>
  <button type="button" class="ghost" id="showAllBtn">Show all</button>
  <button type="button" class="ghost" id="hideAllBtn">Hide all</button>
  <span class="count" id="listCount"></span></div>
  <p class="count" id="hideHint"></p><div id="listBody"></div><div class="pager" id="pager"></div>`; }
async function levelPage(lv,cat,page,query){ nav(lv); counts=counts||await load("counts"); const c=counts[lv];
  $("#app").innerHTML=`<p class="loading">Loading ${lv} ${cat}…</p>`;
  const coreData=await load(lv+"-"+cat); coreData.forEach(i=>i._set="core");
  let data=coreData;
  if(cat!=="grammar"){ const extData=await load(lv+"-"+cat+"-ext").catch(()=>[]); extData.forEach(i=>i._set="ext"); data=coreData.concat(extData); }
  let ojNote="";
  try{ const oj=mapOpenJLPT(cat,lv,await loadOpenJLPT(cat,lv),data); data=data.concat(oj);
    ojNote=`<p class="count">Plus <strong>${oj.length.toLocaleString()}</strong> OpenJLPT items not already in the lists above (badge: <span class="badge openjlpt">OpenJLPT</span>).</p>`;
  }catch(e){ ojNote=`<p class="count">OpenJLPT could not be loaded (offline?) — showing local Core/Extended lists only.</p>`; }
  const total=data.length;
  const p=progressFor(lv,cat,total);
  $("#app").innerHTML=`<h1>JLPT ${lv} <span class="count" style="font-size:1rem">${LVJP[lv]}</span></h1>
  <div class="tabs">${CATS.map(([k,label])=>`<a href="#/${lv}/${k}" class="${k===cat?"on":""}">${label} (${c[k].toLocaleString()})</a>`).join("")}</div>
  <p class="count" id="progLine" data-lv="${lv}" data-cat="${cat}" data-total="${total}">Learned ${p.n} / ${p.total} (${p.pct}%)</p>
  ${ojNote}
  ${cat==="vocab"?`<p class="count">${c.vocabCore.toLocaleString()} core + ${c.vocabExt.toLocaleString()} extended words. Example sentences for ${c.vocabExample.toLocaleString()} of ${c.vocab.toLocaleString()} (Tatoeba).</p>`:""}
  ${cat==="kanji"?`<p class="count">${c.kanjiCore.toLocaleString()} core + ${c.kanjiExt.toLocaleString()} extended kanji. Tap a kanji for readings, example words and stroke order.</p>`:""}
  ${cat==="grammar"?`<p class="count">${c.grammar} grammar points, each with formation, explanation, examples and common mistakes. ${c.grammarTatoeba} also have a real Tatoeba example sentence.</p>`:""}
  ${controlsHTML(cat)}`;
  let vocabDict=null;
  if(cat==="grammar"){ const v=await load(lv+"-vocab"); vocabDict=v.filter(x=>x[0].length>=2).sort((a,b)=>b[0].length-a[0].length); }
  let state={page:page||1,q:query||"",sort:"study",learn:"",set:"",hide:hideMeanings(),open:new Set()};
  const idOf=item=>item._oid||(cat==="vocab"?vid(lv,item):cat==="kanji"?kid(lv,item):gid(item));
  const hay=item=>cat==="vocab"?item.join(" ").toLowerCase():cat==="kanji"?[item[0],item[1],item[2],item[3]].join(" ").toLowerCase():(item.title+" "+item.meaning+" "+item.form+" "+item.explanation).toLowerCase();
  function filtered(){ let rows=data.map((item,i)=>({item,i}));
    if(state.q){ const q=state.q.toLowerCase(); rows=rows.filter(r=>hay(r.item).includes(q)); }
    if(state.learn){ const m=learned(); rows=rows.filter(r=>state.learn==="yes"?!!m[idOf(r.item)]:!m[idOf(r.item)]); }
    if(state.set)rows=rows.filter(r=>r.item._set===state.set);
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
    if(cat==="vocab") html=`<table><thead><tr><th>✓</th><th>Japanese</th>${state.hide?`<th>Meaning</th>`:`<th>Hiragana</th><th>Romaji</th><th>English meaning</th><th>Example</th>`}</tr></thead><tbody>${
      slice.map(({item:v})=>{ const id=vid(lv,v), shown=!state.hide||state.open.has(id);
        const term=`<td class="w">${esc(v[0])} <span class="badge ${v._set}">${v._set==="core"?"Core":v._set==="ext"?"Ext":"OpenJLPT"}</span></td>`;
        if(!shown) return `<tr class="studyRow ${m[id]?"learned":""}" data-id="${esc(id)}"><td>${checkbox(id)}</td>${term}<td><button type="button" class="ghost showBtn" data-show="${esc(id)}">👁 Show</button></td></tr>`;
        const detail=`<div class="detail"><span class="rd">${esc(v[1])}</span> <span class="rom">${esc(v[2])}</span><br><strong>${esc(v[3])}</strong> <span class="pos">${esc(v[4])}${v[7]?" · "+esc(v[7].replaceAll("domain:","")):""}</span>${v[5]?`<div class="ex">${v._examples&&v._examples[0]&&v._examples[0].furigana?ojFurigana(v._examples[0].furigana):esc(v[5])}</div><div class="exEn">${esc(v[6])}</div>`:""}${v._other?`<div class="pos">Also: ${esc(v._other)}</div>`:""}</div>`;
        return state.hide
          ?`<tr class="studyRow ${m[id]?"learned":""}" data-id="${esc(id)}"><td>${checkbox(id)}</td>${term}<td>${detail}<button type="button" class="ghost hideBtn" data-hide="${esc(id)}">Hide</button></td></tr>`
          :`<tr class="${m[id]?"learned":""}"><td>${checkbox(id)}</td>${term}<td class="rd">${esc(v[1])}</td><td class="rom">${esc(v[2])}</td><td>${esc(v[3])} <span class="pos">${esc(v[4])}${v[7]?" · "+esc(v[7].replaceAll("domain:","")):""}</span></td><td>${v[5]?`<div class="ex">${v._examples&&v._examples[0]&&v._examples[0].furigana?ojFurigana(v._examples[0].furigana):esc(v[5])}</div><div class="exEn">${esc(v[6])}</div>`:""}${v._other?`<div class="pos">Also: ${esc(v._other)}</div>`:""}</td></tr>`; }).join("")}</tbody></table>`;
    else if(cat==="kanji") html=`<table><thead><tr><th>✓</th><th>Kanji</th>${state.hide?`<th>Meaning</th>`:`<th>Meaning</th><th>Onyomi</th><th>Kunyomi</th><th>Example words</th>`}</tr></thead><tbody>${
      slice.map(({item:k})=>{ const id=kid(lv,k), shown=!state.hide||state.open.has(id);
        const term=`<td><button class="kanjiBig" data-kanji="${esc(k[0])}" data-set="${k._set}" data-id="${esc(id)}">${esc(k[0])}</button> <span class="badge ${k._set}">${k._set==="core"?"Core":k._set==="ext"?"Ext":"OpenJLPT"}</span></td>`;
        if(!shown) return `<tr class="studyRow ${m[id]?"learned":""}" data-id="${esc(id)}"><td>${checkbox(id)}</td>${term}<td><button type="button" class="ghost showBtn" data-show="${esc(id)}">👁 Show</button></td></tr>`;
        const detail=`<div class="detail"><strong>${esc(k[3])}</strong><br><span class="pos">Onyomi</span> <span class="rd">${esc(k[1]||"—")}</span> · <span class="pos">Kunyomi</span> <span class="rd">${esc(k[2]||"—")}</span>${k[6].length?`<br>${k[6].slice(0,3).map(c=>c[1]?`${esc(c[0])}（${esc(c[1])}）`:esc(c[0])).join("、")}`:""}</div>`;
        return state.hide
          ?`<tr class="studyRow ${m[id]?"learned":""}" data-id="${esc(id)}"><td>${checkbox(id)}</td>${term}<td>${detail}<button type="button" class="ghost strokeBtn" data-kanji="${esc(k[0])}" data-set="${k._set}">Stroke order</button> <button type="button" class="ghost hideBtn" data-hide="${esc(id)}">Hide</button></td></tr>`
          :`<tr class="${m[id]?"learned":""}"><td>${checkbox(id)}</td>${term}<td>${esc(k[3])}</td><td class="rd">${esc(k[1]||"—")}</td><td class="rd">${esc(k[2]||"—")}</td><td>${k[6].slice(0,3).map(c=>c[1]?`${esc(c[0])}（${esc(c[1])}）`:esc(c[0])).join("、")}</td></tr>`; }).join("")}</tbody></table>`;
    else html=slice.map(({item:g})=>`<details class="gram ${m[gid(g)]?"learned":""}" id="g-${esc(g.id)}" data-id="${esc(gid(g))}" ${state.open.has(gid(g))?"open":""}><summary>${checkbox(gid(g))} <strong>${esc(g.title)}</strong> <span class="badge ${g._set}">${g._set==="openjlpt"?"OpenJLPT":"Core"}</span> ${state.hide?`<span class="mean showLbl">${state.open.has(gid(g))?"Hide":"👁 Show"}</span>`:g.meaning?`<span class="mean">— ${esc(g.meaning)}</span>`:""}</summary>
      <div class="gramBody">${state.hide&&g.meaning?`<p><strong>${esc(g.meaning)}</strong></p>`:""}<p><span class="form">${esc(g.form)}</span> <span class="pos">${esc(g.category)}</span></p><p>${esc(g.explanation)}</p>
      ${g.examples.map(e=>`<p class="ex">${e.furigana?ojFurigana(e.furigana):furigana(e.t)}${e.src?` <span class="pos">(${esc(e.src)})</span>`:""}<br><span class="exEn">${esc(e.en)}</span></p>`).join("")}
      ${g.errors&&g.errors.length?`<p class="errors"><strong>Common mistakes:</strong> ${g.errors.map(esc).join(" ")}</p>`:""}</div></details>`).join("");
    $("#listBody").innerHTML=html||`<p class="count">No items match.</p>`;
    $("#pager").innerHTML=pages>1?`<button class="ghost" id="prevPg" ${state.page<=1?"disabled":""}>← Previous</button><span>Page ${state.page} / ${pages}</span><button class="ghost" id="nextPg" ${state.page>=pages?"disabled":""}>Next →</button>`:"";
    const prev=$("#prevPg"),next=$("#nextPg");
    if(prev)prev.onclick=()=>{state.page--;render();scrollTo(0,0)};
    if(next)next.onclick=()=>{state.page++;render();scrollTo(0,0)};
    document.querySelectorAll(".kanjiBig").forEach(b=>b.onclick=e=>{ e.stopPropagation();
      if(state.hide){ toggleOpen(b.dataset.id); }
      else kanjiDetail(lv,data.find(k=>k[0]===b.dataset.kanji&&k._set===b.dataset.set)); });
    document.querySelectorAll(".strokeBtn").forEach(b=>b.onclick=e=>{ e.stopPropagation();
      kanjiDetail(lv,data.find(k=>k[0]===b.dataset.kanji&&k._set===b.dataset.set)); });
    document.querySelectorAll("[data-show]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); state.open.add(b.dataset.show); render(); });
    document.querySelectorAll("[data-hide]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); state.open.delete(b.dataset.hide); render(); });
    document.querySelectorAll("tr.studyRow").forEach(tr=>tr.onclick=e=>{
      if(e.target.closest("input,button,a"))return; toggleOpen(tr.dataset.id); });
    document.querySelectorAll("details.gram").forEach(d=>{
      const sum=d.querySelector("summary");
      if(sum)sum.addEventListener("click",e=>{ if(e.target.closest("input")){ const was=d.open;
        // let the checkbox toggle, but undo the details open/close it triggers
        setTimeout(()=>{ d.open=was; if(was)state.open.add(d.dataset.id); else state.open.delete(d.dataset.id); },0); } });
      d.addEventListener("toggle",()=>{ if(d.open)state.open.add(d.dataset.id); else state.open.delete(d.dataset.id);
        const lbl=d.querySelector(".showLbl"); if(lbl)lbl.textContent=d.open?"Hide":"👁 Show"; }); });
    syncHideUI(slice);
  }
  function toggleOpen(id){ if(!id)return; if(state.open.has(id))state.open.delete(id); else state.open.add(id); render(); }
  function syncHideUI(slice){
    const t=$("#hideToggle"),hint=$("#hideHint"); if(!t)return;
    t.textContent=state.hide?"🙈 Hide meanings: ON":"👁 Hide meanings: OFF";
    t.setAttribute("aria-pressed",state.hide?"true":"false");
    if(hint)hint.textContent=state.hide
      ?"Study mode: only the word / kanji / pattern is shown. Think first, then tap it (or Show) to reveal reading, meaning and examples. Search still finds hidden meanings."
      :"Meanings are shown. Turn Hide meanings ON to test yourself first.";
    const showAll=$("#showAllBtn"),hideAll=$("#hideAllBtn");
    if(showAll)showAll.onclick=()=>{ if(!state.hide){state.hide=true;setHideMeanings(true);}
      (slice||[]).forEach(({item})=>state.open.add(cat==="vocab"?vid(lv,item):cat==="kanji"?kid(lv,item):gid(item))); render(); };
    if(hideAll)hideAll.onclick=()=>{ state.open.clear(); render(); };
    t.onclick=()=>{ state.hide=!state.hide; setHideMeanings(state.hide); if(!state.hide)state.open.clear(); render(); };
  }
  $("#listSearch").value=state.q;
  $("#listSearch").addEventListener("input",e=>{state.q=e.target.value.trim();state.page=1;render()});
  $("#sortSel").onchange=e=>{state.sort=e.target.value;state.page=1;render()};
  $("#learnSel").onchange=e=>{state.learn=e.target.value;state.page=1;render()};
  const setSel=$("#setSel"); if(setSel)setSel.onchange=e=>{state.set=e.target.value;state.page=1;render()};
  render();
  if(query){ const det=document.querySelector("details.gram"); if(det&&cat==="grammar"){det.open=true; state.open.add(det.dataset.id);} }
}
async function kanjiDetail(lv,k){ if(!k)return;
  const strokeFile=k._set==="ext"?(lv==="N1"?"N1-strokes-ext-"+(k[0].codePointAt(0)%8):lv+"-strokes-ext"):lv+"-strokes";
  // OpenJLPT kanji: try local stroke files for the character (core/extended sets cover most)
  let strokes=await load(strokeFile).catch(()=>({}));
  if(k._set==="openjlpt"&&!strokes[k[0]]){ const alt=await load(lv+"-strokes-ext").catch(()=>null)||await load("N1-strokes-ext-"+(k[0].codePointAt(0)%8)).catch(()=>({})); strokes=alt; }
  const paths=strokes[k[0]]||[];
  $("#modalBody").innerHTML=`<div class="bigKanji">${esc(k[0])}</div>
  <p style="text-align:center"><span class="tag">${lv}</span> <span class="badge ${k._set}">${k._set==="core"?"Core":k._set==="ext"?"Extended":"OpenJLPT"}</span>${k._supp?' <span class="pos">supplementary jōyō</span>':""} ${k[4]} strokes${k[9]?` · school grade ${k[9]}`:""}${k[10]?` · frequency rank ${k[10]}`:""} ${k[5].length?`· components: ${esc(k[5].join(" "))}`:""}</p>
  <p><strong>Meaning:</strong> ${esc(k[3])}<br><strong>Onyomi:</strong> ${esc(k[1]||"—")}<br><strong>Kunyomi:</strong> ${esc(k[2]||"—")}</p>
  ${paths.length?`<svg class="strokeSvg" width="180" height="180" viewBox="0 0 109 109">${paths.map((d,i)=>`<path d="${esc(d)}" pathLength="100" style="stroke-dasharray:100;stroke-dashoffset:100;animation:draw .6s ${i*0.55}s forwards"/>`).join("")}</svg>
  <style>@keyframes draw{to{stroke-dashoffset:0}}</style><p class="count" style="text-align:center">Stroke order (KanjiVG)</p>`:""}
  <h3>Example words</h3><table><tbody>${k[6].map(c=>`<tr><td class="w">${esc(c[0])}</td><td class="rd">${esc(c[1])}</td><td>${esc(c[2])}</td></tr>`).join("")}</tbody></table>
  ${k[7][0]?`<p class="ex">${esc(k[7][0])}<br><span class="exEn">${esc(k[7][1])}</span></p>`:""}
  ${k[8].length?`<p><strong>Often confused with:</strong> ${esc(k[8].join(" "))}</p>`:""}
  ${k._nanori?`<p><strong>Nanori (name readings):</strong> ${esc(k._nanori)}</p>`:""}
  <p>${checkbox(k._oid||kid(lv,k))} Mark as learned</p>`;
  $("#modal").hidden=false; }
$("#modalClose").onclick=()=>$("#modal").hidden=true;
$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")$("#modal").hidden=true});
async function searchPage(q,lv,cat){ nav(lv||""); const idx=await load("search-index"); const needle=(q||"").toLowerCase();
  // merge OpenJLPT (runtime CDN) into search, de-duplicated against local index
  let ojError=false;
  if(needle){ const cats=cat?[cat]:["vocab","kanji","grammar"], lvs=lv?[lv]:LEVELS;
    const seenV=new Set(idx.vocab.map(v=>v[0]+"|"+v[1])), seenK=new Set(idx.kanji.map(k=>k[0]+"|"+k[4]));
    const norm=t=>String(t).replace(/[〜~\s]/g,"").split(/[（(]/)[0];
    const seenG=new Set(idx.grammar.map(g=>norm(g[0])+"|"+g[3]));
    await Promise.all(cats.flatMap(c=>lvs.map(async l=>{
      try{ const items=await loadOpenJLPT(c,l);
        for(const it of items){
          if(c==="vocab"){ const k=it.word+"|"+it.reading; if(seenV.has(k))continue; seenV.add(k);
            idx.vocab.push([it.word,it.reading,it.romaji||"",(it.meanings||[]).join("; "),l,"openjlpt"]); }
          else if(c==="kanji"){ const k=it.character+"|"+l; if(seenK.has(k))continue; seenK.add(k);
            idx.kanji.push([it.character,(it.meanings||[]).join("; "),(it.onyomi||[]).join("、"),(it.kunyomi||[]).join("、"),l,"openjlpt"]); }
          else{ const k=norm(it.pattern)+"|"+l; if(seenG.has(k))continue; seenG.add(k);
            idx.grammar.push([it.pattern,it.formation||"",it.meaning||"",l,"openjlpt-grammar-"+l+"-"+it.id,"openjlpt"]); }
        }
      }catch(e){ ojError=true; }
    }))); }
  const match=a=>a.join(" ").toLowerCase().includes(needle);
  const groups=[];
  if(!cat||cat==="vocab"){ const r=idx.vocab.filter(v=>(!lv||v[4]===lv)&&match(v)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Vocabulary (${r.length}${r.length===200?"+, first 200":""})</h3><table><tbody>${r.map(v=>`<tr><td><span class="tag">${v[4]}</span></td><td class="w">${esc(v[0])} <span class="badge ${v._set}">${v._set==="core"?"Core":v._set==="ext"?"Ext":"OpenJLPT"}</span></td><td class="rd">${esc(v[1])}</td><td class="rom">${esc(v[2])}</td><td>${esc(v[3])}</td><td><a href="#/${v[4]}/vocab?q=${encodeURIComponent(v[0])}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  if(!cat||cat==="kanji"){ const r=idx.kanji.filter(k=>(!lv||k[4]===lv)&&match(k)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Kanji (${r.length})</h3><table><tbody>${r.map(k=>`<tr><td><span class="tag">${k[4]}</span> <span class="badge ${k[5]||"core"}">${k[5]==="ext"?"Ext":k[5]==="openjlpt"?"OpenJLPT":"Core"}</span></td><td class="w">${esc(k[0])}</td><td>${esc(k[1])}</td><td class="rd">${esc(k[2])}</td><td class="rd">${esc(k[3])}</td><td><a href="#/${k[4]}/kanji?q=${encodeURIComponent(k[0])}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  if(!cat||cat==="grammar"){ const r=idx.grammar.filter(g=>(!lv||g[3]===lv)&&match(g)).slice(0,200);
    groups.push(`<div class="resultGroup"><h3>Grammar (${r.length})</h3><table><tbody>${r.map(g=>`<tr><td><span class="tag">${g[3]}</span></td><td><strong>${esc(g[0])}</strong></td><td>${esc(g[1])}</td><td>${esc(g[2])}</td><td><a href="#/${g[3]}/grammar?q=${encodeURIComponent(g[0].split(/[（(]/)[0].trim())}">Open list →</a></td></tr>`).join("")}</tbody></table></div>`); }
  $("#app").innerHTML=`<h1>Search: “${esc(q)}”</h1>${ojError?'<p class="count">OpenJLPT could not be loaded — local results only.</p>':""}${needle?groups.join(""):'<p class="count">Type a word, kanji, reading, English meaning or grammar pattern above.</p>'}`;
}
function sourcesPage(){ nav(""); $("#app").innerHTML=`<h1>Sources &amp; attribution</h1>
<p>JLPT does not publish a complete official vocabulary, kanji or grammar list. The level lists on this site are <strong>community estimates</strong> for study, clearly labelled as such.</p>
<table><thead><tr><th>Source</th><th>Licence</th><th>Used for</th></tr></thead><tbody>
<tr><td><a href="https://www.edrdg.org/jmdict/j_jmdict.html">JMdict</a> (EDRDG)</td><td>CC BY-SA 4.0</td><td>Vocabulary headwords, hiragana readings, English meanings. JLPT level tags are curated estimates (Waller/tanos lists, CC BY, via open-anki-jlpt-decks, MIT).</td></tr>
<tr><td><a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC2</a> + KRADFILE (EDRDG)</td><td>CC BY-SA 4.0 / 3.0</td><td>Kanji meanings, onyomi/kunyomi, stroke counts, components. Kanji level pathway is a curated estimate.</td></tr>
<tr><td><a href="https://tatoeba.org/">Tatoeba</a></td><td>CC BY 2.0 FR (per sentence)</td><td>Real example sentences with English translations, where a matching sentence exists.</td></tr>
<tr><td><a href="https://kanjivg.tagaini.net/">KanjiVG</a></td><td>CC BY-SA 3.0</td><td>Kanji stroke-order paths shown in the kanji detail view.</td></tr>
<tr><td>Grammar lessons (original project content)</td><td>CC BY 4.0</td><td>Grammar patterns, formations, explanations and first examples. AI-assisted, <strong>not human-reviewed</strong> — check nuance with a teacher or native speaker for high-stakes use.</td></tr>
<tr><td>JMdict-derived packs (phrases/expressions, counters, keigo &amp; proverb gloss tags, domain vocabulary)</td><td>CC BY-SA 4.0</td><td>Tags on extended vocabulary (expression / counter / keigo / proverb / domain) and inclusion of all counter words. Heuristic extraction from JMdict fields, not human-reviewed.</td></tr>
<tr><td><a href="https://github.com/evanclan/OpenJLPT" target="_blank" rel="noopener">OpenJLPT</a></td><td><a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></td><td>Loaded live at runtime from its public repository via jsDelivr CDN (<code>cdn.jsdelivr.net/gh/evanclan/OpenJLPT@main/data/json/…</code>) with raw GitHub fallback; dataset files are <strong>not</strong> bundled in this site. Upstream (v0.3.0): 7,811 words, 2,383 kanji, 526 grammar points (N5 674/84/81, N4 630/169/98, N3 1,659/387/101, N2 1,778/398/123, N1 3,070/1,345/123), levels following Waller's community lists. Items already in Core/Extended are de-duplicated; the rest show an OpenJLPT badge. JLPT lists are community estimates, not official.</td></tr>
</tbody></table>
<p>Romaji is generated from the hiragana reading (Hepburn). Furigana on grammar examples is matched from JMdict vocabulary readings and is partial.</p>
<h2>Core vs Extended — how levels were estimated</h2>
<p><strong>Core</strong> vocabulary/kanji are the curated JLPT-estimate lists (study these first). <strong>Extended vocabulary</strong> adds every remaining JMdict entry flagged “common” (plus all counters and keigo/proverb-tagged entries) that is not already in Core, assigned to a level by a transparent heuristic: JMdict frequency band, hardest kanji in the word (by Core kanji level), word length, with proper nouns and political/news terms pushed to higher levels. It is an estimate — individual words may feel easier or harder than their level. <strong>Extended kanji</strong> are all remaining KANJIDIC2 kanji with a meaning and reading: remaining school-grade jōyō kanji go to the matching level, frequent secondary jōyō to N2, and jinmeiyō (name) / hyōgai kanji with KanjiVG stroke order form a large N1 reference set. Core already contains almost all jōyō kanji, which is why N5–N3 extended kanji are few. <strong>Grammar</strong> has no invented additions: the 852 patterns are all the verified patterns in our dataset; each was deepened with common-mistake notes and, where a real Tatoeba sentence contains the pattern, an extra example.</p>
<h2>Coverage</h2><p id="cov">Loading counts…</p>`;
 load("counts").then(c=>{counts=c;$("#cov").innerHTML=LEVELS.map(lv=>`${lv}: ${c[lv].vocab.toLocaleString()} vocabulary (${c[lv].vocabCore.toLocaleString()} core + ${c[lv].vocabExt.toLocaleString()} extended; ${c[lv].vocabExample.toLocaleString()} with example sentences), ${c[lv].kanji.toLocaleString()} kanji (${c[lv].kanjiCore.toLocaleString()} core + ${c[lv].kanjiExt.toLocaleString()} extended; ${c[lv].kanjiStroke.toLocaleString()} with stroke order), ${c[lv].grammar} grammar points (${c[lv].grammarTatoeba} with a Tatoeba example).`).join("<br>")});
}

// ===== GAME START (pure logic, unit-tested) =====
const GameLogic=(()=>{
  function shuffle(arr,rng){ const a=arr.slice(); const r=rng||Math.random;
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  const cleanReading=s=>String(s||"").replace(/[-.・]/g,"").trim();
  const readingTokens=s=>String(s||"").split(/[、,]/).map(cleanReading).filter(Boolean);
  const shortMeaning=s=>String(s||"").split(";").map(x=>x.trim()).filter(Boolean).slice(0,2).join("; ");
  const firstGloss=s=>String(s||"").split(";")[0].trim().toLowerCase();
  function normalizeEntry(kind,lv,item){
    if(kind==="vocab"){ if(!item||!item[0]||!item[1]||!item[3])return null;
      return {kind,lv,word:item[0],reading:item[1],romaji:item[2]||"",meaning:item[3],
        example:item[5]||"",exampleEn:item[6]||"",on:"",kun:"",examples:[]}; }
    if(!item||!item[0]||!item[3])return null;
    const on=readingTokens(item[1]),kun=readingTokens(item[2]);
    if(!on.length&&!kun.length)return null;
    return {kind,lv,word:item[0],reading:(kun[0]||on[0]),romaji:"",meaning:item[3],
      example:(item[7]&&item[7][0])||"",exampleEn:(item[7]&&item[7][1])||"",
      on:item[1]||"",kun:item[2]||"",onTokens:on,kunTokens:kun,
      examples:Array.isArray(item[6])?item[6].slice(0,3):[]};
  }
  function buildEntries(pools,levels,category){
    const out=[],seen=new Set();
    for(const lv of levels){ const p=pools[lv]||{};
      const kinds=category==="mixed"?["vocab","kanji"]:[category];
      for(const kind of kinds) for(const item of (p[kind]||[])){
        const e=normalizeEntry(kind,lv,item); if(!e)continue;
        const key=kind+"|"+lv+"|"+e.word+"|"+e.reading;
        if(seen.has(key))continue; seen.add(key); out.push(e); } }
    return out;
  }
  function typesFor(e){ if(e.kind==="kanji")return ["meaning","reading"];
    const t=["meaning","reverse"]; if(e.word!==e.reading)t.push("reading"); return t; }
  function choiceValue(e,type){
    if(type==="meaning")return shortMeaning(e.meaning);
    if(type==="reverse")return e.word;
    return e.reading; }
  function makeQuestion(entry,entries,rng){
    const r=rng||Math.random;
    const peers=entries.filter(e=>e!==entry&&e.kind===entry.kind&&e.lv===entry.lv);
    for(const type of shuffle(typesFor(entry),r)){
      const correct=choiceValue(entry,type); if(!correct)continue;
      const used=new Set([correct.toLowerCase()]); const distractors=[];
      const targetReadings=new Set([...(entry.onTokens||[]),...(entry.kunTokens||[]),entry.reading].map(x=>x.toLowerCase()));
      for(const p of shuffle(peers,r)){
        const v=choiceValue(p,type); if(!v)continue; const k=v.toLowerCase();
        if(used.has(k))continue;
        if(type==="meaning"&&firstGloss(p.meaning)===firstGloss(entry.meaning))continue;
        if(type==="reading"&&targetReadings.has(k))continue;
        if(type==="reverse"&&p.word===entry.word)continue;
        used.add(k); distractors.push(v);
        if(distractors.length===3)break; }
      if(distractors.length<3)continue;
      const choices=shuffle([correct,...distractors],r);
      const prompt=type==="reverse"?shortMeaning(entry.meaning):entry.word;
      const promptSub=type==="meaning"?(entry.kind==="kanji"?"What does this kanji mean?":"What does this word mean?")
        :type==="reading"?(entry.kind==="kanji"?"How do you read this kanji?":"How do you read this word?")
        :"Which Japanese word means this?";
      return {kind:entry.kind,lv:entry.lv,type,prompt,promptSub,choices,
        answerIndex:choices.indexOf(correct),entry};
    }
    return null;
  }
  const MAX_QUESTIONS=100;
  function makeQuestions(entries,count,rng){
    const r=rng||Math.random; const questions=[]; const usedTargets=new Set();
    const wanted=Math.max(1,Math.min(MAX_QUESTIONS,Math.floor(count)||10));
    for(const entry of shuffle(entries,r)){
      if(questions.length>=wanted)break;
      const key=entry.kind+"|"+entry.lv+"|"+entry.word+"|"+entry.reading;
      if(usedTargets.has(key))continue;
      const q=makeQuestion(entry,entries,r); if(!q)continue;
      usedTargets.add(key); questions.push(q); }
    // Graceful cap: if the selection has fewer unique targets than requested
    // (e.g. a tiny pool), play with what is available instead of failing.
    // The UI notes the reduction when questions.length < requested.
    if(!questions.length)throw new Error("Not enough game questions in this selection");
    questions.requested=wanted;
    return questions;
  }
  function createGame(settings,questions){
    const names=settings.mode==="two"
      ?[settings.name1||"Player 1",settings.name2||"Player 2"]
      :[settings.name1||"You"];
    return {settings,questions,index:0,answered:false,finished:false,
      players:names.map(name=>({name,score:0,correct:0,answered:0,streak:0,bestStreak:0}))};
  }
  function currentPlayerIndex(game){ return game.settings.mode==="two"?game.index%2:0; }
  function scoreFor(streak,timeLeft,timerSeconds){
    let pts=100+Math.min(streak,5)*10;
    if(timerSeconds&&timeLeft!=null)pts+=Math.max(0,Math.round(timeLeft/timerSeconds*50));
    return pts; }
  function answerCurrent(game,choiceIndex,timeLeft){
    if(game.finished||game.answered)return null;
    const q=game.questions[game.index]; if(!q)return null;
    const player=game.players[currentPlayerIndex(game)];
    const correct=choiceIndex===q.answerIndex;
    const timedOut=choiceIndex==null;
    player.answered++;
    let points=0;
    if(correct){ points=scoreFor(player.streak,timeLeft,game.settings.timer);
      player.score+=points; player.correct++; player.streak++;
      player.bestStreak=Math.max(player.bestStreak,player.streak); }
    else player.streak=0;
    game.answered=true; game.lastResult={correct,timedOut,choiceIndex,points,playerIndex:currentPlayerIndex(game)};
    return game.lastResult;
  }
  function advance(game){
    if(!game.answered)return false;
    game.index++; game.answered=false; game.lastResult=null;
    if(game.index>=game.questions.length){ game.finished=true; return false; }
    return true;
  }
  function winner(game){
    if(game.players.length<2)return game.players[0];
    if(game.players[0].score===game.players[1].score)return null;
    return game.players[0].score>game.players[1].score?game.players[0]:game.players[1];
  }
  return {shuffle,normalizeEntry,buildEntries,makeQuestion,makeQuestions,MAX_QUESTIONS,createGame,
    currentPlayerIndex,scoreFor,answerCurrent,advance,winner,shortMeaning,readingTokens};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=GameLogic;
// ===== GAME END =====

// ===== Game Mode UI =====
const GAME_STATS_LS="jlpt-game-stats-v1", GAME_SETUP_LS="jlpt-game-setup-v1";
let gameState=null, gameTimerId=null, gameDeadline=0, gameEntriesCache=null, gameSettingsCache=null;
function gameStats(){ try{return Object.assign({played:0,bestScore:0,bestStreak:0},JSON.parse(localStorage.getItem(GAME_STATS_LS)||"{}"))}catch(e){return{played:0,bestScore:0,bestStreak:0}} }
function saveGameStats(s){ try{localStorage.setItem(GAME_STATS_LS,JSON.stringify(s))}catch(e){} }
function stopGameTimer(){ if(gameTimerId){clearInterval(gameTimerId);gameTimerId=null;} }
function gameSetupPage(){ nav("game"); stopGameTimer(); gameState=null;
  let saved={}; try{saved=JSON.parse(localStorage.getItem(GAME_SETUP_LS)||"{}")}catch(e){}
  const st=gameStats();
  const sel=(id,val)=>saved[id]===val?"selected":"";
  $("#app").innerHTML=`<h1>🎮 Game Mode</h1>
  <p class="sub">Guess vocabulary and kanji from N5 to N1. Play alone, or pass the phone to a friend — two players take turns on the same device. Questions come from the Core lists on this site, so it works offline too.</p>
  <div class="gameStats"><span>🎲 Games played: <strong>${st.played}</strong></span><span>🏆 Best score: <strong>${st.bestScore}</strong></span><span>🔥 Best streak: <strong>${st.bestStreak}</strong></span></div>
  <form id="gameForm" class="gameCard">
    <h2>Players</h2>
    <div class="gameModes">
      <label class="modeCard"><input type="radio" name="mode" value="single" ${saved.mode!=="two"?"checked":""}><strong>👤 Single Player</strong><span>Beat your best score and streak.</span></label>
      <label class="modeCard"><input type="radio" name="mode" value="two" ${saved.mode==="two"?"checked":""}><strong>👥 Two Players</strong><span>Same phone, pass-and-play with a friend.</span></label>
    </div>
    <div class="gameNames">
      <label>Player 1 name <input id="gName1" maxlength="20" placeholder="Player 1" value="${esc(saved.name1||"")}"></label>
      <label id="gName2Wrap">Player 2 name <input id="gName2" maxlength="20" placeholder="Player 2" value="${esc(saved.name2||"")}"></label>
    </div>
    <div class="gameGrid">
      <label>Level <select id="gLevel">
        <option value="mixed" ${sel("level","mixed")}>Mixed N5–N1</option>
        ${LEVELS.map(l=>`<option value="${l}" ${sel("level",l)}>${l}</option>`).join("")}</select></label>
      <label>Category <select id="gCat">
        <option value="mixed" ${sel("category","mixed")}>Vocab + Kanji</option>
        <option value="vocab" ${sel("category","vocab")}>Vocabulary only</option>
        <option value="kanji" ${sel("category","kanji")}>Kanji only</option></select></label>
      <label>Questions <select id="gRounds">
        ${[10,20,50,100].map(n=>`<option value="${n}" ${String(saved.rounds)===String(n)?"selected":""}>${n} questions</option>`).join("")}</select></label>
      <label>Timer <select id="gTimer">
        <option value="15" ${String(saved.timer)==="15"?"selected":""}>15 seconds each</option>
        <option value="0" ${String(saved.timer)==="0"?"selected":""}>No timer</option></select></label>
    </div>
    <p class="count" id="gTwoNote"></p>
    <button type="submit" class="gameStart" id="gStart">▶ Start game</button>
    <p class="count" id="gError" role="alert"></p>
  </form>`;
  const syncMode=()=>{ const two=document.querySelector('input[name=mode]:checked').value==="two";
    const rounds=+$("#gRounds").value;
    $("#gName2Wrap").style.display=two?"":"none"; $("#gTwoNote").style.display=two?"":"none";
    $("#gTwoNote").textContent=`Two players alternate turns — with ${rounds} questions, each player answers ${rounds/2}.`; };
  document.querySelectorAll('input[name=mode]').forEach(r=>r.onchange=syncMode);
  $("#gRounds").onchange=syncMode; syncMode();
  $("#gameForm").onsubmit=async e=>{ e.preventDefault();
    const settings={mode:document.querySelector('input[name=mode]:checked').value,
      name1:$("#gName1").value.trim()||"Player 1",name2:$("#gName2").value.trim()||"Player 2",
      level:$("#gLevel").value,category:$("#gCat").value,
      rounds:Math.min(100,+$("#gRounds").value||10),timer:+$("#gTimer").value};
    try{localStorage.setItem(GAME_SETUP_LS,JSON.stringify(settings))}catch(err){}
    $("#gStart").disabled=true; $("#gStart").textContent="Loading questions…"; $("#gError").textContent="";
    try{ await startGame(settings); }
    catch(err){ $("#gStart").disabled=false; $("#gStart").textContent="▶ Start game";
      $("#gError").textContent="Could not load game data. Check your connection once (lists cache for offline), then try again."; } };
}
async function loadGameEntries(settings){
  const levels=settings.level==="mixed"?LEVELS:[settings.level];
  const pools={};
  await Promise.all(levels.map(async lv=>{ pools[lv]={};
    if(settings.category!=="kanji")pools[lv].vocab=await load(lv+"-vocab");
    if(settings.category!=="vocab")pools[lv].kanji=await load(lv+"-kanji"); }));
  return GameLogic.buildEntries(pools,levels,settings.category);
}
async function startGame(settings){
  gameEntriesCache=await loadGameEntries(settings); gameSettingsCache=settings;
  const questions=GameLogic.makeQuestions(gameEntriesCache,settings.rounds);
  gameState=GameLogic.createGame(settings,questions);
  if(questions.length<settings.rounds)gameState.note=
    `Only ${questions.length} unique questions are available in this selection, so this game has ${questions.length} instead of ${settings.rounds}.`;
  renderGameQuestion();
}
function playerChip(game,i){ const p=game.players[i];
  const turn=!game.finished&&GameLogic.currentPlayerIndex(game)===i;
  return `<span class="playerChip p${i+1} ${turn?"turn":""}">${i===0?"🔴":"🔵"} ${esc(p.name)}: <strong>${p.score}</strong>${p.streak>1?` 🔥${p.streak}`:""}</span>`; }
function renderGameQuestion(){ stopGameTimer(); const game=gameState; if(!game)return;
  if(game.finished)return renderGameResult();
  const q=game.questions[game.index], pi=GameLogic.currentPlayerIndex(game), player=game.players[pi];
  nav("game");
  $("#app").innerHTML=`<div class="gameTop">
    <span class="count">Question ${game.index+1} / ${game.questions.length}</span>
    <span class="tag">${q.lv}</span><span class="count">${q.kind==="vocab"?"Vocabulary":"Kanji"}</span>
    ${game.settings.timer?`<span class="gameTimer" id="gTimerBox">⏱ ${game.settings.timer}s</span>`:""}
    <a href="#/game" class="count">✕ Quit</a></div>
  <div class="bar gameBar"><i style="width:${game.index/game.questions.length*100}%"></i></div>
  ${game.note?`<p class="count">${esc(game.note)}</p>`:""}
  <div class="playerChips">${game.players.map((_,i)=>playerChip(game,i)).join("")}</div>
  ${game.settings.mode==="two"?`<p class="turnBanner p${pi+1}">${pi===0?"🔴":"🔵"} ${esc(player.name)}'s turn — pass the phone!</p>`:""}
  <div class="gameCard questionCard">
    <p class="count">${esc(q.promptSub)}</p>
    <div class="gamePrompt ${q.type==="reverse"?"en":""}">${esc(q.prompt)}</div>
    <div class="choices">${q.choices.map((c,i)=>`<button class="choice" data-i="${i}">${esc(c)}</button>`).join("")}</div>
    <div id="gFeedback" aria-live="polite"></div>
  </div>`;
  document.querySelectorAll(".choice").forEach(b=>b.onclick=()=>answerGame(+b.dataset.i));
  if(game.settings.timer){ gameDeadline=Date.now()+game.settings.timer*1000;
    gameTimerId=setInterval(()=>{ const box=$("#gTimerBox"); if(!box||!gameState||gameState.answered){stopGameTimer();return;}
      const left=Math.max(0,(gameDeadline-Date.now())/1000);
      box.textContent="⏱ "+Math.ceil(left)+"s"; box.classList.toggle("low",left<=5);
      if(left<=0){ stopGameTimer(); answerGame(null); } },100); }
}
function answerGame(choiceIndex){ const game=gameState; if(!game||game.answered)return;
  stopGameTimer();
  const timeLeft=game.settings.timer?Math.max(0,(gameDeadline-Date.now())/1000):null;
  const res=GameLogic.answerCurrent(game,choiceIndex,timeLeft); if(!res)return;
  const q=game.questions[game.index], e=q.entry;
  document.querySelectorAll(".choice").forEach((b,i)=>{ b.disabled=true;
    if(i===q.answerIndex)b.classList.add("correct");
    else if(i===choiceIndex)b.classList.add("wrong"); });
  const ex=e.kind==="kanji"
    ?`<strong>${esc(e.word)}</strong> — ${esc(e.meaning)}<br>Onyomi: ${esc(e.on||"—")} · Kunyomi: ${esc(e.kun||"—")}${e.examples.length?`<br>Example words: ${e.examples.map(x=>esc(x[0])+"（"+esc(x[1])+"）").join("、")}`:""}`
    :`<strong>${esc(e.word)}</strong>（${esc(e.reading)}${e.romaji?" · "+esc(e.romaji):""}）— ${esc(e.meaning)}${e.example?`<br><span class="ex">${esc(e.example)}</span><br><span class="exEn">${esc(e.exampleEn)}</span>`:""}`;
  const last=game.index>=game.questions.length-1;
  const nextPi=game.settings.mode==="two"?(game.index+1)%2:0;
  $("#gFeedback").innerHTML=`<div class="feedback ${res.correct?"good":"bad"}">
    <strong>${res.timedOut?"⏰ Time up!":res.correct?"✅ Correct! +"+res.points+" points":"❌ Not quite."}</strong>
    <p>${ex}</p></div>
    <button class="gameStart" id="gNext">${last?"🏁 See result":game.settings.mode==="two"?`Pass to ${esc(game.players[nextPi].name)} →`:"Next question →"}</button>`;
  document.querySelector(".playerChips").innerHTML=game.players.map((_,i)=>playerChip(game,i)).join("");
  $("#gNext").focus();
  $("#gNext").onclick=()=>{ GameLogic.advance(game);
    if(game.finished)renderGameResult(); else renderGameQuestion(); };
}
function renderGameResult(){ stopGameTimer(); const game=gameState; if(!game)return;
  nav("game");
  if(!game._statsSaved){ game._statsSaved=true; const st=gameStats(); st.played++;
    st.bestScore=Math.max(st.bestScore,...game.players.map(p=>p.score));
    st.bestStreak=Math.max(st.bestStreak,...game.players.map(p=>p.bestStreak));
    saveGameStats(st); }
  const win=GameLogic.winner(game);
  const title=game.settings.mode==="two"
    ?(win?`🏆 ${esc(win.name)} wins!`:"🤝 It's a draw!")
    :`🎉 Game complete, ${esc(game.players[0].name)}!`;
  $("#app").innerHTML=`<div class="gameCard resultCard"><h1>${title}</h1>
  ${game.players.map((p,i)=>`<div class="resultRow p${i+1}"><span>${i===0?"🔴":"🔵"} ${esc(p.name)}</span>
    <strong>${p.score} pts</strong><span class="count">${p.correct}/${p.answered} correct · best streak 🔥${p.bestStreak}</span></div>`).join("")}
  <p class="count">${game.settings.level==="mixed"?"Mixed N5–N1":game.settings.level} · ${game.settings.category==="mixed"?"Vocab + Kanji":game.settings.category} · ${game.questions.length} questions</p>
  <div class="gameActions"><button class="gameStart" id="gRematch">🔁 Rematch</button>
  <a class="ghostBtn" href="#/game">Change settings</a><a class="ghostBtn" href="#/">Home</a></div></div>`;
  $("#gRematch").onclick=()=>{ const questions=GameLogic.makeQuestions(gameEntriesCache,gameSettingsCache.rounds);
    gameState=GameLogic.createGame(gameSettingsCache,questions);
    if(questions.length<gameSettingsCache.rounds)gameState.note=
      `Only ${questions.length} unique questions are available in this selection, so this game has ${questions.length} instead of ${gameSettingsCache.rounds}.`;
    renderGameQuestion(); };
}

function router(){ stopGameTimer(); const h=location.hash.replace(/^#\/?/,""); const [path,qs]=h.split("?");
  const parts=path.split("/").filter(Boolean); const params=new URLSearchParams(qs||"");
  window.scrollTo(0,0);
  if(parts.length===0)return home();
  if(parts[0]==="game")return gameSetupPage();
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
