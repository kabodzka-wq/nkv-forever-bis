(() => {
 const classes=window.GEAR_DATA.classes, slots=window.GEAR_DATA.slots;
 (window.GEAR_IMPORTS||[]).forEach(g=>{const c=classes.find(x=>x.id===g.classId);if(c)c.items=g.items;});
 const $=s=>document.querySelector(s), picker=$("#classPicker"), tracker=$("#tracker"), content=$("#content"), search=$("#search"), dungeonFilter=$("#dungeonFilter");
 let selected=null,view="slots";
 const esc=v=>String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
 const key=item=>`forever-gear:${selected.id}:${item.id}`, done=item=>localStorage.getItem(key(item))==="1";
 picker.innerHTML=classes.map((c,i)=>`<button class="class-card ${c.className}" data-class="${c.id}"><span class="class-index">0${i+1}</span><span class="class-short">${esc(c.short)}</span><span class="class-name">${esc(c.name)}</span><span class="class-arrow">↗</span></button>`).join("");
 picker.querySelectorAll("[data-class]").forEach(b=>b.onclick=()=>select(b.dataset.class));
 function select(id){selected=classes.find(c=>c.id===id);tracker.hidden=false;$("#classEyebrow").textContent=`${selected.short} · PRE-RAID`;$("#classTitle").textContent=selected.name;search.value="";dungeonFilter.value="";updateFilter();render();tracker.scrollIntoView({behavior:"smooth",block:"start"});}
 function updateFilter(){const prev=dungeonFilter.value, ds=[...new Set(selected.items.map(x=>x.dungeon).filter(Boolean))].sort((a,b)=>a.localeCompare(b));dungeonFilter.innerHTML=`<option value="">Все источники</option>${ds.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join("")}`;if(ds.includes(prev))dungeonFilter.value=prev;}
 function filtered(){const q=search.value.trim().toLocaleLowerCase();return selected.items.filter(x=>(!dungeonFilter.value||x.dungeon===dungeonFilter.value)&&(!q||[x.name,x.slot,x.boss,x.source,x.dungeon,x.rating].join(" ").toLocaleLowerCase().includes(q)));}
 function card(x){const src=[x.boss,x.dungeon,x.source].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(" · ");return `<article class="item-card ${done(x)?"done":""}"><label class="check"><input type="checkbox" data-item="${esc(x.id)}" ${done(x)?"checked":""}><span class="checkmark"></span></label><div class="item-main"><div class="item-name">${esc(x.name)}</div><div class="item-meta">${esc(x.slot)}${src?` <span>·</span> ${esc(src)}`:""}</div></div>${x.primary?'<span class="rating primary-rating">BiS</span>':x.rating?`<span class="rating">${esc(x.rating)}</span>`:""}</article>`;}
 function render(){const items=filtered(), count=selected.items.filter(done).length;$("#progressCount").textContent=`${count} / ${selected.items.length}`;if(!selected.items.length){content.innerHTML='<div class="empty"><span class="empty-icon">＋</span><h3>Список пока пуст</h3><p>Данные для этой специализации ещё не добавлены.</p></div>';return;}if(!items.length){content.innerHTML='<div class="empty compact">Ничего не найдено по этому фильтру.</div>';return;}
  if(view==="dungeons"){const groups=new Map();items.forEach(x=>{const g=x.dungeon||x.source||"Other Sources";if(!groups.has(g))groups.set(g,[]);groups.get(g).push(x);});content.innerHTML=[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([n,xs])=>`<section class="group"><h3>${esc(n)}<span>${xs.length} предметов</span></h3>${xs.map(card).join("")}</section>`).join("");}
  else content.innerHTML=slots.map(s=>{const xs=items.filter(x=>x.slot.toLowerCase()===s.toLowerCase());return xs.length?`<section class="group"><h3>${esc(s)}<span>${xs.length} вариантов</span></h3>${xs.map(card).join("")}</section>`:""}).join("");
  content.querySelectorAll("[data-item]").forEach(i=>i.onchange=()=>{localStorage.setItem(key(selected.items.find(x=>x.id===i.dataset.item)),i.checked?"1":"0");render();});
 }
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===b));render();});search.oninput=render;dungeonFilter.onchange=render;
})();
