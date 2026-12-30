const $ = s => document.querySelector(s);
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today = () => new Date().toLocaleDateString('en-CA');
const CATS = ['Food','Travel','Education','Shopping','Entertainment','Bills','Other'];

let S = {
  plan: {total:5000, need:1500, save:1000, pri:'Balanced', food:1500, fun:500, buffer:500},
  exp: [{note:'Canteen',amt:420,cat:'Food',date:today()},{note:'Bus pass',amt:300,cat:'Travel',date:today()},{note:'Notes printout',amt:120,cat:'Education',date:today()}],
  goals: [{name:'New laptop',target:45000,saved:9000,date:'2027-12-01'}]
};
try { S = JSON.parse(localStorage.getItem('minimoney')) || S; } catch {}
const persist = () => { try { localStorage.setItem('minimoney', JSON.stringify(S)); } catch {} };

/* Budget logic: keep pure so it can move to Flask */
function split({total, need, save, pri}) {
  const left = total - need - save;
  const [f, n] = {'Balanced':[.6,.2], 'Emergency fund':[.55,.1], 'Saving for a goal':[.55,.15]}[pri];
  const food = Math.max(0, Math.round(left * f)), fun = Math.max(0, Math.round(left * n));
  return {food, fun, buffer: Math.max(0, left - food - fun)};
}

