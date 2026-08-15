(() => {
  const $ = id => document.getElementById(id);
  const state = { user: null, type: null, today: new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()), entries: [] };
  const money = n => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(Number(n || 0));
  const showError = (msg, modal=false) => { const el=modal ? $('modalError') : $('error'); el.textContent=msg; el.hidden=!msg; };
  const escapeHtml = s => String(s).replace(/[&<>\\\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\\':'&#039;'}[c]));

  const render = (totals={money_in:0,money_out:0,left:0}) => {
    $('left').textContent=money(totals.left); $('totalIn').textContent=money(totals.money_in); $('totalOut').textContent=money(totals.money_out); $('totalLeft').textContent=money(totals.left);
    $('count').textContent=`${state.entries.length} record${state.entries.length===1?'':'s'}`;
    $('history').innerHTML='';
    if(!state.entries.length){ $('history').innerHTML='<div class="empty"><div class="empty-mark">₦</div><strong>Nothing written yet</strong><div>Tap <b>Money came in</b> or <b>Money went out</b> when something happens.</div></div>'; return; }
    state.entries.forEach(e=>{
      const row=document.createElement('div'); row.className='entry';
      const incoming=e.entry_type==='money_in';
      row.innerHTML=`<div class="entry-dot ${incoming?'dot-in':'dot-out'}">${incoming?'+':'−'}</div><div class="entry-main"><strong>${incoming?'Money came in':'Money went out'}</strong><span>${escapeHtml(e.note||'No note')}</span></div><div class="entry-amount ${incoming?'in-text':'out-text'}">${incoming?'+':'−'} ${money(e.amount)}</div>`;
      $('history').appendChild(row);
    });
  };

  async function api(url, options={}) {
    const r=await fetch(url, options);
    let j={};
    try { j=await r.json(); } catch (_) {}
    if(!r.ok) throw new Error(j.error || j.message || `Request failed (${r.status})`);
    return j;
  }

  async function load(){
    const j=await api('/api/entries?date='+encodeURIComponent(state.today));
    state.entries=j.entries||[]; render(j.totals);
  }

  function open(type){
    state.type=type;
    $('modal').dataset.entryType=type;
    $('modalTitle').textContent=type==='money_in'?'Money came in':'Money went out';
    $('modalHelp').textContent=type==='money_in'?'How much money did you receive?':'How much money did you spend?';
    $('amount').value=''; $('note').value=''; showError('',true); $('saveBtn').textContent='Save it'; $('saveBtn').disabled=false; $('modal').hidden=false;
    setTimeout(()=>$('amount').focus(),50);
  }
  function close(){ $('modal').hidden=true; }

  async function save(){
    const raw=$('amount').value.trim();
    const amount=Number(raw.replace(/[,₦\\s]/g,''));
    const note=$('note').value.trim();
    const entryType=state.type || $('modal').dataset.entryType;
    if(!entryType){ showError('Please open this form from Money came in or Money went out.',true); return; }
    if(!raw || !Number.isFinite(amount) || amount<=0){ showError('Please enter the money amount.',true); return; }
    if(note.length>160){ showError('Keep the note under 160 characters.',true); return; }

    const button=$('saveBtn'); button.disabled=true; button.textContent='Saving…'; showError('',true);
    try {
      const j=await api('/api/entries',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({entry_type:entryType,amount,note,entry_date:state.today})});
      if(!j.ok || !j.entry) throw new Error('The entry was not confirmed as saved.');
      close();
      await load();
    } catch(e) {
      showError(e.message || 'Could not save this entry.',true);
    } finally {
      button.disabled=false; button.textContent='Save it';
    }
  }

  async function init(){
    $('datePill').textContent=new Date(state.today+'T12:00:00').toLocaleDateString('en-NG',{day:'numeric',month:'short'});
    try {
      const s=await hatchable.auth.getSession(); state.user=s?.user||null;
      if(!state.user){ location.href='/login'; return; }
      await load(); $('loading').hidden=true; $('app').hidden=false;
    } catch(e) {
      $('loading').textContent='We could not open your money book. Please refresh and try again.'; showError(e.message);
    }
  }

  $('inBtn').onclick=()=>open('money_in');
  $('outBtn').onclick=()=>open('money_out');
  $('closeBtn').onclick=close;
  $('saveBtn').onclick=save;
  $('modal').onclick=e=>{if(e.target===$('modal'))close()};
  document.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>{$('amount').value=b.dataset.quick});
  $('signout').onclick=async()=>{await hatchable.auth.signOut();location.href='/login';};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)close()});
  init();
})();