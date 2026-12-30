/*
  UNDER CONSTRUCTION SIGN
  The easy way to change this is in Post Maker: Set up, step 7.
  By hand: "on": true puts the sign up. "on": false takes it down.
*/
window.MW_SIGN = {
  "on": true,
  "words": "We are still setting up camp. This will be a blog and vlog about downsizing, motorhome life and the slow road with two dogs. Check back soon."
};

(function cover() {
    'use strict';
    var sign = window.MW_SIGN, me = document.currentScript;
    if (!sign || !sign.on || !me) return;
    var home = new URL('../', me.src).href, asked = /[?&]preview(=|&|$)/.test(location.search), look = asked, page = document.documentElement;
    try { if (asked) localStorage.setItem('mw-look', 'yes'); look = localStorage.getItem('mw-look') === 'yes'; } catch (e) { /* storage is turned off */ }
    function add(parent, tag, words, attrs) {
      var e = document.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (words) e.textContent = words;
      parent.appendChild(e); return e;
    }
    add(document.head, 'meta', '', { name: 'robots', content: 'noindex' });     /* keeps the unfinished site out of Google */
    add(document.head, 'style',
      'html.sign-up body > :not(.mw-sign) { display: none !important; }' +
      '.mw-sign { position: relative; display: flex; align-items: flex-start; min-height: 100vh; min-height: 100dvh; padding: clamp(1.25rem, 6vw, 5rem); overflow: hidden; background: #D5DDDC; font-family: "National Park", "Trebuchet MS", sans-serif; }' +
      '.mw-sign img { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; object-fit: cover; object-position: 78% 100%; }' +
      '.mw-board { position: relative; width: min(35rem, 100%); padding: clamp(1.7rem, 4vw, 2.6rem); border-radius: 14px; background: #1F3B36; color: #fff; box-shadow: inset 0 0 0 6px #1F3B36, inset 0 0 0 9px #fff; }' +
      '.mw-board p { margin: 0; font-size: clamp(1.1rem, 1.6vw, 1.25rem); line-height: 1.5; }' +
      '.mw-board .mw-name { margin-bottom: .5rem; color: #ECB13B; font-weight: 700; }' +
      '.mw-board h1 { margin: 0 0 1rem; color: #fff; font-size: clamp(2rem, 5.4vw, 3rem); font-weight: 800; line-height: 1.05; letter-spacing: -.02em; }' +
      '.mw-peek { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .2rem 1rem; padding: .4rem 1.25rem; background: #ECB13B; color: #1F3B36; font: 600 1rem/1.4 "National Park", "Trebuchet MS", sans-serif; text-align: center; }' +
      '.mw-peek button { min-height: 2.75rem; padding: 0 .3rem; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: .18em; }' +
      '.mw-peek button:hover { background: none; color: #000; }');
    if (!look) page.className += ' sign-up';
    document.addEventListener('DOMContentLoaded', function () {
      if (look) {
        var bar = document.createElement('div'); bar.className = 'mw-peek'; document.body.insertBefore(bar, document.body.firstChild);
        add(bar, 'span', 'You are looking behind the sign. Visitors see "Under construction."');
        add(bar, 'button', 'Show me the sign', { type: 'button' }).onclick = function () { try { localStorage.removeItem('mw-look'); } catch (e) { /* nothing saved */ } location.href = location.pathname; };
        return;
      }
      document.title = 'Under construction | MostlyWandering';
      var all = add(document.body, 'main', '', { 'class': 'mw-sign' }), pic = add(all, 'picture');
      add(pic, 'source', '', { media: '(max-width: 800px)', srcset: home + 'images/site/hero-phone.jpg' });
      add(pic, 'img', '', { src: home + 'images/site/hero.jpg', alt: '' });
      var board = add(all, 'div', '', { 'class': 'mw-board' });
      add(board, 'p', 'MostlyWandering', { 'class': 'mw-name' }); add(board, 'h1', 'Under construction'); add(board, 'p', sign.words);
    });
  })();