const bar = (label, val, max) => {
  const p = max > 0 ? Math.round(val / max * 100) : 0;
  return `<div>${esc(label)}: <b>${inr(val)}</b> of ${inr(max)} (${p}%)<div class="bar"><i class="${p>=80?'hot':''}" style="width:${Math.min(p,100)}%"></i></div></div>`;
};
const field = (name, label, value='', type='number', extra='min="0" step="any"') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${type==='number'?extra:''} required></label>`;
const select = (name, label, opts, sel) =>
  `<label>${label}<select name="${name}">${opts.map(o=>`<option ${o===sel?'selected':''}>${o}</option>`).join('')}</select></label>`;

const LESSONS = [
 ['Needs vs wants','Basics','A need keeps life running (mess fee, bus). A want is nice to have. Pay needs first.'],
 ['Saving basics','Basics','Move savings aside when money arrives, not from whatever survives the month.'],
 ['Emergency fund','Basics','Money for surprises like repairs or medical costs. Keep it easy to reach.'],
 ['Compound interest','Growth','Interest earns interest. Example only: ₹100 at 10% a year becomes ₹110, then ₹121.'],
 ['FD and RD','Banking','FD: one deposit for a fixed tenure. RD: a fixed amount deposited regularly. Check early-withdrawal terms.'],
 ['Mutual funds','Investing','Many people pool money into a basket of investments. Value can fall as well as rise.'],
 ['SIP','Investing','A way to invest a fixed amount at intervals. Returns are not guaranteed.'],
 ['Risk and return','Investing','Higher possible return usually means higher risk. Think about when you need the money.']
];
const OPTIONS = [
 ['Savings account','Daily access','Low','Easy','None usually','Interest and minimum balance terms vary'],
 ['Fixed deposit','Park a lump sum','Low','Limited','Chosen tenure','Early withdrawal may cost you'],
 ['Recurring deposit','Save monthly','Low','Limited','Chosen period','Missed deposits may be penalised'],
 ['Mutual fund','Long-term goals','Market-linked','Depends on fund','Some have lock-in','Value can go down'],
 ['SIP','Regular investing','Same as the fund','Depends on fund','Depends on fund','A method, not a product; no assured return'],
 ['Emergency reserve','Surprises','Keep low','High','None','Keep it out of risky investments']
];

let page = 'Home', filter = 'All', from = '', to = '', topic = 'All', editing = -1;
let chat = [['bot','Yo, I’m MiniMate 👋 Ask me about budgets, saving, FD, RD or SIP.']];

const PAGES = {
 Home() {
  const p = S.plan, month = S.exp.filter(e => e.date.startsWith(today().slice(0,7)));
  const spent = month.reduce((a,e)=>a+e.amt,0), spendable = p.total - p.save;
  const by = CATS.map(c => [c, month.filter(e=>e.cat===c).reduce((a,e)=>a+e.amt,0)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  return `<div class="card hero"><h1>No cap, know where your money goes.</h1><div class="big">${inr(spendable-spent)}</div><p>left to spend this month, savings already set aside</p><button class="main" data-go="Plan">Make My Money Plan ✨</button></div>
  <div class="grid"><div class="card"><h3>Budget check</h3>${bar('Spent',spent,spendable)}<p>${spent>spendable*.8?'Heads up: over 80% used. Pause the wants for a bit.':'Vibe check passed ✅'}</p></div>
  <div class="card"><h3>Where it went</h3>${by.map(([c,v])=>bar(c,v,spent)).join('')||'Nothing logged yet.'}<p>${by[0]?'Top category: '+by[0][0]:''}</p></div></div>`;
 },
 Plan() {
  const p = S.plan, short = p.need + p.save - p.total;
  const used = p.need + p.save + p.food + p.fun + p.buffer;
  return `<h1>Make My Money Plan</h1><form id="plan">${field('total','Money this month (₹)',p.total)}${field('need','Essentials (₹)',p.need)}${field('save','Savings target (₹)',p.save)}${select('pri','Priority',['Balanced','Emergency fund','Saving for a goal'],p.pri)}<button class="main">Build plan</button></form>
  ${short>0?`<div class="card hero">Short by ${inr(short)}. Lower the savings target or essentials, or add income.</div>`:
  `<div class="card"><p>Essentials and savings come first. The remaining ${inr(p.total-p.need-p.save)} is split by your priority. Edit any amount.</p><form id="adjust">${field('food','Food and travel',p.food)}${field('fun','Personal',p.fun)}${field('buffer','Emergency buffer',p.buffer)}<button>Save changes</button></form><p><b>${used===p.total?'Every rupee has a job 🎯':used>p.total?'Over by '+inr(used-p.total):inr(p.total-used)+' not assigned yet'}</b></p></div>`}`;
 },
 Spend() {
  const e = S.exp[editing] || {note:'',amt:'',cat:'Food',date:today()};
  const list = S.exp.map((x,i)=>[x,i]).filter(([x]) => (filter==='All'||x.cat===filter) && (!from||x.date>=from) && (!to||x.date<=to));
  return `<h1>Spill the spends 🧾</h1><form id="exp">${field('note','What was it?',e.note,'text')}${field('amt','Amount (₹)',e.amt,'number','min="1" step="any"')}${select('cat','Category',CATS,e.cat)}${field('date','Date',e.date,'date')}<button class="main">${editing<0?'Add expense':'Update expense'}</button></form>
  <div class="card"><form>${select('filter','Category',['All',...CATS],filter)}<label>From<input type="date" name="from" value="${from}"></label><label>To<input type="date" name="to" value="${to}"></label></form><b>Total: ${inr(list.reduce((a,[x])=>a+x.amt,0))}</b>
  ${list.map(([x,i])=>`<div class="row"><span><b>${esc(x.note)}</b><br>${x.cat}, ${x.date}</span><span>${inr(x.amt)} <button data-edit="${i}">Edit</button> <button data-del="exp:${i}">Delete</button></span></div>`).join('')||'<p>No expenses here. Add one above.</p>'}</div>`;
 },
 Goals() {
  return `<h1>Manifest it (with a plan) 🌱</h1><form id="goal">${field('name','Goal','','text')}${field('target','Target (₹)','','number','min="1"')}${field('saved','Saved so far (₹)',0)}${field('date','Target date','','date')}<button class="main">Add goal</button></form><div class="grid">${S.goals.map((g,i)=>{
   const rest = Math.max(0,g.target-g.saved), months = Math.ceil((new Date(g.date)-new Date())/2.63e9);
   return `<div class="card"><h3>${esc(g.name)}</h3>${bar('Saved',g.saved,g.target).replace('class="hot"','class=""')}<p>${!rest?'Goal unlocked 🏆':months>0?inr(rest/months)+' a month until '+g.date:'Target date passed, '+inr(rest)+' to go'}</p><form data-add="${i}">${field('more','Add (₹)','','number','min="1"')}<button>Add money</button></form><button data-del="goals:${i}">Delete goal</button></div>`}).join('')}</div>`;
 },
 Learn() {
  return `<h1>Money School 🎓</h1><form>${select('topic','Topic',['All','Basics','Growth','Banking','Investing'],topic)}</form><div class="grid">${LESSONS.filter(l=>topic==='All'||l[1]===topic).map(l=>`<details class="card"><summary><b>${l[0]}</b></summary><p>${l[2]}</p></details>`).join('')}</div>`;
 },
 Explore() {
  const K = ['Purpose','Risk','Access','Tenure or lock-in','Watch out'];
  return `<h1>Compare your options 🔍</h1><p>General information. Verify current terms with the provider.</p><div class="grid">${OPTIONS.map(o=>`<div class="card"><h3>${o[0]}</h3>${K.map((k,i)=>`<p><b>${k}:</b> ${o[i+1]}</p>`).join('')}</div>`).join('')}</div>`;
 },
 MiniMate() {
  return `<h1>MiniMate 🤖</h1><div class="card"><div class="chat" aria-live="polite">${chat.map(([w,t])=>`<div class="msg ${w==='me'?'me':''}">${esc(t)}</div>`).join('')}</div><p>${['What is SIP?','What is an emergency fund?','FD vs RD?'].map(q=>`<button data-ask="${q}">${q}</button>`).join(' ')}</p><form id="ask">${field('q','Your question','','text')}<button class="main">Send</button></form></div>`;
 }
};

/* Mock reply. Later: fetch('/api/chat', {method:'POST', ...}) */
async function getReply(q) {
  await new Promise(r => setTimeout(r, 500));
  const rules = [[/\bsip\b/i,6],[/emergency/i,2],[/\b(fd|rd)\b/i,4],[/mutual/i,5],[/compound/i,3],[/risk/i,7],[/need|want/i,0],[/sav|budget/i,1]];
  const hit = rules.find(r => r[0].test(q));
  return hit ? LESSONS[hit[1]][2] : 'Not sure about that one. Try asking about saving, SIP, FD, RD or emergency funds.';
}
async function ask(q) {
  chat.push(['me',q], ['bot','typing…']); render();
  const slot = chat.length - 1;
  chat[slot][1] = await getReply(q);
  if (page === 'MiniMate') render();
}

function render() {
  $('#nav').innerHTML = Object.keys(PAGES).map(n=>`<button data-go="${n}" class="${n===page?'on':''}">${n}</button>`).join('');
  $('#view').innerHTML = PAGES[page]();
}
document.addEventListener('click', ev => {
  const d = ev.target.closest('button')?.dataset; if (!d) return;
  if (d.go) { page = d.go; editing = -1; render(); }
  if (d.edit) { editing = +d.edit; render(); scrollTo(0,0); }
  if (d.del) { const [k,i] = d.del.split(':'); S[k].splice(+i,1); editing = -1; persist(); render(); }
  if (d.ask) ask(d.ask);
});
document.addEventListener('change', ev => {
  const {name, value} = ev.target;
  if (name==='filter') filter = value; else if (name==='from') from = value; else if (name==='to') to = value; else if (name==='topic') topic = value; else return;
  render();
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, v = Object.fromEntries(new FormData(f));
  for (const k of ['total','need','save','food','fun','buffer','amt','target','saved','more']) if (k in v) v[k] = +v[k];
  if (f.id==='ask') return v.q.trim() && ask(v.q.trim());
  if (f.id==='plan') S.plan = {...v, ...split(v)};
  if (f.id==='adjust') Object.assign(S.plan, v);
  if (f.id==='exp') { editing<0 ? S.exp.unshift(v) : S.exp[editing] = v; editing = -1; }
  if (f.id==='goal') S.goals.push(v);
  if (f.dataset.add) S.goals[f.dataset.add].saved += v.more;
  persist(); render();
});
render();
