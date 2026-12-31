import {questions as bank} from './practice-bank.js?v=dd12d4c90f72';

// A stale or mixed bank must never reintroduce unrelated chapters.
const questions = bank.filter(q => q.subject === '数学');

const chapters = [...new Set(questions.map(q => q.chapter))];
const chapterIcons = {'微积分':'∫','线性代数':'A','微分方程':'y′'};
const byId = new Map(questions.map(q => [q.id,q]));
const answered = (state,q) => Number.isInteger(state.answers[q.id]);
const missed = (state,q) => answered(state,q) && state.answers[q.id] !== 0;
const starred = (state,q) => state.stars.includes(q.id);
const link = chapter => chapter ? '#practice?' + new URLSearchParams({chapter}) : '#practice';

function el(tag,cls='',text='') {
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  return node;
}
function anchor(title,href,cls='') {
  const a=el('a',cls,title);
  a.href=href;
  return a;
}
function button(title,click,cls='') {
  const b=el('button',cls,title);
  b.type='button';
  b.onclick=click;
  return b;
}
function session(id) {
  const key='study-practice:1:'+id;
  const state={answers:{},orders:{},stars:[],last:{},recent:null};
  const notice=el('p','dr-hint','练习进度仅保存在此浏览器，按账号区分。');
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.answers && saved.orders && Array.isArray(saved.stars) && saved.last) Object.assign(state,saved);
  } catch { notice.textContent='未能读取本机练习进度。'; }
  function save() {
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch { notice.textContent='浏览器未能保存进度，请勿刷新。'; }
  }
  return {state,save,notice};
}

export function practiceSummary(id) {
  const {state,notice}=session(id);
  const side=el('aside','panel dr-summary');
  const recent=byId.get(state.recent);
  const done=questions.filter(q=>answered(state,q)).length;
  const top=el('div','dr-flex');
  top.append(el('h2','','数学练习'),anchor('全部题目 →','#practice','dr-link'));
  const progress=el('div','ui-progress');
  const ring=el('div','ui-ring',Math.round(done/questions.length*100)+'%');
  ring.style.setProperty('--arc',360*done/questions.length+'deg');
  ring.setAttribute('aria-hidden','true');
  const detail=el('div');
  const wrong=questions.filter(q=>missed(state,q)).length;
  detail.append(el('p','dr-total',done+' / '+questions.length+' 题已练习'),
    el('span','ui-caption',done?'正确 '+(done-wrong)+' 题 · 待复习 '+wrong+' 题':'选择章节开始练习'));
  progress.append(ring,detail);
  side.append(top,progress);
  if(recent) side.append(anchor('继续上次 · '+recent.chapter,link(recent.chapter)+'&q='+recent.id,'dr-continue'));
  const courses=el('div','dr-courses');
  for(const chapter of chapters) {
    const items=questions.filter(q=>q.chapter===chapter);
    const row=anchor(chapter,link(chapter),'dr-course');
    const mark=el('b','ui-subject',chapterIcons[chapter] || '∑');
    mark.setAttribute('aria-hidden','true');
    row.prepend(mark);
    row.append(el('span','',items.filter(q=>answered(state,q)).length+' / '+items.length));
    courses.append(row);
  }
  const tools=el('div','dr-filters');
  tools.append(anchor('错题 '+wrong,'#practice?set=wrong'),anchor('收藏 '+questions.filter(q=>starred(state,q)).length,'#practice?set=stars'));
  side.append(courses,tools,notice);
  return side;
}

