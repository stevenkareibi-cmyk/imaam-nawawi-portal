// FRONT-END DEMONSTRATION ONLY. Do not use demo credentials or browser storage for a live school system.
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let mode = 'school', currentUser = null;
let resources = [
 {title:'Fractions – Revision Notes',className:'P5',subject:'Mathematics',type:'Lesson notes',description:'Sample notes for practising fractions.',fileName:'Sample PDF (replace with teacher upload)',url:null},
 {title:'Reading Comprehension',className:'P5',subject:'English',type:'Revision',description:'A sample English revision activity.',fileName:'Sample resource',url:null},
 {title:'Living Things',className:'P6',subject:'Science',type:'Lesson notes',description:'A sample science lesson resource.',fileName:'Sample resource',url:null},
 {title:'P7 Mathematics Trial Test',className:'P7',subject:'Mathematics',type:'Trial test',description:'Sample test listing for the P7 class.',fileName:'Sample resource',url:null}
];
let questions = [], codes = [], quizzes = [
 {title:'P5 Fractions Quick Check',className:'P5',question:'What is 1/2 + 1/4?',options:['1/4','3/4','1'],correct:1}
];
const demoUsers = [
 {id:'INP/2026/001',code:'DEMO-PUPIL-01',name:'Demo Pupil',className:'P5',type:'school',role:'learner'},
 {id:'EXT/DEMO/001',code:'DEMO-EXT-01',name:'Demo External Learner',className:'External learner',type:'external',role:'learner'},
 {id:'STAFF/ADMIN',code:'DEMO-ADMIN-01',name:'School Administrator',className:'Staff',type:'staff',role:'staff'}
];
$('#year').textContent = new Date().getFullYear();
$$('.tabs').forEach(tabset => tabset.addEventListener('click', e => {
 const b=e.target.closest('[data-mode]'); if(!b)return; mode=b.dataset.mode;
 $$('.tab').forEach(x=>x.classList.toggle('active',x===b));
 $('#loginId').placeholder=mode==='school'?'e.g. INP/2026/001':mode==='external'?'e.g. EXT/2026/001':'Staff ID';
 $('#loginMsg').textContent=mode==='external'?'External learners: contact the school to receive your access code after payment.':'';
}));
async function loadMyResources(){
  const res = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': PUBLIC_KEY, 'Authorization': 'Bearer ' + PUBLIC_KEY },
    body: JSON.stringify({ action: 'my-resources', admissionNumber: currentUser.id, code: currentUser.code })
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'Could not load materials.');
  resources = out.resources;
}
const LOGIN_URL='https://nyzplzcvefshkqtvmkhk.supabase.co/functions/v1/dynamic-task';
const PUBLIC_KEY='sb_publishable_g9pcf63ZNtVjAWRgqzOiGA_Lsz3VNz4';
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (mode === 'staff') { $('#loginMsg').textContent = 'Staff sign-in is on the admin page.'; return; }
  const id = $('#loginId').value.trim();
  const code = $('#loginCode').value.trim();
  $('#loginMsg').textContent = 'Checking...';
  try {
    const res = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': PUBLIC_KEY, 'Authorization': 'Bearer ' + PUBLIC_KEY },
      body: JSON.stringify({ action: 'learner-login', admissionNumber: id, code })
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'Sign-in failed.');
    const user = { id: out.admissionNumber, code, name: out.name, className: out.className, type: out.accountType, role: 'learner' };
    currentUser = user;
    $('#loginMsg').textContent = '';
    $('#loginCode').value = '';
    $('#personName').textContent = user.name;
    $('#personMeta').textContent = 'Learner ID: ' + user.id;
    $('#classBadge').textContent = user.className;
    $('#learnerPanel').classList.remove('hidden');
    $('#dashboardBtn').hidden = false; $('#signOutBtn').hidden = false;
    $('#staffPanel').classList.add('hidden'); $('#learnerTools').classList.remove('hidden');
    $('#roleLabel').textContent = 'LEARNER DASHBOARD';
    await loadMyResources().catch(() => {}); renderResources(); renderQuizzes(); loadMyQuestions().catch(() => {});
    $('#learnerPanel').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    $('#loginMsg').textContent = err.message;
  }
});
function signOut(){currentUser=null;$('#learnerPanel').classList.add('hidden');$('#dashboardBtn').hidden=true;$('#signOutBtn').hidden=true;$('#resourceGrid').innerHTML='<div class="empty-state">Sign in to view learning resources.</div>';$('#quizList').innerHTML='<div class="empty-state">Sign in to access practice activities.</div>';$('#access').scrollIntoView({behavior:'smooth'});}
$('#signOutBtn').addEventListener('click',signOut);$('#dashboardBtn').addEventListener('click',()=>$('#learnerPanel').scrollIntoView({behavior:'smooth'}));
function renderResources(){
 const grid=$('#resourceGrid'); if(!currentUser){grid.innerHTML='<div class="empty-state">Sign in to view learning resources.</div>';return;}
 const cls=$('#classFilter').value,sub=$('#subjectFilter').value,typ=$('#typeFilter').value;
 const list=resources.filter(r=>(currentUser.role==='staff'||currentUser.className==='External learner'||r.className===currentUser.className||r.className==='All classes')&&(cls==='all'||r.className===cls)&&(sub==='all'||r.subject===sub)&&(typ==='all'||r.type===typ));
 if(!list.length){grid.innerHTML='<div class="empty-state">No materials match these filters yet. Ask your teacher to publish resources for your class.</div>';return;}
 grid.innerHTML=list.map((r,i)=>`<article class="resource-card"><span class="resource-tag">${esc(r.className)} · ${esc(r.subject)} · ${esc(r.type)}</span><h3>${esc(r.title)}</h3><p>${esc(r.description||'Learning resource uploaded by a teacher.')}</p><small>${esc(r.fileName||'Learning file')}</small><p>${r.url?`<a href="${r.url}" download="${escAttr(r.fileName)}">Download / open resource</a>`:'<span class="muted">Demo listing — file is not hosted online</span>'}</p></article>`).join('');
}
['#classFilter','#subjectFilter','#typeFilter'].forEach(s=>$(s).addEventListener('change',renderResources));
$$('[data-staff-tab]').forEach(b=>b.addEventListener('click',()=>{
 $$('.staff-tab').forEach(x=>x.classList.toggle('active',x===b));
 $$('.staff-view').forEach(v=>v.classList.add('hidden'));$('#staff-'+b.dataset.staffTab).classList.remove('hidden');
}));
$('#uploadForm').addEventListener('submit',e=>{
 e.preventDefault();if(!isStaff())return;const f=$('#resourceFile').files[0];if(!f)return;
 const url=URL.createObjectURL(f);resources.unshift({title:$('#resourceTitle').value.trim(),className:$('#resourceClass').value,subject:$('#resourceSubject').value,type:$('#resourceType').value,description:$('#resourceDescription').value.trim(),fileName:f.name,url});
 $('#uploadMsg').textContent='Added to this browser demo. In the live system, upload will go to protected cloud storage.';e.target.reset();renderResources();
});
$('#codeForm').addEventListener('submit',e=>{
 e.preventDefault();if(!isStaff())return;const id=$('#newId').value.trim().toUpperCase();
 if([...demoUsers,...codes].some(u=>u.id.toUpperCase()===id)){alert('That learner ID already exists in this demo.');return;}
 const code='INP-'+Math.random().toString(36).slice(2,6).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
 const item={id,code,name:$('#newName').value.trim(),className:$('#newClass').value,type:$('#newType').value,role:'learner'};
 codes.push(item);$('#generatedCode').classList.remove('hidden');$('#generatedCode').innerHTML=`New demo code for <b>${esc(item.name)}</b><br>Learner ID: <code>${esc(id)}</code><br>Access code: <code>${esc(code)}</code><br><small>Copy and provide this privately. Demo only.</small>`;
 $('#codeList').textContent=`${codes.length} code(s) generated in this browser session.`;e.target.reset();
});
$('#questionForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!currentUser || currentUser.role !== 'learner') { $('#questionMsg').textContent = 'Please sign in as a learner to ask a question.'; return; }
  const text = $('#questionText').value.trim();
  const subject = $('#questionSubject').value;
  if (!subject || !text) { $('#questionMsg').textContent = 'Choose a subject and type your question.'; return; }
  $('#questionMsg').textContent = 'Sending...';
  try {
    await callFn({ action: 'ask-question', admissionNumber: currentUser.id, code: currentUser.code, subject, text });
    $('#questionMsg').textContent = 'Sent. Your teacher\'s answer will appear below.';
    e.target.reset();
    await loadMyQuestions();
  } catch (err) {
    $('#questionMsg').textContent = err.message;
  }
});
async function callFn(payload){
  const res = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': PUBLIC_KEY, 'Authorization': 'Bearer ' + PUBLIC_KEY },
    body: JSON.stringify(payload)
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'Something went wrong.');
  return out;
}
async function loadMyQuestions(){
  const out = await callFn({ action: 'my-questions', admissionNumber: currentUser.id, code: currentUser.code });
  showMyQuestions(out.questions);
}
function showMyQuestions(list){
  const box = $('#myQuestions');
  if (!box) return;
  if (!list.length) { box.innerHTML = '<p class="empty">You have not asked any questions yet.</p>'; return; }
  box.innerHTML = list.map(q => {
    const answers = (q.teacher_answers || []).map(x => esc(x.answer_text)).join('<br>');
    return `<article class="question-item"><b>${esc(q.subject)}</b><p>${esc(q.question_text)}</p>` +
      (answers ? `<div class="answer"><b>Teacher:</b> ${answers}</div>` : '<small>Waiting for a teacher reply.</small>') +
      `</article>`;
  }).join('');
}
$('#quizForm').addEventListener('submit',e=>{e.preventDefault();if(!isStaff())return;quizzes.unshift({title:$('#quizTitle').value,className:$('#quizClass').value,question:$('#quizQuestion').value,options:[$('#optA').value,$('#optB').value,$('#optC').value],correct:+$('#correctOpt').value});e.target.reset();alert('Demo quiz published.');renderQuizzes();});
function renderQuizzes(){const box=$('#quizList');if(!currentUser){box.innerHTML='<div class="empty-state">Sign in to access practice activities.</div>';return;}const list=quizzes.filter(q=>currentUser.role==='staff'||currentUser.className==='External learner'||q.className===currentUser.className);if(!list.length){box.innerHTML='<div class="empty-state">No practice activities are available for this class yet.</div>';return;}box.innerHTML=list.map((q,i)=>`<article class="quiz-card"><span class="resource-tag">${esc(q.className)} · PRACTICE</span><h3>${esc(q.title)}</h3><p>${esc(q.question)}</p>${q.options.map((o,j)=>`<label><input type="radio" name="quiz-${i}" value="${j}"> ${String.fromCharCode(65+j)}. ${esc(o)}</label>`).join('')}<button class="btn btn-primary" data-check="${i}">Check answer</button><div class="quiz-result" id="result-${i}"></div></article>`).join('');box.querySelectorAll('[data-check]').forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.check,q=list[i],selected=box.querySelector(`input[name="quiz-${i}"]:checked`);$('#result-'+i).textContent=!selected?'Choose an answer first.':+selected.value===q.correct?'Correct! Well done.':'Not quite. Review your notes and try again.';}));}
function isStaff(){if(currentUser?.role!=='staff'){alert('Staff demonstration login required.');return false;}return true;}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function escAttr(v){return esc(v).replace(/`/g,'&#96;');}
