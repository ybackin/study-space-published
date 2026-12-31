// A cached HTML entry can start this check before loading any application modules.
// This script stays outside the app so even an outdated app cannot block recovery.
(() => {
  const here = new URL(location.href);
  const release = document.querySelector('meta[name="study-release"]').content;
  const target = here.searchParams.get('__study_update');
  const retryKey = 'study-update-retry:' + here.pathname;
  const entry = document.currentScript.dataset.entry;
  if (target !== null) {
    here.searchParams.delete('__study_update');
    history.replaceState(history.state, '', here);
  }
  let loading = true, checking = false, moving = false, pending = false;
  // A CDN edge can briefly disagree with the release check. Don't loop on
  // the same target, but let a different new release through immediately.
  let retry = {version:target?.split('-')[0], until:Date.now()+60000};
  try {
    if (!target) retry = JSON.parse(sessionStorage.getItem(retryKey)) || {};
    if (retry.version === release) {
      retry = {};
      sessionStorage.removeItem(retryKey);
    }
  } catch {}
  const protectedView = () => {
    const form = document.querySelector('#login-form, #account-form');
    return document.querySelector('#note-form, #math-workbench-root .cm-content') ||
      (form && (form.querySelector('button:disabled') || [...form.querySelectorAll('input')].some(i=>i.value))) ||
      document.querySelector('button:disabled.danger-button') ||
      document.documentElement.hasAttribute('data-draft-pending');
  };
  async function check() {
    if (checking || moving || (!loading && document.hidden)) return;
    checking = true;
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(), loading ? 3500 : 6500);
    try {
      const path = here.pathname.endsWith('/latex-playground.html') ? 'latex-playground.html' : 'index.html';
      const url = new URL(path, here);
      url.searchParams.set('__study_check', Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
      const response = await fetch(url, {cache:'no-store',signal:controller.signal,credentials:'omit',redirect:'error'});
      if (!response.ok) return;
      const html = await response.text();
      const latest = /<meta name="study-release" content="([a-f0-9]{16})">/.exec(html)?.[1];
      if (!latest || latest === release) { pending = false; return; }
      pending = true;
      if (protectedView() || (retry.version === latest && Date.now() < retry.until) || (!loading && document.hidden)) return;
      const destination = new URL(location.href);
      destination.searchParams.set('__study_update',latest+'-'+Date.now().toString(36));
      try { sessionStorage.setItem(retryKey,JSON.stringify({version:latest,until:Date.now()+60000})); } catch {}
      moving = true;
      location.replace(destination.href);
    } catch {
      // A transient error must not strand the reader on a blank page.
    } finally {
      checking = false;
      clearTimeout(timeout);
    }
  }
  async function start() {
    await check();
    if (moving) return;
    loading = false;
    window.addEventListener('pageshow', e=>{if(e.persisted)check()});
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
    window.addEventListener('focus',()=>{if(!document.hidden)check()});
    const resume = ()=>{if(pending && !protectedView())check()};
    window.addEventListener('hashchange',()=>setTimeout(resume,0));
    window.addEventListener('study-draft-settled',resume);
    const view = document.getElementById('site-view');
    if (view) new MutationObserver(resume).observe(view,{childList:true});
    setInterval(check, 90000);
    try {
      await import(entry);
    } catch {
      await check();
      const message = document.getElementById('initial-message');
      if(message)message.textContent='暂时无法加载页面，请检查网络连接。';
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
