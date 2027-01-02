import {practiceSummary,practiceView} from './practice.js?v=479b9eb7d242';
import {createPopover} from './popover.js?v=e58eb6802b21';
import { StudyAPI } from './api.js?v=f0f5bcf4a0b5';
import { renderContent } from './content-renderer.js?v=edd2393898db';
import { noteMetadata, encodeMetadata, setupTagPicker } from './editor-helpers.js?v=7a616093ee5b';
import { readDocument, writeDocument } from './note-document.js?v=e9839e3b1b60';
import {createMathPreview} from './latex-next-preview.js?v=74e52f382e0f';
import {mountLatexWorkbench,mountWriterTools} from './latex-next-workbench.js?v=9a5515ceabb8';

const view=document.getElementById('site-view');
let api, currentProfile, revision=0, activeDraftBackup=null, flushDraft=null;
const pendingDrafts = new Set();
function trackDraft(token, pending) {
  if (pending) pendingDrafts.add(token);
  else pendingDrafts.delete(token);
  document.documentElement.toggleAttribute('data-draft-pending',pendingDrafts.size>0);
  if (!pendingDrafts.size) window.dispatchEvent(new Event('study-draft-settled'));
}
const element=(tag,text,className)=>{const node=document.createElement(tag);node.textContent=text || '';if(className)node.className=className;return node;};
const readPreviews=new WeakMap();
const renderFormulaPreview=(target,value)=>{
  let preview=readPreviews.get(target);
  if(!preview){preview=createMathPreview(target);readPreviews.set(target,preview);}
  preview.render(typeof value==='string'?readDocument(value):value);
};
// Only these UI symbols use the navigation stroke styles.
const symbols = {
  system:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 3v18M15 5v14m3-12v10',
  light:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  dark:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  home:'M3 10 12 2l9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  practice:'M21 12a9 9 0 1 1-9-9M8 11l4 4 9-11',
  plaza:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  content:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  accounts:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a7 6 0 0 1 14 0M18 9h5m-2.5-2.5v5',
  write:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M9 15l1-4 9-9 3 3-9 9Z',
  note:'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h8m-8 4h8m-8 4h5',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7',
  next:'M9 5l7 7-7 7',
};
function symbol(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','ui-icon icon-'+name);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',symbols[name]);
  svg.append(path);
  return svg;
}
const appearanceLabels={system:'跟随系统',light:'浅色',dark:'深色'};
function updateAppearanceControl(root=document) {
  const trigger=root.querySelector('.appearance-trigger');
  if(!trigger)return;
  const mode=document.documentElement.dataset.appearance||'system';
  trigger.replaceChildren(symbol(mode));
  trigger.title='外观 · '+appearanceLabels[mode];
  trigger.setAttribute('aria-label',trigger.title);
  root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)));
}
document.addEventListener('appearancechange',()=>updateAppearanceControl());
function appearanceControl() {
  const host=element('div','','appearance');
  const trigger=element('button','','appearance-trigger');
  trigger.type='button';
  trigger.setAttribute('aria-controls','appearance-list');
  trigger.setAttribute('aria-expanded','false');
  const panel=element('div','','appearance-panel');
  panel.id='appearance-list';
  panel.hidden=true;
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','外观');
  const pop=createPopover({panel,triggers:[trigger],
    onOpen(){panel.hidden=false;trigger.setAttribute('aria-expanded','true')},
    onClose(){
      const restore=panel.contains(document.activeElement);
      panel.hidden=true;trigger.setAttribute('aria-expanded','false');
      if(restore)trigger.focus({preventScroll:true});
    }
  });
  trigger.onclick=()=>pop.toggle();
  for(const [mode,label] of Object.entries(appearanceLabels)){
    const item=element('button',label);
    item.type='button';item.dataset.mode=mode;item.prepend(symbol(mode));
    item.onclick=()=>{
      document.dispatchEvent(new CustomEvent('chooseappearance',{detail:mode}));
      pop.close();
    };
    panel.append(item);
  }
  host.append(trigger,panel);
  updateAppearanceControl(host);
  return host;
}
// Fine contour lines behind the sign-in form, with an unobstructed center.
function horizon() {
  const ns='http://www.w3.org/2000/svg';
  const art=document.createElementNS(ns,'svg');
  art.setAttribute('class','horizon');
  art.setAttribute('viewBox','0 0 1440 900');
  art.setAttribute('preserveAspectRatio','none');
  art.setAttribute('aria-hidden','true');
  for(let i=0;i<26;i++) {
    const curve=document.createElementNS(ns,'path');
    curve.setAttribute('d',`M-20 ${305+i*13} C225 ${335+i*3} 290 ${665-i*4} 580 ${620+i*6} M860 ${530+i*5} C1150 ${460+i*9} 1210 ${150+i*2} 1460 ${165+i*14}`);
    art.append(curve);
  }
  return art;
}
function authView(mode) {
  const setup=mode==='setup',signup=mode==='signup';
  document.body.className='auth-body';
  view.className='auth-layout';
  view.innerHTML=`<section class="auth-card"><h1>${setup?'创建管理员账号':signup?'创建你的账号':'往则成'}</h1><p class="auth-intro">${setup?'使用管理员创建码设置管理员账号。':signup?'加入往则成，开始记录与练习。':'登录以继续学习'}</p><form id="login-form">${setup?'<label for="setup-key">账号创建码</label><input id="setup-key" name="setupKey" type="password" required autocomplete="off" maxlength="100">':''}<label for="username">用户名</label><input id="username" name="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.-]{3,32}" autocomplete="username"><label for="password">密码</label><input id="password" name="password" type="password" required minlength="8" maxlength="128" autocomplete="${setup||signup?'new-password':'current-password'}">${setup||signup?'<p class="field-hint">至少 8 个字符，不要求字母、数字或大小写组合。</p><label for="confirm-password">再次输入密码</label><input id="confirm-password" name="confirmPassword" type="password" required minlength="8" maxlength="128" autocomplete="new-password">':''}<p id="form-message" class="auth-message" role="status" aria-live="polite"></p><button type="submit" class="auth-submit">${setup||signup?'创建账号并进入':'登录'}</button></form><a class="auth-help" href="${setup||signup?'#login':'#signup'}">${setup||signup?'已有账号？返回登录':'首次使用？创建新账号'}</a>${!signup&&!setup?'<a class="auth-help" href="#setup">管理员创建入口</a>':''}</section>`;
  view.prepend(appearanceControl());
  view.prepend(horizon());
  view.classList.toggle('sign-in',!setup&&!signup);
  view.querySelector('#username').placeholder='输入用户名';
  view.querySelector('#password').placeholder='输入密码';
  document.getElementById('login-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const form=event.currentTarget,fields=new FormData(form),button=form.querySelector('button'),message=document.getElementById('form-message');
    if(setup && fields.get('password')!==fields.get('confirmPassword')) {message.textContent='两次输入的密码不一致。';return;}
    button.disabled=true;message.textContent='';
    try {
      if(setup) await api.create(fields.get('username'),fields.get('password'),fields.get('setupKey'));
      else if(signup) await api.create(fields.get('username'),fields.get('password'));
      currentProfile=await api.login(fields.get('username'),fields.get('password'));
      form.reset();location.hash='home';
    } catch(error) {message.textContent=error.message;}
    finally {button.disabled=false;}
  });
}
function header(profile) {
  const top=document.createElement('header');top.className='topbar';
  const nav=document.createElement('nav');nav.setAttribute('aria-label','主导航');
  const home=element('a','学习主页');home.href='#home';nav.append(home);
  const practice=element('a','练习室');practice.href='#practice';nav.append(practice);
  const content=element('a','我的笔记');content.href='#content';nav.append(content);
  const plaza=element('a','广场');plaza.href='#plaza';nav.append(plaza);
  if(profile.role==='owner') {
    const accounts=element('a','账号管理');accounts.href='#accounts';nav.append(accounts);
  }
  const active=location.hash.split('?')[0]||'#home';
  const current=active==='#editor'?'#content':active.startsWith('#note/')?'#plaza':
    ['#login','#signup','#setup'].includes(active)?'#home':active;
  for(const a of nav.children) {
    a.prepend(symbol(a.hash.slice(1)));
    if(a.hash===current)a.setAttribute('aria-current','page');
  }
  top.append(nav);
  const menu=element('div','','account-menu');menu.append(element('span',profile.username));
  const logout=element('button','退出登录');logout.id='logout-button';logout.type='button';
  logout.addEventListener('click',async()=>{logout.disabled=true;try{await api.logout();}catch{}currentProfile=null;location.hash='login';await show();});
  const avatar=element('b',Array.from(profile.username)[0]?.toUpperCase(),'ui-avatar');
  avatar.setAttribute('aria-hidden','true');
  menu.prepend(avatar);
  menu.append(appearanceControl(),logout);top.append(menu);
  return top;
}
async function homeView(profile,run) {
  const notes=await api.myNotes(),content={notes};
  if(run!==revision) return;
  document.body.className='';view.className='';
  view.replaceChildren(document.getElementById('home-template').content.cloneNode(true));
  view.querySelector('.topbar').replaceWith(header(profile));
  renderContent({...content,notes:content.notes.map(note=>{const meta=noteMetadata(note.date,note.status);return {...note,meta,date:[meta.date,...meta.tags].filter(Boolean).join(' · '),noteStatus:meta.status};})});
  const welcome=view.querySelector('.page-heading');
  const main=view.querySelector('#main');
  main.classList.add('dr-home');
  const drafts=notes.filter(note=>noteMetadata(note.date,note.status).status==='draft').length;
  const intro=welcome.firstElementChild;
  intro.querySelector('.eyebrow').textContent=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long'}).format(new Date());
  intro.append(element('p',notes.length+' 篇笔记　·　'+drafts+' 篇编辑中　·　'+(notes.length-drafts)+' 篇已完成','ui-caption'));
  main.querySelector('.section-number').remove();
  main.querySelector('.panel-foot').remove();
  main.querySelectorAll('.note-item').forEach(item=>item.append(symbol('next')));
  const actions=element('div','','home-actions');
  const create=element('a','新建笔记','primary-link');create.prepend(symbol('write'));create.href='#editor';
  const manage=element('a','我的笔记','secondary-link');manage.href='#content';
  actions.append(manage,create);
  welcome.querySelector('.heading-label').replaceWith(actions);
  main.querySelector('.workspace').append(practiceSummary(profile.id));
  const tagCounts=new Map();for(const note of notes)for(const tag of noteMetadata(note.date).tags)tagCounts.set(tag,(tagCounts.get(tag)||0)+1);
  if(tagCounts.size){const tags=element('div','','home-tag-strip');tags.append(element('span','常用标签'));for(const [tag,count] of [...tagCounts].sort((a,b)=>b[1]-a[1]).slice(0,8)){const link=element('a',`${tag} · ${count}`,'tag-chip');link.href='#content?tag='+encodeURIComponent(tag);tags.append(link);}welcome.after(tags);}
  try {const prefix=`study-draft:${profile.id}:`;let backup=null;for(let index=0;index<localStorage.length;index++){const key=localStorage.key(index);if(key?.startsWith(prefix)){const candidate=JSON.parse(localStorage.getItem(key)||'null');if(candidate?.values?.summary||candidate?.values?.title){backup=candidate;break;}}}if(backup){const banner=element('a','检测到尚未同步的本地内容，点击恢复。','draft-recovery');banner.href=backup.noteId?'#editor?edit='+encodeURIComponent(backup.noteId):'#editor?restore=1';welcome.after(banner);}}catch{}
  const savedScroll=sessionStorage.getItem('study-home-scroll');
  if(savedScroll!==null){sessionStorage.removeItem('study-home-scroll');requestAnimationFrame(()=>window.scrollTo(0,Number(savedScroll)||0));}
}
function contentList(items,{filters,emptyText}) {
  const list=element('ul','','manage-list');
  if(!items.length) {list.append(element('li',emptyText,'manage-empty'));return list;}
  for(const {note:item,meta,visibility} of items) {
    const row=element('li','','manage-row'),open=element('a','','note-management-link');
    open.href='#editor?edit='+encodeURIComponent(item.id)+(filters.size?'&'+filters:'');
    open.addEventListener('click',()=>history.replaceState({listY:window.scrollY},''));
    open.append(element('strong',item.title),element('p',(item.summary||readDocument(item.body).source||'').slice(0,180)||'暂无正文'));
    const info=element('div','','note-list-meta');
    for(const tag of meta.tags) info.append(element('span',tag,'tag-chip tag-chip-static'));
    info.append(element('span',meta.status==='draft'?'编辑中':'已完成',meta.status==='draft'?'status-badge draft-badge':'status-badge'));
    info.append(element('span',visibility==='public'?'公开':'私密','status-badge'));
    const modified=new Date(item.updated_at||item.created_at);
    if(Number.isFinite(modified.getTime())) {
      const time=element('time',modified.toLocaleString('zh-CN',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}),'note-meta');
      time.dateTime=modified.toISOString();info.append(time);
    }
    open.append(info);
    const remove=element('button','删除','danger-button');remove.type='button';remove.addEventListener('click',async()=>{if(!confirm(`确定删除“${item.title}”吗？`))return;remove.disabled=true;try{await api.deleteNote(item.id);await show();}catch(error){remove.disabled=false;alert(error.message);}});
    remove.setAttribute('aria-label','删除笔记：'+item.title);
    remove.title='删除笔记';remove.replaceChildren(symbol('trash'));
    row.append(open,remove);list.append(row);
  }
  return list;
}
// Keep tag, status and visibility in the hash so Back and refresh restore the list.
function libraryHash(filters) {
  const params=new URLSearchParams();
  for(const key of ['tag','status','visibility']) {
    const value=filters.get(key);
    if(value)params.set(key,value);
  }
  return '#content'+(params.size?'?'+params:'');
}

