/* Decision Desk stores all workspace data in the current browser. */
const icons = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  archive:'<rect x="3" y="4" width="18" height="5" rx="2"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9m-10 4h6"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-5"/>',
  settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="15" cy="17" r="3" fill="currentColor"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>', plus:'<path d="M12 4v16M4 12h16"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  file:'<path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v6h5M8 13h7m-7 4h5"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (icons[name] || '') + '</svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const $ = id => document.getElementById(id);
const key = 'decision-desk-v1';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const dayOffset = n => { const d = new Date(); d.setDate(d.getDate()+n); return dateKey(d); };
const formatDate = s => s ? new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : 'No date';
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function examples() {
  return [
    ['Standardize project handoff notes','Use a single handoff template so the next team can see open questions and ownership.','Alex Morgan','Operations','Agreed',3,'Review the first handoff with the team'],
    ['Choose the quarterly reporting format','Compare the spreadsheet and slide formats before the next reporting cycle.','Jamie Lee','Finance','Open',6,'Collect feedback on both formats'],
    ['Set a shared focus-hour window','Protect one hour for uninterrupted work while keeping customer coverage.','Sam Rivera','People Ops','Blocked',10,'Confirm coverage with support'],
    ['Update meeting room guidelines','Publish the agreed booking guidelines for the office.','Taylor Kim','Facilities','Agreed',null,'']
  ].map((a,i)=>({id:'example-'+i,title:a[0],reason:a[1],owner:a[2],team:a[3],status:a[4],due:a[5]===null?'':dayOffset(a[5]),action:a[6],archived:false,example:true,created:Date.now()-i*1000}));
}
let records, view = 'all', editing = null, selected = null;
function validRecord(r) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || r.id.length > 100 ||
      typeof r.title !== 'string' || !r.title.trim() || r.title.length > 120 ||
      typeof r.owner !== 'string' || !r.owner.trim() || r.owner.length > 80 ||
      !['Open','Agreed','Blocked'].includes(r.status)) return null;
  const due = typeof r.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.due) && !Number.isNaN(Date.parse(r.due+'T12:00:00')) ? r.due : '';
  return {id:r.id,title:r.title.trim(),owner:r.owner.trim(),status:r.status,due,
    reason:String(r.reason||'').slice(0,3000),team:String(r.team||'').slice(0,60),
    action:String(r.action||'').slice(0,200),archived:!!r.archived,example:!!r.example,created:Number(r.created)||Date.now()};
}
try {
  const saved = localStorage.getItem(key);
  records = saved === null ? examples() : JSON.parse(saved).map(validRecord).filter(Boolean);
} catch { records = examples(); }
function save() {
  try { localStorage.setItem(key,JSON.stringify(records)); return true; }
  catch { toast('Browser storage is unavailable. Export a backup to keep your changes.'); return false; }
}
let toastTimer;
function toast(message) {
  $('toast').textContent=message; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000);
}
const titles = {all:'Decision log',upcoming:'Follow-ups',closed:'Archived'};
function setView(v) {
  view=v; $('search').value=''; $('statusFilter').value='all'; render();
}
function render() {
  const active=records.filter(r=>!r.archived);
  const dated=active.filter(r=>r.due);
  $('activeCount').textContent=active.length;
  $('dueCount').textContent=dated.filter(r=>r.due>=dayOffset(0)&&r.due<=dayOffset(7)).length;
  $('closedCount').textContent=records.length-active.length;
  $('navCount').textContent=dated.length;
  $('crumb').textContent=titles[view];
  document.querySelectorAll('.nav').forEach(b=>{b.classList.toggle('active',b.dataset.view===view); b.setAttribute('aria-current',b.dataset.view===view?'page':'false');});
  $('listTitle').innerHTML=esc(titles[view])+' <span id="listCount"></span>';
  const q=$('search').value.trim().toLowerCase(), status=$('statusFilter').value;
  const rows=records.filter(r=>(view==='closed'?r.archived:!r.archived) && (view!=='upcoming'||r.due) &&
    (status==='all'||r.status===status) && [r.title,r.owner,r.team,r.reason,r.action].join(' ').toLowerCase().includes(q));
  rows.sort((a,b)=>view==='upcoming'?a.due.localeCompare(b.due):b.created-a.created);
  $('listCount').textContent=rows.length;
  if (!rows.length) {
    $('decisionList').innerHTML='<div class="empty">'+(q||status!=='all'?'No matching decisions. Try a different search or filter.':view==='upcoming'?'No follow-up dates yet. Add one to a decision.':view==='closed'?'No archived decisions yet.':'Your decision log is empty. Log a decision to get started.')+'</div>';
    return;
  }
  $('decisionList').innerHTML='<div class="list-header"><span>Decision</span><span>Owner</span><span>Status</span><span>Follow-up</span><span></span></div>'+rows.map(r=>{
    const statusClass=r.status.toLowerCase(), late=r.due&&r.due<dayOffset(0)&&!r.archived;
    return '<button class="decision-row" data-id="'+esc(r.id)+'"><span class="row-title"><span class="row-icon '+({open:'open',agreed:'agreed',blocked:'blocked'}[statusClass])+'">'+icon('file')+'</span><span><strong>'+esc(r.title)+'</strong><small>'+esc(r.team||'General')+(r.example?' · Example':'')+'</small></span></span><span class="owner">'+esc(r.owner)+'</span><span class="badge '+statusClass+'">'+esc(r.status)+'</span><span class="due '+(late?'overdue':'')+'">'+esc(formatDate(r.due))+(late?' · overdue':'')+'</span><span class="row-arrow">'+icon('chevron')+'</span></button>';
  }).join('');
}
function openEditor(id=null) {
  editing=id;
  const r=records.find(x=>x.id===id);
  $('decisionForm').reset();
  if(r) ['title','reason','owner','team','status','due','action'].forEach(k=>$('decisionForm').elements[k].value=r[k]||'');
  $('editorTitle').textContent=r?'Edit decision':'Log a decision';
  $('editor').showModal();
}
function showDetails(id) {
  const r=records.find(x=>x.id===id); if(!r)return;
  selected=id;
  $('detailContent').innerHTML='<div class="dialog-head"><div><div class="kicker">DECISION RECORD</div><h2>'+esc(r.title)+'</h2></div><button class="icon-btn" data-close="details" aria-label="Close">'+icon('x')+'</button></div>'+
    [['Status',r.status],['Owner',r.owner],['Team',r.team||'General'],['Context & rationale',r.reason||'No rationale recorded'],['Follow-up',formatDate(r.due)],['Next action',r.action||'No next action recorded']].map(([k,v])=>'<div class="detail-field"><small>'+esc(k)+'</small><div class="detail-text">'+esc(v)+'</div></div>').join('')+
    '<div class="dialog-actions"><button class="secondary" data-detail="archive">'+(r.archived?'Restore':'Archive')+'</button><button class="primary" data-detail="edit">Edit decision</button></div>';
  if (!$('details').open) $('details').showModal();
}
$('newBtn').addEventListener('click',()=>openEditor());
$('navigation').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(b.dataset.view);});
document.querySelectorAll('[data-metric]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.metric)));
$('search').addEventListener('input',render); $('statusFilter').addEventListener('change',render);
$('decisionList').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)showDetails(b.dataset.id);});
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)$(b.dataset.close).close();});
$('decisionForm').addEventListener('submit',e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.currentTarget).entries());
  if(!data.title.trim()||!data.owner.trim()){toast('Enter a decision title and owner.');return;}
  const old=records.find(r=>r.id===editing);
  const r=validRecord({...old,...data,id:old?.id||uid(),created:old?.created||Date.now(),example:false,archived:old?.archived||false});
  if(!r)return;
  if(old) records=records.map(x=>x.id===old.id?r:x); else records.unshift(r);
  const ok=save(); $('editor').close(); setView(r.archived?'closed':'all'); if(ok)toast('Decision saved.');
});
$('detailContent').addEventListener('click',e=>{
  const b=e.target.closest('[data-detail]'); if(!b)return;
  if(b.dataset.detail==='edit'){$('details').close();openEditor(selected);}
  else {const r=records.find(x=>x.id===selected);if(!r)return;r.archived=!r.archived;const ok=save();$('details').close();render();if(ok)toast(r.archived?'Decision archived.':'Decision restored.');}
});
$('backupBtn').addEventListener('click',()=>$('backup').showModal());
function download(name,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('exportJson').onclick=()=>download('decision-desk-'+dayOffset(0)+'.json',JSON.stringify({version:1,records},null,2),'application/json');
$('exportMd').onclick=()=>download('decision-desk-'+dayOffset(0)+'.md','# Decision Desk\n\n'+records.map(r=>'## '+r.title.replace(/[\r\n]/g,' ')+'\n\n- Owner: '+r.owner+'\n- Team: '+(r.team||'General')+'\n- Status: '+r.status+(r.archived?' (archived)':'')+'\n- Follow-up: '+(r.due||'None')+'\n- Next action: '+(r.action||'None')+'\n\n'+r.reason+'\n').join('\n'),'text/markdown');
$('importFile').addEventListener('change',async e=>{
  const file=e.target.files[0]; if(!file)return;
  try {
    if(file.size>5_000_000)throw Error('File too large');
    const obj=JSON.parse(await file.text());
    if(obj.version!==1||!Array.isArray(obj.records)||obj.records.length>5000)throw Error('Invalid backup');
    const incoming=obj.records.map(validRecord); if(incoming.some(r=>!r))throw Error('Invalid record');
    const map=new Map(records.map(r=>[r.id,r])); incoming.forEach(r=>map.set(r.id,r)); records=[...map.values()];
    const ok=save();render();if(ok)toast('Backup imported.');
  } catch {toast('Could not import. Select a valid Decision Desk JSON backup.');}
  e.target.value='';
});
$('samplesBtn').onclick=()=>{records=records.filter(r=>!r.example);const ok=save();render();if(ok)toast('Example records removed.');};
$('today').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
save(); render();