function shuffled() {
  const order=[0,1,2,3];
  for(let i=3;i>0;i--){
    const k=Math.floor(Math.random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  return order;
}

export function practiceView(id,query) {
  if(query.has('subject')){
    if(query.get('subject')!=='数学'){
      query.delete('chapter');
      query.delete('q');
    }
    query.delete('subject');
    history.replaceState(null,'',query.size?'#practice?'+query:'#practice');
  }
  const {state,save,notice}=session(id);
  const main=el('main','dr-main');
  const set=query.get('set');
  const special=set==='wrong'||set==='stars';
  const chapter=!special&&chapters.includes(query.get('chapter'))?query.get('chapter'):'';
  const list=questions.filter(q=>set==='wrong'?missed(state,q):set==='stars'?starred(state,q):!chapter||q.chapter===chapter);
  // Preserve the original per-chapter and review resume keys.
  const scope=[chapter?'数学':'',chapter,special?set:''].join('/');
  const pending=new Set(set==='wrong'?list.map(q=>q.id):[]);
  const choice=q=>pending.has(q.id)?undefined:state.answers[q.id];
  const last=state.last[scope];
  const resume=byId.has(last)?last:!chapter&&!special?state.last['数学//']:undefined;
  let index=Math.max(0,list.findIndex(q=>q.id===(query.get('q')||resume)));
  const title=el('div','dr-flex');
  title.append(el('h1','','数学练习'),anchor('← 学习主页','#home','dr-link'));
  const tabs=el('div','dr-filters');
  for(const name of ['',...chapters]) tabs.append(anchor(name||'全部题目',link(name),!special&&name===chapter?'selected':''));
  tabs.append(anchor('错题回练','#practice?set=wrong',set==='wrong'?'selected':''),anchor('收藏夹','#practice?set=stars',set==='stars'?'selected':''));
  main.append(title,tabs);
  const body=el('div','dr-layout');
  main.append(body,notice);
  function go(i) {
    index=i;
    if(query.has('q')) {
      query.delete('q');
      history.replaceState(null,'','#practice?'+query);
    }
    render();
    if(body.getBoundingClientRect().top<0) body.scrollIntoView({block:'start'});
  }
  function render() {
    body.replaceChildren();
    const q=list[index];
    if(!q) {
      const empty=el('section','panel dr-empty');
      empty.append(el('h2','',set==='wrong'?'暂无待复习的错题':'还没有收藏的题目'),anchor('去练习 →','#practice','dr-link'));
      body.append(empty);
      return;
    }
    state.last[scope]=q.id;
    state.recent=q.id;
    const order=state.orders[q.id]??=shuffled();
    save();
    const current=choice(q);
    const article=el('article','panel dr-paper');
    const head=el('div','dr-flex');
    const star=button(starred(state,q)?'★ 已收藏':'☆ 收藏',()=>{
      if(starred(state,q)){
        state.stars=state.stars.filter(x=>x!==q.id);
        if(set==='stars'){list.splice(index,1);index=Math.max(0,Math.min(index,list.length-1));}
      } else state.stars.push(q.id);
      save(); render();
    },'dr-star');
    star.setAttribute('aria-pressed',String(starred(state,q)));
    head.append(el('span','',q.subject+'  /  '+q.chapter),star);
    article.append(head,el('h2','dr-question',(index+1)+'. '+q.title));
    const slots=[];
    function value(text,cls){
      const span=el('span',cls,text);
      if(q.formula) slots.push([span,text]);
      return span;
    }
    if(q.formula)article.append(value(q.formula,'dr-formula'));
    const options=el('div','dr-options');
    order.forEach((a,pos)=>{
      const pick=button('',()=>{
        pending.delete(q.id);
        state.answers[q.id]=a;
        render();
        body.querySelector('.dr-next')?.focus({preventScroll:true});
      },current===undefined?'':a===0?'correct':a===current?'incorrect':'');
      pick.append(el('span','dr-letter','ABCD'[pos]),value(q.options[a],'dr-value'));
      pick.disabled=current!==undefined;
      options.append(pick);
    });
    article.append(options);
    if(current!==undefined){
      const explanation=el('div','dr-explain');
      explanation.setAttribute('role','status');
      explanation.append(el('strong',current?'bad':'',current?'正确答案为 '+('ABCD'[order.indexOf(0)]):'回答正确'),el('p','',q.explanation),
        button('再做一次',()=>{pending.add(q.id);render()},'dr-link'));
      article.append(explanation);
    }
    const controls=el('div','dr-flex');
    const prev=button('上一题',()=>go(index-1),'secondary-link');
    prev.disabled=index===0;
    const done=list.filter(x=>choice(x)!==undefined).length;
    const next=button(index===list.length-1?(done===list.length?'查看小结':'继续未答题'):'下一题 →',()=>{
      if(index<list.length-1)return go(index+1);
      const open=list.findIndex(x=>choice(x)===undefined);
      if(open>=0)return go(open);
      const n=list.filter(x=>choice(x)===0).length;
      article.replaceChildren(el('h2','','本组答对 '+n+' / '+list.length+' 题'),el('p','dr-hint','点击答题卡上的题号可以回看解析。'),
        anchor(n===list.length?'回到主页':'回练错题',n===list.length?'#home':'#practice?set=wrong','primary-link'));
    },'primary-link dr-next');
    controls.append(prev,next);
    article.append(controls);
    const aside=el('aside','panel dr-map');
    const grid=el('div','dr-grid');
    list.forEach((x,i)=>{
      const c=choice(x);
      const b=button(String(i+1),()=>go(i),c===undefined?'':c===0?'correct':'incorrect');
      b.setAttribute('aria-label','第 '+(i+1)+' 题，'+(c===undefined?'未作答':c===0?'正确':'错误'));
      if(i===index)b.setAttribute('aria-current','step');
      grid.append(b);
    });
    aside.append(el('h2','','答题卡'),el('p','dr-hint','已答 '+done+' / '+list.length+' 题'),grid,el('p','dr-hint','按 1–4 选择答案，按 Enter 继续。'));
    body.append(article,aside);
    if(slots.length) window.MathJax?.startup?.promise?.then(()=>{
      if(!article.isConnected)return;
      for(const [node,latex] of slots)node.replaceChildren(window.MathJax.tex2svg(latex,{display:false}));
      window.MathJax.startup.document.updateDocument();
    }).catch(()=>{notice.textContent='数学排版未加载，当前显示公式源码。'});
  }
  render();
  const keys=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||!main.isConnected)return;
    if(/^[1-4]$/.test(e.key))body.querySelectorAll('.dr-options button')[Number(e.key)-1]?.click();
    if(e.key==='Enter'&&e.target===document.body)body.querySelector('.dr-next')?.click();
  };
  document.addEventListener('keydown',keys);
  window.addEventListener('hashchange',()=>document.removeEventListener('keydown',keys),{once:true});
  return main;
}