async function contentManagerView(profile,run,query) {
  const notes=await api.myNotes();
  if(run!==revision)return;
  document.body.className='';view.className='';view.replaceChildren(header(profile));
  const main=element('main','','content-main notes-library');
  main.innerHTML=`
    <div class="library-heading">
      <h1>我的笔记</h1>
      <span id="note-count" role="status"></span>
    </div>
    <div class="library-filters">
      <div id="filter-status" class="library-tabs" role="group" aria-label="笔记状态"></div>
      <div class="library-tools">
        <div id="filter-visibility" role="group" aria-label="可见性"></div>
        <label class="library-tag">
          <select id="filter-tag" aria-label="按标签筛选"><option value="">全部标签</option></select>
        </label>
      </div>
    </div>
    <section aria-labelledby="recent-heading">
      <div class="library-sort"><h2 id="recent-heading">最近编辑</h2><button type="button" id="clear-filters" hidden>清除筛选</button></div>
      <div id="manage-notes"></div>
    </section>`;
  view.append(main);
  const filterTag=main.querySelector('#filter-tag'),listRoot=main.querySelector('#manage-notes');
  const clear=main.querySelector('#clear-filters'),count=main.querySelector('#note-count');
  const tagCounts=new Map();
  const entries=notes.map(note=>{
    const meta=noteMetadata(note.date,note.status);
    for(const tag of new Set(meta.tags))tagCounts.set(tag,(tagCounts.get(tag)||0)+1);
    const visibility=meta.status==='published'&&note.visibility==='public'?'public':'private';
    return {note,meta,visibility};
  });
  for(const [tag,n] of [...tagCounts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'))) {
    filterTag.add(new Option(tag+' · '+n,tag));
  }
  const filters=new URLSearchParams();
  if(tagCounts.has(query.get('tag')))filters.set('tag',query.get('tag'));
  filterTag.value=filters.get('tag')||'';
  const controls=[];
  function addFilters(key,options) {
    const group=main.querySelector('#filter-'+key);
    if(options.some(([value])=>value&&query.get(key)===value))filters.set(key,query.get(key));
    for(const [value,label,total] of options) {
      const button=element('button',label);
      button.type='button';button.dataset.value=value;
      button.append(element('span',String(total)));
      button.addEventListener('click',()=>{
        if(!value || (key==='visibility' && filters.get(key)===value))filters.delete(key);
        else filters.set(key,value);
        render();
      });
      controls.push({key,value,button});group.append(button);
    }
  }
  const drafts=entries.filter(e=>e.meta.status==='draft').length;
  const shared=entries.filter(e=>e.visibility==='public').length;
  addFilters('status',[['','全部',entries.length],['draft','编辑中',drafts],['published','已完成',entries.length-drafts]]);
  addFilters('visibility',[['private','私密',entries.length-shared],['public','公开',shared]]);
  function render() {
    for(const {key,value,button} of controls)button.setAttribute('aria-pressed',String((filters.get(key)||'')===value));
    const filtered=entries.filter(({meta,visibility})=>
      (!filterTag.value||meta.tags.includes(filterTag.value))&&
      (!filters.has('status')||filters.get('status')===meta.status)&&
      (!filters.has('visibility')||filters.get('visibility')===visibility));
    count.textContent=filters.size?'筛选出 '+filtered.length+' 篇':'共 '+filtered.length+' 篇';
    clear.hidden=!filters.size;
    const hash=libraryHash(filters);
    if(location.hash!==hash)history.replaceState(null,'',hash);
    const list=contentList(filtered,{filters,emptyText:notes.length?'没有符合筛选条件的笔记。':'还没有笔记。'});
    if(!notes.length) {
      const home=element('a','前往学习主页','dr-link');home.href='#home';
      list.firstElementChild.append(home);
    }
    listRoot.replaceChildren(list);
  }
  filterTag.onchange=()=>{
    if(filterTag.value)filters.set('tag',filterTag.value);else filters.delete('tag');
    render();
  };
  clear.onclick=()=>{for(const key of [...filters.keys()])filters.delete(key);filterTag.value='';render();};
  render();
  const y=history.state?.listY||0;
  requestAnimationFrame(()=>{if(run===revision)window.scrollTo({top:y,behavior:'instant'})});
}
async function editorView(profile,run,editId='',restore=false,back='#content') {
  const notes=await api.myNotes();if(run!==revision)return;
  document.body.className='editor-page';view.className='';
  const top=header(profile),nav=top.querySelector('nav');
  nav.className='page-heading';
  nav.innerHTML='<a class="secondary-link" aria-current="page">我的笔记</a><h1 id="editor-title">新建笔记</h1>';
  nav.querySelector('a').href=back;
  nav.querySelector('a').prepend(symbol('next'));
  view.replaceChildren(top);
  const main=element('main','','content-main editor-main');
  main.innerHTML=`
      <form id="note-form" class="content-form note-editor-form">
        <div class="writer-ribbon"></div>
        <section class="editor-panel">
          <input id="note-title" name="title" maxlength="100" aria-label="笔记标题" placeholder="请输入标题（最多 100 个字）">
          <div id="note-workbench-root"></div>
        </section>
        <div class="editor-footer">
          <details class="note-settings">
            <summary>发布设置</summary>
            <div class="settings-body">
              <div class="tag-picker" id="tag-picker"></div>
              <div class="form-split">
                <div><label for="note-date">日期</label><input id="note-date" name="date" type="date"></div>
                <div><label for="note-visibility">完成后可见性</label><select id="note-visibility" name="visibility"><option value="private">私密</option><option value="public">公开到广场</option></select></div>
              </div>
            </div>
          </details>
          <output class="word-count" aria-live="off">字数：0</output>
          <p class="form-status" role="status">草稿自动保存</p>
          <div class="editor-actions">
            <button class="secondary-link" id="writer-preview" type="button" aria-pressed="false">预览</button>
            <button class="auth-submit" id="complete-note" type="button">完成</button>
          </div>
        </div>
      </form>`;
  window.scrollTo({top:0,behavior:'instant'});
  const workbenchRoot=main.querySelector('#note-workbench-root');
  view.append(main);
  const form=main.querySelector('#note-form'),titleInput=form.elements.title,dateInput=form.elements.date,visibilityInput=form.elements.visibility,status=form.querySelector('.form-status'),tagRoot=main.querySelector('#tag-picker'),tagPicker=setupTagPicker(tagRoot,notes.flatMap(note=>noteMetadata(note.date).tags));
  let doc={source:'',marks:[],mathColors:[]},historyStack=[{source:'',marks:[],mathColors:[]}],historyIndex=0;
  const snapshot=()=>({source:doc.source,formats:[...(doc.formats||[])],marks:doc.marks.map(mark=>({...mark})),mathColors:doc.mathColors.map(mark=>({...mark}))});
  const record=()=>{historyStack.splice(historyIndex+1);historyStack.push(snapshot());if(historyStack.length>200)historyStack.shift();historyIndex=historyStack.length-1;};
  const workbench=mountLatexWorkbench(workbenchRoot,{document:doc,onChange:next=>{doc=next;record();tools.refresh();workbenchRoot.dispatchEvent(new Event('input',{bubbles:true}));}});
  const summary=workbenchRoot,preview=workbench.previewHost;
  top.addEventListener('pointerdown',()=>{form.querySelector('.note-settings').open=false;});
  const tools=mountWriterTools(form,workbench,{
    historyStep,
    canUndo:()=>historyIndex>0,
    canRedo:()=>historyIndex<historyStack.length-1,
    getNote:()=>doc,
  });
  Object.defineProperties(summary,{
    value:{get:()=>workbench.editor.getValue()},
    scrollTop:{get:()=>workbench.editor.view.scrollDOM.scrollTop,set:value=>{workbench.editor.view.scrollDOM.scrollTop=value;}},
    scrollHeight:{get:()=>workbench.editor.view.scrollDOM.scrollHeight},
    clientHeight:{get:()=>workbench.editor.view.scrollDOM.clientHeight},
  });
  summary.focus=()=>workbench.editor.focus();
  summary.setSelectionRange=(from,to=from)=>workbench.editor.view.dispatch({selection:{anchor:from,head:to},scrollIntoView:true});
  function historyStep(delta) {
    const target=historyIndex+delta;
    if(!historyStack[target])return;
    const pos=workbench.editor.getSelection().head;
    historyIndex=target;
    doc=historyStack[target];
    workbench.setDocument(doc);
    summary.setSelectionRange(Math.min(pos,doc.source.length));
    tools.refresh();summary.focus();
    summary.dispatchEvent(new Event('change',{bubbles:true}));
  }
  summary.addEventListener('keydown',event=>{
    if(!(event.ctrlKey||event.metaKey)||!['z','y'].includes(event.key.toLowerCase()))return;
    event.preventDefault();event.stopPropagation();
    historyStep(event.key.toLowerCase()==='y'||event.shiftKey?1:-1);
  },true);
  let noteId=editId||null,editVersion=0,savedVersion=0,timer=null,saveChain=Promise.resolve(),noteStatus='draft';
  const localKey=id=>`study-draft:${profile.id}:${id||'new'}`;
  const collect=(state='draft')=>{const desired=visibilityInput.value==='public'?'public':'private';return {title:titleInput.value.trim()||'未命名草稿',body:writeDocument(doc),summary:doc.source,date:encodeMetadata(dateInput.value,tagPicker.get(),desired),status:state,visibility:state==='draft'?'private':desired};};
  const currentValues=()=>({title:titleInput.value,summary:summary.value,formats:doc.formats,marks:doc.marks,mathColors:doc.mathColors,date:dateInput.value,tags:tagPicker.get(),visibility:visibilityInput.value});
  const cacheLocal=()=>{const values=currentValues();if(!values.title.trim()&&!values.summary.trim())return;const backup={noteId,updatedAt:new Date().toISOString(),values};try{localStorage.setItem(localKey(noteId),JSON.stringify(backup));if(noteId)localStorage.removeItem(localKey(null));}catch{}};
  const clearLocal=()=>{try{localStorage.removeItem(localKey(noteId));localStorage.removeItem(localKey(null));}catch{}};
  const applyValues=values=>{titleInput.value=values.title||'';doc={source:values.summary||'',formats:Array.isArray(values.formats)?values.formats:[],marks:Array.isArray(values.marks)?values.marks:[],mathColors:Array.isArray(values.mathColors)?values.mathColors:[]};workbench.setDocument(doc);historyStack=[snapshot()];historyIndex=0;dateInput.value=values.date||'';tagPicker.set(Array.isArray(values.tags)?values.tags:[]);visibilityInput.value=values.visibility==='public'?'public':'private';};
  const findBackup=id=>{try{return JSON.parse(localStorage.getItem(localKey(id))||'null');}catch{return null;}};
  if(editId){const rows=await api.note(editId);if(run!==revision)return;const note=rows[0];if(!note||note.author_id!==profile.id)throw new Error('笔记不存在或当前账号无权编辑。');const meta=noteMetadata(note.date,note.status);noteStatus=meta.status;titleInput.value=note.title;doc=readDocument(note.body||note.summary||'');workbench.setDocument(doc);historyStack=[snapshot()];dateInput.value=meta.date;tagPicker.set(meta.tags);visibilityInput.value=meta.desiredVisibility==='public'||note.visibility==='public'?'public':'private';nav.querySelector('#editor-title').textContent=meta.status==='draft'?'编辑草稿':'编辑笔记';const backup=findBackup(editId);if(backup?.updatedAt&&new Date(backup.updatedAt)>new Date(note.updated_at||note.created_at)){if(confirm('发现比云端更新的本地内容，是否恢复？'))applyValues(backup.values);else localStorage.removeItem(localKey(editId));}status.textContent=meta.status==='draft'?'草稿会自动保存':'修改后自动转为私密草稿';}
  const syncPreviewScroll=()=>{const editable=Math.max(1,summary.scrollHeight-summary.clientHeight),rendered=Math.max(0,preview.scrollHeight-preview.clientHeight);preview.scrollTop=(summary.scrollTop/editable)*rendered;};
  workbench.editor.view.scrollDOM.addEventListener('scroll',syncPreviewScroll);
  summary.addEventListener('input',()=>requestAnimationFrame(syncPreviewScroll));
  const draftToken=Symbol();
  const persistDraft=()=>{const version=editVersion,values=collect('draft');if(!titleInput.value.trim()&&!summary.value.trim()){trackDraft(draftToken,false);return Promise.resolve();}trackDraft(draftToken,true);status.textContent='正在保存草稿…';saveChain=saveChain.then(async()=>{const rows=noteId?await api.updateNote(noteId,values):await api.addNote(values);if(!rows?.length)throw new Error('草稿没有写入数据库，请检查网络后重试。');if(!noteId){noteId=rows[0].id;if(run===revision)history.replaceState(null,'',`#editor?edit=${encodeURIComponent(noteId)}`);localStorage.removeItem(localKey(null));}noteStatus='draft';savedVersion=version;if(editVersion>savedVersion){cacheLocal();scheduleSave();}else{clearLocal();trackDraft(draftToken,false);status.textContent='草稿已保存。';}}).catch(error=>{cacheLocal();status.textContent='保存失败，内容已暂存在本机：'+error.message;});return saveChain;};
  const scheduleSave=()=>{status.textContent='待保存';editVersion++;trackDraft(draftToken,true);cacheLocal();clearTimeout(timer);timer=setTimeout(persistDraft,1200);};
  for(const control of [titleInput,summary,dateInput,visibilityInput]){control.addEventListener('input',scheduleSave);control.addEventListener('change',scheduleSave);}
  tagRoot.addEventListener('change',scheduleSave);
  form.addEventListener('submit',async event=>{event.preventDefault();clearTimeout(timer);if(!titleInput.value.trim()&&!summary.value.trim()){status.textContent='请先输入标题或正文。';return;}cacheLocal();await persistDraft();});
  main.querySelector('#complete-note').addEventListener('click',async()=>{clearTimeout(timer);if(!titleInput.value.trim()&&!summary.value.trim()){status.textContent='请先输入标题或正文。';titleInput.focus();return;}if(editVersion>savedVersion)await persistDraft();const values=collect('published');status.textContent='正在保存完成状态…';const button=main.querySelector('#complete-note');button.disabled=true;trackDraft(draftToken,true);try{const rows=noteId?await api.updateNote(noteId,values):await api.addNote(values);if(!rows?.length)throw new Error('笔记没有保存成功。');clearLocal();trackDraft(draftToken,false);status.textContent='已完成并保存。';flushDraft=null;location.hash='content';}catch(error){cacheLocal();status.textContent='保存失败，内容已暂存在本机：'+error.message;button.disabled=false;}});
  // The list must wait for a just-typed note, even before the idle timer fires.
  flushDraft=()=>{
    clearTimeout(timer);
    if(editVersion<=savedVersion || !form.isConnected)return saveChain;
    return saveChain.then(()=>{
      clearTimeout(timer);
      if(editVersion>savedVersion)return persistDraft();
    });
  };
  activeDraftBackup=cacheLocal;window.addEventListener('pagehide',activeDraftBackup);
  if(!editId){const backup=findBackup(null);if(backup?.values){if(restore||confirm('发现未同步的本地草稿，是否恢复？')){applyValues(backup.values);scheduleSave();}else localStorage.removeItem(localKey(null));}}
  tools.refresh();
}
async function plazaView(profile,run) {
  const [notes,profiles]=await Promise.all([api.publicNotes(),api.profileNames()]); if(run!==revision)return;
  const names=new Map(profiles.map(item=>[item.id,item.username]));
  document.body.className='';view.className='';view.replaceChildren(header(profile));
  const main=element('main','','content-main');
  main.innerHTML='<div class="page-heading"><div><p class="eyebrow">PUBLIC PLAZA</p><h1>广场<span class="title-dot">.</span></h1><p class="page-intro">这里展示用户主动公开的学习笔记。</p></div><a class="primary-link" href="#editor">写一篇笔记</a></div><section class="plaza-list" id="plaza-list"></section>';
  const list=main.querySelector('#plaza-list');
  if(!notes.length) list.append(element('p','还没有公开笔记。','manage-empty'));
  notes.forEach(note=>{const card=element('a','','plaza-card');card.href='#note/'+note.id;const meta=noteMetadata(note.date,note.status);card.append(element('h2',note.title),element('p',(note.summary||readDocument(note.body).source||'').slice(0,180)),element('span',`${names.get(note.author_id)||'学习者'} · ${new Date(note.updated_at||note.created_at).toLocaleString()} · 公开`,'note-meta'));const tags=element('div','','plaza-tags');for(const tag of meta.tags)tags.append(element('span',tag,'tag-chip tag-chip-static'));card.append(tags);list.append(card);});
  view.append(main);
}
async function noteView(profile,run,id) {
  const rows=await api.note(id); if(run!==revision)return;
  if(!rows.length) throw new Error('笔记不存在或当前账号无权查看。');
  const note=rows[0],own=note.author_id===profile.id;
  document.body.className='';view.className='';view.replaceChildren(header(profile));
  const main=element('main','','content-main'),article=element('article','','panel note-reader');
  article.append(element('p',note.visibility==='public'?'公开笔记':'私密笔记','eyebrow'),element('h1',note.title),element('p',`创建于 ${new Date(note.created_at).toLocaleString()} · 更新于 ${new Date(note.updated_at).toLocaleString()}`,'note-meta'));
  const body=element('div','','note-reader-body');renderFormulaPreview(body,note.body||note.summary||'');article.append(body);
  if(own){const edit=element('a','编辑这篇笔记','primary-link');edit.href='#editor?edit='+note.id;article.append(edit);}
  main.append(article);view.append(main);
}
async function accountsView(profile,run) {
  if(profile.role!=='owner') throw new Error('只有主账号可以管理其他账号。');
  const accounts=await api.accounts();
  if(run!==revision) return;
  document.body.className='';view.className='';view.replaceChildren(header(profile));
  const main=element('main','','accounts-main');
  main.innerHTML='<div class="page-heading"><h1>账号管理<span class="title-dot">.</span></h1></div><div class="accounts-grid"><section class="panel account-create"><h2>创建新账号</h2><p class="auth-intro">新账号可使用同一个网址登录学习主页。</p><form id="account-form"><label for="username">用户名</label><input id="username" name="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.-]{3,32}" autocomplete="off"><label for="password">密码</label><input id="password" name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"><p class="field-hint">至少 8 个字符，不要求字母、数字或大小写组合。</p><label for="confirm-password">再次输入密码</label><input id="confirm-password" name="confirmPassword" type="password" required minlength="8" maxlength="128" autocomplete="new-password"><p id="form-message" class="auth-message" role="status" aria-live="polite"></p><button class="auth-submit" type="submit">创建账号</button></form></section><section class="panel"><div class="section-heading"><h2>已有账号</h2></div><ul id="account-list" class="account-list"></ul><p class="account-explainer">只有主账号可以创建其他账号。</p></section></div>';
  view.append(main);
  const list=document.getElementById('account-list');
  for(const account of accounts) {const row=element('li','');row.append(element('strong',account.username),element('span',account.role==='owner'?'主账号':'普通账号'));list.append(row);}
  document.getElementById('account-form').addEventListener('submit',async event=>{
    event.preventDefault();const form=event.currentTarget,fields=new FormData(form),button=form.querySelector('button'),message=document.getElementById('form-message');
    if(fields.get('password')!==fields.get('confirmPassword')) {message.textContent='两次输入的密码不一致。';return;}
    button.disabled=true;message.textContent='';
    try {await api.createMember(fields.get('username'),fields.get('password'));form.reset();await show();} catch(error) {message.textContent=error.message;button.disabled=false;}
  });
}
async function show() {
  if(activeDraftBackup){window.removeEventListener('pagehide',activeDraftBackup);activeDraftBackup=null;}
  const run=++revision,hash=location.hash.slice(1)||'home',parts=hash.split('?'),query=new URLSearchParams(parts[1]||'');
  let path=parts[0];
  if(path==='private') {
    path=query.has('edit')||query.has('restore')?'editor':'content';
    history.replaceState(history.state,'','#'+path+(query.size?'?'+query:''));
  }
  const pageNames={home:'学习主页',practice:'数学练习',content:'我的笔记',editor:'编辑笔记',plaza:'广场',accounts:'账号管理',signup:'注册',setup:'创建管理员账号'};
  document.title=Object.hasOwn(pageNames,path)?pageNames[path]+' · 往则成':'往则成';
  const finish=flushDraft;
  flushDraft=null;
  if(finish && api.session && (path==='content'||path==='home')) {
    await finish();
    if(run!==revision)return;
  }
  if(!api.session) {if(!['setup','signup','login'].includes(path)) {location.hash='login';return;}authView(path==='setup'?'setup':path==='signup'?'signup':'login');return;}
  try {
    currentProfile=await api.profile();
    if(run!==revision)return;
    if(path==='practice') {
      document.body.className='';view.className='';
      view.replaceChildren(header(currentProfile),practiceView(currentProfile.id,query));
      window.scrollTo(0,0);
      return;
    }
    if(path==='accounts') await accountsView(currentProfile,run);
    else if(path==='content') await contentManagerView(currentProfile,run,query);
    else if(path==='editor') await editorView(currentProfile,run,query.get('edit')||'',query.get('restore')==='1',libraryHash(query));
    else if(path==='plaza') await plazaView(currentProfile,run);
    else if(path.startsWith('note/')) await noteView(currentProfile,run,path.slice(5));
    else await homeView(currentProfile,run);
  } catch(error) {
    if(run!==revision)return;
    api.save(null);authView('login');document.getElementById('form-message').textContent=error.message;
  }
}
try {
  const response=await fetch('./config.json',{cache:'no-store'});
  if(!response.ok) throw new Error();
  const config=await response.json();
  if(!config.supabaseUrl || !config.supabasePublishableKey) throw new Error();
  api=new StudyAPI(config);window.addEventListener('hashchange',show);await show();
} catch {document.getElementById('initial-message').textContent='网站正在准备，请稍后访问。';}

