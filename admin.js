let token=sessionStorage.atok||'', D, sort='created', dir=-1, f={text:'',district:'',status:'',priority:''};
const api=async(u,d)=>{try{return await call(u,d,token)}catch(e){if(e.status===401)logout();throw e;}};
function logout(){token='';delete sessionStorage.atok;$('#nav').innerHTML='';
  app.innerHTML=`<section class="narrow"><h2>Staff login</h2><label>Username<input id="u"></label><label>Password<input id="p" type="password"></label><button class="btn" id="in">Log in</button><p><a href="/">Back to home</a></p></section>`;
  $('#in').onclick=guard(async()=>{token=(await call('admin/login',{username:$('#u').value,password:$('#p').value})).token;sessionStorage.atok=token;await load();});}
const COLS={id:'Case ID',name:'Citizen Name',district:'District',category:'Category',created:'Submitted',priority:'Priority',officer:'Officer',status:'Status'};
const officer=u=>D.officers.find(o=>o.username===u)?.name||'Unassigned';
const rows=()=>D.cases.filter(c=>(!f.district||c.district===f.district)&&(!f.status||c.status===f.status)&&(!f.priority||c.priority===f.priority)&&
  [c.id,c.name,c.category,officer(c.officer)].join(' ').toLowerCase().includes(f.text.toLowerCase())).sort((a,b)=>String(a[sort]).localeCompare(String(b[sort]))*dir);
async function load(){
  D=await api('admin/data');
  $('#nav').innerHTML='<button id="all">All cases</button><button id="out">Log out</button>';$('#all').onclick=guard(load);$('#out').onclick=logout;
  const n=s=>D.cases.filter(c=>c.status===s).length, sel=(k,a,t)=>`<select id="${k}" aria-label="${t}"><option value="">${t}</option>${opts(a,f[k])}</select>`;
  app.innerHTML=`<h1>${D.role==='admin'?'Admin dashboard':'My assigned cases'}</h1><div class="grid">${tile('Total Cases',D.cases.length)}${tile('Pending Cases',n('Pending'))}${tile('Under Review',n('Under Review'))}${tile('Assigned Cases',n('Assigned'))}${tile('In Progress',n('In Progress'))}${tile('Resolved Cases',n('Resolved'))}${D.role==='admin'?tile('Registered Citizens',D.citizens):''}</div>
  <section><div class="grid"><input id="text" placeholder="Search ID, name, category" value="${esc(f.text)}">${sel('district',D.districts,'All districts')}${sel('status',D.statuses,'All statuses')}${sel('priority',['High','Normal'],'All priorities')}</div>
  <button class="btn" id="csv">Download CSV report</button><div class="scroll" id="table"></div></section><section id="dist"></section>`;
  for(const k in f)$('#'+k).oninput=e=>{f[k]=e.target.value;draw()};
  $('#csv').onclick=report;draw();extras();
  $('#dist').innerHTML='<h3>District-wise summary</h3><table><tr><th>District<th>Total<th>Open<th>Resolved'+D.districts.map(d=>{const l=D.cases.filter(c=>c.district===d),r=l.filter(c=>c.status==='Resolved').length;return l.length?`<tr><td>${d}<td>${l.length}<td>${l.length-r}<td>${r}`:''}).join('')+'</table>';
}
function draw(){
  $('#table').innerHTML='<table><tr>'+Object.entries(COLS).map(([k,t])=>`<th data-k="${k}">${t}${sort===k?(dir>0?' ▲':' ▼'):''}`).join('')+'<th>Details</tr>'+
  rows().map(c=>`<tr>${Object.keys(COLS).map(k=>`<td>${esc(k==='officer'?officer(c[k]):k==='created'?c[k].slice(0,10):c[k])}`).join('')}<td><button class="btn" data-id="${c.id}">View Details</button>`).join('')+'</table>';
  document.querySelectorAll('th[data-k]').forEach(h=>h.onclick=()=>{dir=sort===h.dataset.k?-dir:1;sort=h.dataset.k;draw()});
  document.querySelectorAll('[data-id]').forEach(b=>b.onclick=guard(()=>detail(b.dataset.id)));
}
function report(){
  const cell=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  const csv=[Object.values(COLS),...rows().map(c=>Object.keys(COLS).map(k=>k==='officer'?officer(c[k]):c[k]))].map(r=>r.map(cell).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='nyaya-mitra-report.csv';a.click();
}
async function detail(id){
  const c=await api('admin/cases/'+id), next=D.statuses.slice(D.statuses.indexOf(c.status)).slice(0,2);
  app.innerHTML=`<button class="btn noprint" id="back">Back to all cases</button><article class="${c.priority}"><h2>${c.id}: ${esc(c.category)}</h2>
  <p><b>Citizen:</b> ${esc(c.name)}, ${esc(c.gender)}, +91 ${esc(c.mobile)}</p><p><b>Location:</b> ${esc(c.address)}, ${esc(c.district)}</p><p><b>Submitted:</b> ${esc(c.created.replace('T',' '))}. <b>Status:</b> ${c.status}</p>
  <p><b>Complaint:</b> ${esc(c.details)}</p><p><b>NGO support:</b> ${esc(c.needs||'None')}</p><p><b>Documents:</b> ${files(c)}</p><h3>Case history</h3>${history(c)}<button class="btn noprint" onclick="print()">Print case report</button></article>
  <section class="noprint"><label>Status<select id="s">${opts(next,c.status)}</select></label>${D.role==='admin'?`<label>Legal aid officer<select id="o"><option value="">Unassigned</option>${D.officers.map(o=>`<option value="${o.username}" ${o.username===c.officer?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>`:''}<label>Internal note<textarea id="note"></textarea></label><button class="btn" id="save">Save changes</button></section>`;
  $('#back').onclick=guard(load);
  $('#save').onclick=guard(async()=>{await api('admin/cases/'+id,{status:$('#s').value,officer:$('#o')?$('#o').value:c.officer,note:$('#note').value});D=await api('admin/data');await detail(id);});
}
token?guard(load)():logout();

function extras(){
  const bars=(t,k)=>{const m={};D.cases.forEach(c=>m[c[k]]=(m[c[k]]||0)+1);return `<section><h3>${t}</h3>${Object.entries(m).map(([a,n])=>`<div class="bar"><span>${esc(a)} (${n})</span><i style="width:${n/D.cases.length*100}%"></i></div>`).join('')}</section>`};
  app.insertAdjacentHTML('beforeend',bars('Cases by category','category')+bars('Cases by status','status')+(D.role==='admin'?`<section><h3>Contact messages</h3>${D.messages.map(m=>`<p><b>${esc(m.name)}</b> (${esc(m.contact)}): ${esc(m.message)}</p>`).join('')||'<p>No messages yet.</p>'}</section>`:''));
}
