/* Local visual preference only; no network, no data/permission change. */
(() => {
  'use strict';
  let theme = 'dark';
  try { const saved = localStorage.getItem('koa-graph-facet-theme'); if (saved === 'light' || saved === 'dark') theme = saved; } catch (_) {}
  const root = document.documentElement;
  root.dataset.koaTheme = theme;
  const mount = () => {
    const scope = document.querySelector('.topactions') || document.querySelector('header') || document.querySelector('main nav') || document.body;
    if (!scope || document.getElementById('facet-theme-button')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'facet-theme-button';
    button.className = 'facet-theme-button facet-action';
    button.dataset.noTranslate = '';
    const render = () => {
      const english = root.lang === 'en';
      button.textContent = theme === 'dark' ? (english ? 'Light mode' : 'Mode clair') : (english ? 'Dark mode' : 'Mode sombre');
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', english ? 'Switch light or dark appearance' : 'Changer le mode clair ou sombre');
    };
    button.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      root.dataset.koaTheme = theme;
      try { localStorage.setItem('koa-graph-facet-theme', theme); } catch (_) {}
      render();
    });
    scope.append(button);
    window.addEventListener('koa:languagechange', render);
    render();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
})();
