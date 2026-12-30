/* Post Maker: the buttons and boxes on the page */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PLACE = 'https://your-site-address.example/';
  var APPS = MW.APPS, ORDER = Object.keys(APPS);
  var OPEN = {
    facebook: function (u) { return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(u); },
    instagram: function () { return 'https://www.instagram.com/'; },
    reels: function () { return 'https://www.instagram.com/'; },
    tiktok: function () { return 'https://www.tiktok.com/upload'; },
    youtube: function () { return 'https://www.youtube.com/upload'; },
    linkedin: function (u) { return 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(u); },
    x: function (u, words) { return 'https://x.com/intent/post?text=' + encodeURIComponent(words); }
  };

  var saved = Keep.get('site') || {};              /* { owner, repo, url, key } */
  var site = null, services = [], online = null;   /* online = what is in data/posts.json right now */
  var post = blank();

  function blank() { return { words: {}, picks: {}, photos: {}, cover: null, coverUrl: '', clip: null, clipUrl: '', old: null }; }
  function own(path, t) { return path === 'post-maker/maker.js' ? t : t.split(PLACE).join(saved.url).split(encodeURIComponent(PLACE)).join(encodeURIComponent(saved.url)); }   /* swap the stand-in address for the real one */
  function base() { return { url: saved.url || PLACE, name: 'MostlyWandering' }; }
  function el(tag, attrs, inner) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] != null) e.setAttribute(k, attrs[k]); }); if (inner != null) e.textContent = inner; return e; }
  function say(id, words, how) { var b = $(id); b.className = 'say ' + (how === undefined ? 'good' : how); b.textContent = words; }
  function busy(btn, on) { btn.disabled = on; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function copy(words, btn) {
    var was = btn.textContent, ok = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = was; }, 2000); };
    var old = function () { var t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = words; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); ok(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(words).then(ok, old); else old();
  }

  /* ---------- Moving between the four screens ---------- */

  var VIEWS = ['write', 'posts', 'design', 'setup'];
  var sent = false;     /* true once the post in the form has gone out */
  function show(name) {
    if (name === 'write' && sent) reset();
    VIEWS.concat('done').forEach(function (v) { $('view-' + v).hidden = v !== name; });
    document.querySelectorAll('#tabs a').forEach(function (a) { if (a.hash === '#' + name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (name === 'posts') listPosts();
    if (name === 'design') $('get-site').href = site ? 'https://github.com/' + site.owner + '/' + site.repo + '/archive/refs/heads/' + site.branch + '.zip' : '#setup';
  }
  function route() { var v = location.hash.slice(1); show(VIEWS.indexOf(v) >= 0 ? v : 'write'); }
  window.addEventListener('hashchange', route);
  $('tabs').addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.hash === location.hash) route(); });
  document.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); $('main').querySelector('section:not([hidden]) h1').setAttribute('tabindex', '-1'); $('main').querySelector('section:not([hidden]) h1').focus(); });

  function banner() {
    var s = $('status'); s.textContent = '';
    if (site) { s.append('Connected to '); s.append(el('a', { href: saved.url, target: '_blank', rel: 'noopener noreferrer' }, saved.url.replace(/^https:\/\/|\/$/g, ''))); }
    else if (Keep.practice) s.textContent = 'Practice copy. Try anything you like. Nothing gets published.';
    else { s.append('Not connected yet. You can practice now, or '); s.append(el('a', { href: '#setup' }, 'set up your site')); s.append('.'); }
  }

  /* ---------- 1. Kind, title, topic ---------- */

  MW.TOPICS.forEach(function (t) { $('topic').append(el('option', { value: t }, t)); });
  var form = $('form');
  function type() { return form.elements.type.value; }
  function kindChanged() { $('only-vlog').hidden = type() !== 'vlog'; }
  form.elements.type.forEach(function (r) { r.addEventListener('change', kindChanged); });
  var tagsTouched = false;
  function topicTags() { if (!tagsTouched) $('tags').value = MW.TAGS[$('topic').value].map(function (t) { return '#' + t; }).join(' '); }
  $('topic').addEventListener('change', topicTags);
  $('tags').addEventListener('input', function () { tagsTouched = true; });

  /* ---------- 2. The writing box ---------- */

  var story = $('story'), spot = null;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* older browser */ }
  document.addEventListener('selectionchange', function () {
    var s = getSelection(); if (s.rangeCount && story.contains(s.anchorNode)) spot = s.getRangeAt(0).cloneRange();
  });
  function back() { story.focus(); if (spot && story.contains(spot.startContainer)) { var s = getSelection(); s.removeAllRanges(); s.addRange(spot); } }
  function put(html) { back(); document.execCommand('insertHTML', false, html); }

  function ask(title, label, yes, value) {
    return new Promise(function (done) {
      var d = $('ask'); $('ask-title').textContent = title; $('ask-label').textContent = label; $('ask-yes').textContent = yes; $('ask-input').value = value || '';
      var end = function (v) { d.onclose = null; $('ask-no').onclick = null; done(v); };
      d.returnValue = ''; d.onclose = function () { end(d.returnValue === 'yes' ? $('ask-input').value.trim() : null); };
      $('ask-yes').value = 'yes'; $('ask-no').onclick = function () { d.close('no'); };
      d.showModal(); $('ask-input').focus();
    });
  }

  document.querySelector('.tools').addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
  document.querySelector('.tools').addEventListener('click', async function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var c = b.dataset.cmd, inside = function (tag) { var n = getSelection().anchorNode; n = n && (n.nodeType === 1 ? n : n.parentElement); return n && n.closest(tag) && story.contains(n.closest(tag)); };
    if (c === 'photo') return addPhoto();
    if (c === 'link') {
      var chosen = spot && !spot.collapsed ? spot.toString() : '';
      var url = await ask('Add a link', 'Web address', 'Add link', '');
      if (!url) return;
      if (!/^(https?:|mailto:)/i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
      return put('<a href="' + MW.esc(url) + '">' + MW.esc(chosen || url.replace(/^https?:\/\//, '')) + '</a>');
    }
    back();
    if (c === 'bold') document.execCommand('bold');
    if (c === 'list') document.execCommand('insertUnorderedList');
    if (c === 'h2') document.execCommand('formatBlock', false, inside('h2') ? 'p' : 'h2');
    if (c === 'quote') document.execCommand('formatBlock', false, inside('blockquote') ? 'p' : 'blockquote');
  });

  function addPhoto() {
    var pick = el('input', { type: 'file', accept: 'image/*' });
    pick.onchange = async function () {
      if (!pick.files[0]) return;
      try {
        var pic = await Pictures.fit(await Pictures.open(pick.files[0]), 1600), id = 'p' + Date.now();
        var alt = await ask('Describe the photo', 'What is in it?', 'Add photo', '');
        if (alt === null) return;
        post.photos[id] = pic;
var fig = el('figure', { contenteditable: 'false' }), next = el('p'), n = spot && story.contains(spot.startContainer) && spot.startContainer !== story ? spot.startContainer : null;
        fig.append(el('img', { src: URL.createObjectURL(pic.blob), 'data-photo': id, alt: alt }), el('figcaption', { contenteditable: 'true' })); next.append(el('br'));
        while (n && n.parentNode !== story) n = n.parentNode;     /* photos go between paragraphs, never inside one */
        if (n) { n.after(fig, next); if (!n.textContent.trim() && !(n.querySelector && n.querySelector('img'))) n.remove(); } else story.append(fig, next);
        story.focus(); getSelection().collapse(next, 0); refresh();
      } catch (e) { problems([e.message]); }
    };
    pick.click();
  }

  /* Keep the simple parts of whatever is typed or pasted, and drop everything else. */
  function clean(root) {
    var out = [], line = '';
    function flush() { var t = line.replace(/^(\s|<br>)+|(\s|<br>)+$/g, ''); if (t) out.push('<p>' + t + '</p>'); line = ''; }
    function inline(n) {
      if (n.nodeType === 3) return MW.esc(n.nodeValue.replace(/\s+/g, ' ')).replace(/&quot;/g, '"');
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|META|TITLE|LINK|IFRAME|OBJECT|SVG|HEAD)$/i.test(n.tagName)) return '';
      if (n.tagName === 'BR') return '<br>';
      var k = [].map.call(n.childNodes, inline).join(''), fat = n.style && (n.style.fontWeight === 'bold' || +n.style.fontWeight >= 600);
      if (!k.trim()) return k ? ' ' : '';
      if (/^(B|STRONG)$/.test(n.tagName) && !(n.style && n.style.fontWeight === 'normal') || fat && n.tagName === 'SPAN') return '<strong>' + k + '</strong>';
      if (/^(I|EM)$/.test(n.tagName) || n.style && n.style.fontStyle === 'italic' && n.tagName === 'SPAN') return '<em>' + k + '</em>';
      if (n.tagName === 'A') {
        var h = n.getAttribute('href') || '';
        if (!/^(https?:|mailto:|[\w./-]+\.html(#[\w-]*)?$)/i.test(h)) return k;
        return '<a href="' + MW.esc(h) + '"' + (/^https?:/i.test(h) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + k + '</a>';
      }
      return k;
    }
    function picture(n) {
      var i = n.tagName === 'IMG' ? n : n.querySelector('img'), c = n.tagName === 'FIGURE' ? n.querySelector('figcaption') : null, id, src;
      if (!i) return '';
      id = i.dataset.photo; src = id ? '{{photo:' + id + '}}' : i.dataset.path || ''; if (!src) return '';
      var size = i.getAttribute('width') ? ' width="' + parseInt(i.getAttribute('width'), 10) + '" height="' + parseInt(i.getAttribute('height'), 10) + '"' : '';
      if (id && post.photos[id]) size = ' width="' + post.photos[id].w + '" height="' + post.photos[id].h + '"';
      var words = c ? inline(c).trim() : '';
      return '<figure><img src="' + MW.esc(src) + '" alt="' + MW.esc(i.getAttribute('alt') || '') + '"' + size + ' loading="lazy">' + (words ? '<figcaption>' + words + '</figcaption>' : '') + '</figure>';
    }
    function list(n) {
      var items = [].filter.call(n.children, function (c) { return c.tagName === 'LI'; }).map(function (li) { var t = [].map.call(li.childNodes, inline).join('').replace(/^(\s|<br>)+|(\s|<br>)+$/g, ''); return t ? '<li>' + t + '</li>' : ''; }).filter(Boolean);
      return items.length ? '<' + n.tagName.toLowerCase() + '>\n' + items.join('\n') + '\n</' + n.tagName.toLowerCase() + '>' : '';
    }
    (function walk(node) {
      [].forEach.call(node.childNodes, function (n) {
        var t = n.nodeType === 1 ? n.tagName : '', part = '';
        if (/^(FIGURE|IMG)$/.test(t)) { flush(); part = picture(n); }
        else if (/^(UL|OL)$/.test(t)) { flush(); part = list(n); }
        else if (/^H[1-6]$/.test(t)) { flush(); part = inline(n).replace(/<\/?strong>/g, '').trim(); part = part && (/^H[12]$/.test(t) ? '<h2>' + part + '</h2>' : '<h3>' + part + '</h3>'); }
        else if (t === 'BLOCKQUOTE') { flush(); part = [].map.call(n.childNodes, inline).join(' ').trim(); part = part && '<blockquote><p>' + part + '</p></blockquote>'; }
        else if (/^(P|DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|TABLE|TBODY|TR|TD|BODY|PRE)$/.test(t) || n.nodeType === 1 && n.querySelector('p,div,ul,ol,h1,h2,h3,figure,img')) { flush(); walk(n); flush(); }
        else line += inline(n);
        if (part) out.push(part);
      });
    })(root);
    flush();
    return out.join('\n');
  }

  function fromPlain(t) {     /* also understands the simple # and * marks some writing tools use */
    return t.replace(/\r/g, '').split(/\n{2,}/).map(function (b) {
      b = b.trim(); if (!b) return '';
      var fix = function (s) { return MW.esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); };
      if (/^#{1,6}\s/.test(b)) { var top = b.split('\n'); return '<h2>' + fix(top[0].replace(/^#+\s*/, '')) + '</h2>' + (top[1] ? fromPlain(top.slice(1).join('\n')) : ''); }
      if (b.split('\n').every(function (l) { return /^\s*[-*\u2022]\s+/.test(l); })) return '<ul>' + b.split('\n').map(function (l) { return '<li>' + fix(l.replace(/^\s*[-*\u2022]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      return '<p>' + fix(b).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }
  story.addEventListener('paste', function (e) {
    var d = e.clipboardData; if (!d) return; e.preventDefault();
    var h = d.getData('text/html'), t = d.getData('text/plain'), html = h && !/(^|\n)#{1,3}\s/.test(t) ? clean(new DOMParser().parseFromString(h, 'text/html').body) : fromPlain(t);
    document.execCommand('insertHTML', false, html || MW.esc(t));
  });
  story.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); problems(['To add a photo to the story, press Add photo.']); } });

  function firstSentence() { var c = clean(story).match(/<p>([\s\S]*?)<\/p>/), t = c ? MW.plain(c[1]) : ''; var m = t.match(/^.+?[.!?](?=\s|$)/); return MW.shorten(m && m[0].length > 25 ? m[0] : t, 165); }
  $('suggest').addEventListener('click', function () { $('summary').value = firstSentence(); refresh(); });

  /* ---------- 3. Picture and clip ---------- */

  function thumb(id, node) { var b = $(id); b.hidden = false; b.textContent = ''; b.append(node); }
  $('cover').addEventListener('change', async function () {
    var f = this.files[0]; if (!f) return;
    try { post.cover = await Pictures.open(f); var pic = await Pictures.fit(post.cover, 1600); post.coverPic = pic; post.coverUrl = URL.createObjectURL(pic.blob); thumb('cover-box', el('img', { src: post.coverUrl, alt: 'The main picture you chose' })); problems([]); }
    catch (e) { this.value = ''; problems([e.message]); }
  });
  /* Phones tuck the filming spot inside a video as text, like +40.6892-074.0445/. Turn those numbers into zeros. */
  async function hidePlace(f) {
    var b = new Uint8Array(await f.arrayBuffer()), t = new TextDecoder('latin1').decode(b), spot = /[+-]\d{2,6}\.\d+[+-]\d{3,7}\.\d+(?:[+-]\d+(?:\.\d+)?)?(?:CRS[\w:]+)?\//g, m, hit = false;
    while ((m = spot.exec(t))) { hit = true; for (var i = m.index; i < spot.lastIndex; i++) if (b[i] > 47 && b[i] < 58) b[i] = 48; }
    for (var at = t.indexOf('loci'); at > 3; at = t.indexOf('loci', at + 4)) {     /* some videos use a small box of numbers named loci instead: blank it */
      var size = ((b[at - 4] << 24) | (b[at - 3] << 16) | (b[at - 2] << 8) | b[at - 1]) >>> 0;
      if (size > 20 && size < 2000 && at - 4 + size <= b.length) { hit = true; b.fill(0, at + 4, at - 4 + size); b.set([102, 114, 101, 101], at); }
    }
    return hit ? new File([b], f.name, { type: f.type }) : f;
  }
  $('clip').addEventListener('change', async function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 35 * 1024 * 1024) { this.value = ''; return problems(['That clip is ' + Math.round(f.size / 1048576) + ' MB. The most this can hold is 35 MB. Make it shorter or export a smaller copy.']); }
    try { f = await hidePlace(f); } catch (e) { this.value = ''; return problems(['That clip could not be read. Try choosing it again.']); }
    post.clip = f; post.clipUrl = URL.createObjectURL(f);
    var v = el('video', { src: post.clipUrl, controls: '', playsinline: '', muted: '', preload: 'metadata' });
    v.onloadedmetadata = function () { if (v.duration > 90) problems(['Heads up: that clip is ' + Math.round(v.duration) + ' seconds. Short clips do best at 60 seconds or less.']); else if (v.videoWidth > v.videoHeight) problems(['Heads up: that clip is sideways. Reels, TikTok and Shorts look best with an up and down video.']); else problems([]); };
    thumb('clip-box', v); refresh();
  });

  /* ---------- 4. Words for each app ---------- */

  function draft() {
    var old = post.old || {}, title = $('title').value.trim() || 'Your title', slug = old.slug || MW.slugify(title), sum = $('summary').value.trim() || firstSentence();
    if (!old.slug && online) { var n = slug, i = 2; while (online.posts.some(function (p) { return p.slug === n; })) n = slug + '-' + i++; slug = n; }
    var dir = 'images/' + slug + '/', stop = old.stop || Math.max.apply(null, [0].concat((online ? online.posts : window.MW_POSTS).map(function (p) { return p.stop; }))) + 1;
    var stamp = post.stamp || (post.stamp = Date.now().toString(36));   /* new file names so apps and browsers do not show an old picture */
    var p = {
      slug: slug, type: type(), stop: stop, date: old.date || today(), updated: new Date().toISOString(), topic: $('topic').value, title: title, summary: sum,
      cover: post.cover ? { src: dir + 'cover-' + stamp + '.jpg', alt: $('alt').value.trim(), w: post.coverPic.w, h: post.coverPic.h } : Object.assign({ src: 'images/site/hero.jpg', w: 1672, h: 941 }, old.cover, { alt: $('alt').value.trim() }),
      wide: post.cover ? dir + 'wide-' + stamp + '.jpg' : old.wide || 'images/site/share.jpg', card: post.cover || (old.title && old.title !== title) ? dir + 'card-' + stamp + '.jpg' : old.card || '',
      tags: MW.cleanTags($('tags').value).join(', '), when: form.elements.when.value
    };
    if (p.type === 'vlog' && MW.youtubeId($('youtube').value)) p.youtube = 'https://www.youtube.com/watch?v=' + MW.youtubeId($('youtube').value);
    if (p.type === 'vlog' && old.film) p.film = old.film;
    if (post.clip) p.clip = 'media/' + slug + '-' + stamp + '.' + (/\.mov$/i.test(post.clip.name) ? 'mov' : 'mp4'); else if (old.clip) p.clip = old.clip;
    p.captions = Object.assign(MW.captions(p, base()), post.words);
    p.send = ORDER.filter(function (a) { return picked(a, p); });
    return p;
  }
  function linked(app) { return services.some(function (s) { return APPS[app].service.indexOf(s) >= 0; }); }
  function picked(app, p) {
    if (!linked(app) || (APPS[app].needs === 'clip' && !p.clip)) return false;
    if (app in post.picks) return post.picks[app];
    return !(app === 'instagram' && p.clip && linked('reels'));     /* a clip goes to Instagram as a Reel, so skip the photo unless asked */
  }

  function appList(box, p, done) {
    box.textContent = '';
    ORDER.forEach(function (a) {
      var app = APPS[a], li = el('li', { class: 'app' }), top = el('div', { class: 'app-top' }), words = p.captions[a];
      var name = el('strong', { id: (done ? 'd-' : 'n-') + a }, app.name), count = el('span', { class: 'count' }), area = el('textarea', { 'aria-labelledby': name.id, rows: '4', spellcheck: 'true' });
      var tally = function () { count.textContent = area.value.length + ' of ' + app.limit; count.classList.toggle('over', area.value.length > app.limit); };
      top.append(name, count); area.value = words; tally();
      if (!done && linked(a)) { var l = el('label'), c = el('input', { type: 'checkbox' }); c.checked = picked(a, p); c.disabled = app.needs === 'clip' && !p.clip; c.onchange = function () { post.picks[a] = c.checked; }; l.append(c, 'Post for me'); top.append(l); }
      li.append(top);
      if (app.needs === 'clip' && !p.clip) li.append(el('p', { class: 'why' }, 'Needs a short clip. Add one in step 3.'));
      area.addEventListener('input', function () { tally(); if (!done) { post.words[a] = area.value; remember(); } });
      li.append(area);
      var act = el('div', { class: 'app-do' }), cp = el('button', { type: 'button', class: 'textlike' }, 'Copy the words');
      cp.onclick = function () { copy(area.value, cp); }; act.append(cp);
      var go = el('a', { class: 'textlike', target: '_blank', rel: 'noopener noreferrer', href: OPEN[a](base().url + 'posts/' + p.slug + '.html', words) }, 'Open ' + (a === 'reels' ? 'Instagram' : app.name.replace(' photo', '').replace(' Shorts', '')));
      if (done) act.append(go);
      li.append(act); box.append(li);
    });
  }
  var timer;
  function refresh() { clearTimeout(timer); timer = setTimeout(function () { if (!$('apps').contains(document.activeElement)) appList($('apps'), draft(), false); $('when').hidden = !services.length; remember(); }, 250); }
  ['title', 'summary', 'topic', 'tags', 'youtube', 'alt'].forEach(function (id) { $(id).addEventListener('input', refresh); });
  story.addEventListener('input', refresh); form.elements.type.forEach(function (r) { r.addEventListener('change', refresh); });

  /* ---------- Your draft is saved as you type (words only) ---------- */

  function remember() {
    if (post.old) return;
    var s = clean(story).replace(/<figure>[\s\S]*?<\/figure>\n?/g, '');
    Keep.set('draft', { type: type(), title: $('title').value, topic: $('topic').value, youtube: $('youtube').value, summary: $('summary').value, story: s, tags: tagsTouched ? $('tags').value : '', words: post.words });
  }
  function restore() {
    var d = Keep.get('draft'); if (!d) return;
    form.elements.type.value = d.type; $('title').value = d.title; $('topic').value = d.topic; $('youtube').value = d.youtube; $('summary').value = d.summary; story.innerHTML = d.story; post.words = d.words || {};
    if (d.tags) { tagsTouched = true; $('tags').value = d.tags; }
  }
  function reset() {
    sent = false; post = blank(); tagsTouched = false; form.reset(); story.innerHTML = ''; $('h-write').textContent = 'New post'; $('editing').hidden = true; $('publish').textContent = 'Publish';
    thumb('cover-box', el('p', {}, 'Your picture shows up here.')); $('clip-box').hidden = true; problems([]); kindChanged(); topicTags(); refresh();
  }

  function problems(list) {
    var b = $('problems'); b.textContent = ''; b.hidden = !list.length; if (!list.length) return;
    b.append(el('strong', {}, list.length > 1 ? 'A few things to fix' : 'One thing to look at'));
    var u = el('ul'); list.forEach(function (t) { u.append(el('li', {}, t)); }); b.append(u); b.scrollIntoView({ block: 'nearest' });
  }
  function check() {
    var bad = [];
    if (!$('title').value.trim()) bad.push('Give your post a title.');
    if (!MW.plain(clean(story))) bad.push('Write at least a few words.');
    if (!post.cover && !post.old) bad.push('Choose a main picture.');
    if (!$('alt').value.trim()) bad.push('Say what is in the main picture.');
    if (type() === 'vlog') {
      if ($('youtube').value.trim() && !MW.youtubeId($('youtube').value)) bad.push('That YouTube link does not look right. Open your video on YouTube, press Share and copy the link.');
      else if (!$('youtube').value.trim() && !post.clip && !(post.old && (post.old.clip || post.old.film))) bad.push('Add a YouTube link or a short clip.');
    }
    var p = draft(); p.send.forEach(function (a) { if (p.captions[a].length > APPS[a].limit) bad.push('The words for ' + APPS[a].name + ' are too long.'); });
    return bad;
  }

  /* ---------- See it first ---------- */

  $('look').addEventListener('click', function () {
    var p = draft(), here = location.href.replace(/post-maker\/[^/]*$/, ''), html = clean(story).replace(/\{\{photo:(\w+)\}\}/g, function (a, id) { return URL.createObjectURL(post.photos[id].blob); });
    var page = MW.postPage(window.MW_TEMPLATE, p, html || '<p>Your story will go here.</p>', online ? online.posts : window.MW_POSTS, base());
    if (post.coverUrl) page = page.split('../' + p.cover.src).join(post.coverUrl); else if (post.old) page = page.split('../' + p.cover.src).join(saved.url + p.cover.src);
    if (post.clipUrl) page = page.split('../' + p.clip).join(post.clipUrl);
    page = page.replace(/<script[^>]* src=[^>]*><\/script>/g, '').replace('<head>', '<head><base href="' + here + 'posts/" target="_blank">').replace(/(src|href)="\.\.\/\.\.\//g, '$1="../');
    $('frame').srcdoc = page; $('preview').showModal();
  });
  $('close-preview').addEventListener('click', function () { $('preview').close(); });
  document.querySelectorAll('.sizes button').forEach(function (b) { b.addEventListener('click', function () { document.querySelectorAll('.sizes button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); $('frame').className = b.dataset.size; }); });

  /* ---------- Publish ---------- */

  function logger(id) {
    var ul = $(id); ul.textContent = '';
    var add = function (words) { var li = el('li', {}, words); ul.append(li); return { ok: function (w) { li.className = 'ok'; if (w) li.textContent = w; }, bad: function (w) { li.className = 'bad'; if (w) li.textContent = w; }, text: function (w) { li.textContent = w; } }; };
    return add;
  }
  async function readOnline() { online = await site.json('data/posts.json'); return online; }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var bad = check(); problems(bad); if (bad.length) return;
    if (!site) { return problems([Keep.practice ? 'This is the practice copy, so it cannot publish. Your post looks ready. Use Post Maker in your download folder to publish for real.' : 'Your post is ready, but your site is not connected yet. Go to Set up first. Your words are saved.']); }
    $('publish').disabled = true;
    var add, step;
    try {
      await readOnline();
      var p = draft(), story1 = clean(story), files = [], old = post.old, isNew = !old;
      show('done'); $('h-done').textContent = isNew ? 'Publishing your post' : 'Saving your changes'; $('after').hidden = true; add = logger('log'); $('h-done').focus();
      step = add('Getting your pictures ready');
      var pic = post.cover;
      if (!pic && old && old.card !== p.card) pic = await Pictures.open(await (await fetch(saved.url + p.cover.src)).blob());
      if (post.cover) { files.push({ path: p.cover.src, blob: post.coverPic.blob }); files.push({ path: p.wide, blob: await Pictures.wide(post.cover) }); }
      var card = pic && (!old || old.card !== p.card) ? await Pictures.card(pic, p.title, p.stop) : null;
      if (card) files.push({ path: p.card, blob: card });
      if (post.clip) files.push({ path: p.clip, blob: post.clip });
      Object.keys(post.photos).forEach(function (id) {
        if (story1.indexOf('{{photo:' + id + '}}') < 0) return;
        var path = 'images/' + p.slug + '/' + id + '.jpg'; files.push({ path: path, blob: post.photos[id].blob }); story1 = story1.split('{{photo:' + id + '}}').join('../' + path);
      });
      step.ok(); step = add('Building the page');
      var posts = online.posts.filter(function (x) { return x.slug !== p.slug; }).concat(p), pages = await Promise.all(['Templates/MostlyWandering.dwt', 'index.html', 'blog.html', 'vlog.html'].map(function (f) { return site.text(f); }));
      files.push({ path: 'posts/' + p.slug + '.html', text: MW.postPage(pages[0], p, story1, posts, base()) });
      ['index.html', 'blog.html', 'vlog.html'].forEach(function (f, i) { files.push({ path: f, text: MW.refreshLists(pages[i + 1], posts) }); });
      files = files.concat(records(posts), await relink(online.posts, posts, p.slug));
      if (old) {     /* clear out pictures and clips this post no longer uses */
        var have = await site.files(), keep = [p.cover.src, p.wide, p.card, p.clip, p.film];
        [old.cover.src, old.wide, old.card, old.clip].forEach(function (f) { if (f && have[f] && keep.indexOf(f) < 0 && (f === old.clip || f.indexOf('images/' + p.slug + '/') === 0)) files.push({ path: f, gone: true }); });
      }
      step.ok(); step = add('Sending it to your site');
      await site.send(files, (isNew ? 'New post: ' : 'Update post: ') + p.title);
      online.posts = posts; if (isNew) Keep.drop('draft'); sent = true; step.ok(); step = add('Waiting for it to show up online. This can take a minute or two.');
      finish(p, card, isNew);
      var up = await appears(saved.url + 'posts/' + p.slug + '.html', p.updated);
      if (up) step.ok('It is online'); else step.ok('It was sent. GitHub is running slow, so give it a few more minutes.');
      $('h-done').textContent = isNew ? 'Your post is up' : 'Your changes are up';
    } catch (err) {
      if (step) step.bad(err.message);
      if (add) { var again = el('button', { type: 'button' }, 'Go back to my post'); again.onclick = function () { show('write'); again.remove(); }; $('log').after(again); } else problems([err.message]);
    }
    $('publish').disabled = false;
  });

  /* When a title changes or a post goes away, fix the "One stop back" link on the post after it. */
  async function relink(before, after, skip) {
    var out = [];
    for (var i = 0; i < after.length; i++) {
      var q = after[i], line = MW.olderLine(q, after); if (q.slug === skip || line === MW.olderLine(q, before)) continue;
      out.push({ path: 'posts/' + q.slug + '.html', text: (await site.text('posts/' + q.slug + '.html')).replace(/<p class="older">[\s\S]*?<\/p>/, function () { return line; }) });
    }
    return out;
  }
  function records(posts) {
    posts = MW.newestFirst(posts);
    return [{ path: 'data/posts.json', text: JSON.stringify({ site: base(), posts: posts }, null, 1) }, { path: 'feed.xml', text: MW.feed(posts, base()) }, { path: 'sitemap.xml', text: MW.sitemap(posts, base()) }];
  }
  async function appears(url, mark) {
    for (var i = 0; i < 45; i++) {
      try { var r = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' }); if (r.ok && (!mark || (await r.text()).indexOf(mark) >= 0)) return true; } catch (e) { /* not yet */ }
      await GitHub.wait(4000);
    }
    return false;
  }

  function finish(p, card, isNew) {
    $('after').hidden = false; $('live').href = saved.url + 'posts/' + p.slug + '.html';
    var auto = p.send.map(function (a) { return APPS[a].name; });
    $('share-note').textContent = !isNew ? 'Changes do not get posted again. Copy the words below if you want to share it once more.' : auto.length ? 'Buffer will post to ' + auto.join(', ') + ' for you. For the rest, save the picture or clip, copy the words, then open the app.' : 'Save the picture or clip, copy the words, then open the app and paste.';
    var g = $('get-card'), c = $('get-clip');
    g.hidden = !card && !p.card; g.href = card ? URL.createObjectURL(card) : saved.url + p.card; g.download = p.slug + '.jpg'; if (!card) g.target = '_blank';
    c.hidden = !p.clip; if (p.clip) { c.href = post.clip ? post.clipUrl : saved.url + p.clip; c.download = p.clip.split('/').pop(); }
    var file = post.clip ? new File([post.clip], p.clip.split('/').pop(), { type: post.clip.type || 'video/mp4' }) : card ? new File([card], p.slug + '.jpg', { type: 'image/jpeg' }) : null, ph = $('phone');
    ph.hidden = !(file && navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches);
    ph.onclick = function () { navigator.share({ files: [file], text: p.captions[p.clip ? 'reels' : 'instagram'] }).catch(function () { /* closed */ }); };
    appList($('apps-done'), p, true);
  }
  $('again').addEventListener('click', function () { reset(); show('write'); });

  /* ---------- My posts ---------- */

  async function listPosts() {
    var ul = $('mine'), note = $('posts-note'); ul.textContent = '';
    if (!site) { note.textContent = Keep.practice ? 'These are the starter posts. In your own copy you can edit or delete them here.' : 'Connect your site in Set up, then you can edit and delete posts here.'; return drawPosts(window.MW_POSTS, {}); }
    note.textContent = 'Loading your posts';
    try { var got = await Promise.all([readOnline(), site.maybe('data/share-status.json', { posts: {} })]); note.textContent = ''; drawPosts(got[0].posts, got[1].posts || {}); }
    catch (e) { note.textContent = e.message; }
  }
  function drawPosts(posts, log) {
    var ul = $('mine'); ul.textContent = ''; var anyBad = false;
    if (!posts.length) $('posts-note').textContent = 'No posts yet. Press Write to make your first one.';
    MW.newestFirst(posts).forEach(function (p) {
      var li = el('li'), act = el('div', { class: 'app-do' });
      li.append(el('p', { class: 'kicker' }, 'Stop ' + p.stop + ', ' + (p.type === 'vlog' ? 'Vlog' : 'Blog') + ', ' + MW.niceDate(p.date)), el('h2', {}, p.title));
      act.append(el('a', { class: 'textlike', href: site ? saved.url + 'posts/' + p.slug + '.html' : '../posts/' + p.slug + '.html', target: '_blank', rel: 'noopener noreferrer' }, 'View'));
      if (site) {
        var ed = el('button', { type: 'button', class: 'textlike' }, 'Edit'), del = el('button', { type: 'button', class: 'textlike' }, 'Delete');
        ed.onclick = function () { edit(p, ed); };
        del.onclick = function () { if (del.dataset.sure) return remove(p, del); del.dataset.sure = '1'; del.textContent = 'Press again to delete for good'; setTimeout(function () { delete del.dataset.sure; del.textContent = 'Delete'; }, 5000); };
        act.append(ed, del);
      }
      var marks = log[p.slug] || {}, line = Object.keys(marks).filter(function (a) { return APPS[a]; }).map(function (a) { if (marks[a].state !== 'sent') anyBad = true; return APPS[a].name + ': ' + (marks[a].state === 'sent' ? 'sent' : 'did not go out. ' + (marks[a].note || '')); });
      li.append(act); if (line.length) line.forEach(function (t) { li.append(el('p', { class: 'sent' }, t)); });
      ul.append(li);
    });
    if (anyBad) { var again = el('button', { type: 'button', class: 'second' }, 'Try the failed ones again'); again.onclick = async function () { busy(again, true); try { await site.run('retry'); $('posts-note').textContent = 'Trying again now. Check back in a few minutes.'; } catch (e) { $('posts-note').textContent = e.message; } }; $('posts-note').append(again); }
  }
  async function edit(p, btn) {
    busy(btn, true);
    try {
      var page = await site.text('posts/' + p.slug + '.html'), box = new DOMParser().parseFromString(MW.getPart(page, 'story'), 'text/html').body;
      box.querySelectorAll('img').forEach(function (i) { delete i.dataset.photo; i.dataset.path = i.getAttribute('src') || ''; });
      box = new DOMParser().parseFromString(clean(box), 'text/html').body;     /* same cleaning as pasted words, so nothing in a saved page can run here */
      box.querySelectorAll('img').forEach(function (i) { var s = i.getAttribute('src'); i.dataset.path = s; i.setAttribute('src', new URL(s, saved.url + 'posts/').href); });
      box.querySelectorAll('figure').forEach(function (f) { f.setAttribute('contenteditable', 'false'); var c = f.querySelector('figcaption') || f.appendChild(box.ownerDocument.createElement('figcaption')); c.setAttribute('contenteditable', 'true'); });
      reset(); post.old = p; post.words = {}; var auto = MW.captions(p, base()); ORDER.forEach(function (a) { if (p.captions && p.captions[a] !== auto[a]) post.words[a] = p.captions[a]; });
      form.elements.type.value = p.type; $('title').value = p.title; $('topic').value = p.topic; $('youtube').value = p.youtube || ''; $('summary').value = p.summary; $('alt').value = p.cover.alt; tagsTouched = true; $('tags').value = MW.cleanTags(p.tags).map(function (t) { return '#' + t; }).join(' ');
      story.innerHTML = box.innerHTML; thumb('cover-box', el('img', { src: saved.url + p.cover.src, alt: 'The current main picture' }));
      if (p.clip) thumb('clip-box', el('video', { src: saved.url + p.clip, controls: '', playsinline: '', preload: 'metadata' }));
      $('h-write').textContent = 'Edit post'; $('publish').textContent = 'Save changes'; $('editing').hidden = false; $('editing').textContent = ''; $('editing').append('You are changing a post that is already online. '); var stop = el('button', { type: 'button', class: 'textlike' }, 'Stop editing'); stop.onclick = function () { reset(); restore(); refresh(); }; $('editing').append(stop);
      kindChanged(); refresh(); location.hash = '#write'; show('write');
    } catch (e) { $('posts-note').textContent = e.message; }
    busy(btn, false);
  }
  async function remove(p, btn) {
    busy(btn, true); btn.textContent = 'Deleting';
    try {
      await readOnline(); var posts = online.posts.filter(function (x) { return x.slug !== p.slug; }), have = await site.files(), mine = 'images/' + p.slug + '/';
      var files = Object.keys(have).filter(function (f) { return f === 'posts/' + p.slug + '.html' || f.indexOf(mine) === 0 || f === p.clip || f === p.film; }).map(function (f) { return { path: f, gone: true }; });
      var pages = await Promise.all(['index.html', 'blog.html', 'vlog.html'].map(function (f) { return site.text(f); }));
      ['index.html', 'blog.html', 'vlog.html'].forEach(function (f, i) { files.push({ path: f, text: MW.refreshLists(pages[i], posts) }); });
      var log = await site.maybe('data/share-status.json', null);
      if (log && log.posts && log.posts[p.slug]) { delete log.posts[p.slug]; files.push({ path: 'data/share-status.json', text: JSON.stringify(log, null, 1) + '\n' }); }
      await site.send(files.concat(records(posts), await relink(online.posts, posts)), 'Delete post: ' + p.title); online.posts = posts; await listPosts(); $('posts-note').textContent = 'Deleted. It will be gone from your site in a minute or two. Posts on social media stay up until you delete them there.';
    } catch (e) { $('posts-note').textContent = e.message; busy(btn, false); btn.textContent = 'Delete'; }
  }

  /* ---------- Reading a folder from your computer ---------- */

  function siteFiles(list) {
    var all = [].slice.call(list), css = all.map(function (f) { return f.webkitRelativePath || f.name; }).filter(function (p) { return /(^|\/)css\/style\.css$/.test(p); }).sort(function (a, b) { return a.length - b.length; })[0];
    if (!css) return null;
    var root = css.replace(/css\/style\.css$/, '');
    return all.map(function (f) { return { path: (f.webkitRelativePath || f.name).slice(root.length), file: f, in: (f.webkitRelativePath || f.name).indexOf(root) === 0 }; })
      .filter(function (f) { return f.in && !/(^|\/)(\.|_notes\/|Thumbs\.db$)|\.lck$/i.test('/' + f.path) && !/(^|\/)\./.test(f.path); });
  }
  function isText(p) { return /\.(html|css|js|mjs|json|xml|txt|svg|dwt|lbi|md)$/i.test(p); }

  /* ---------- Design changes from Dreamweaver ---------- */

  $('folder').addEventListener('change', async function () {
    var box = $('changes'); box.textContent = '';
    var tell = function (t) { box.textContent = ''; box.append(el('p', {}, t)); };
    if (!site) return tell(Keep.practice ? 'This works in your own copy, after Set up.' : 'Connect your site in Set up first.');
    var got = siteFiles(this.files); if (!got) return tell('That does not look like your website folder. Choose the folder that has index.html in it.');
    tell('Looking for changes');
    try {
      await readOnline(); var have = await site.files(), send = [], held = [], SKIP = ['data/posts.json', 'data/share-status.json', 'feed.xml', 'sitemap.xml', 'post-maker/template-copy.js'];
      for (var i = 0; i < got.length; i++) {
        var f = got[i]; if (SKIP.indexOf(f.path) >= 0) continue;
        if (isText(f.path)) {
          var t = own(f.path, await f.file.text());
          if (/^[^/]+\.html$/.test(f.path)) t = MW.refreshLists(t, online.posts);
          if (await GitHub.fingerprint(new TextEncoder().encode(t).buffer) === have[f.path]) continue;
          var m = f.path.match(/^posts\/(.+)\.html$/);
          if (m) { var on = online.posts.filter(function (p) { return p.slug === m[1]; })[0], mark = (t.match(/name="mw-updated" content="([^"]+)"/) || [])[1]; if (!on || (on.updated || '') > (mark || '')) { held.push(f.path); continue; } }
          send.push({ path: f.path, text: t });
        } else if (await GitHub.fingerprint(await f.file.arrayBuffer()) !== have[f.path]) send.push({ path: f.path, blob: f.file });
      }
      box.textContent = '';
      if (held.length) box.append(el('p', {}, held.length + (held.length > 1 ? ' posts are' : ' post is') + ' newer online or was deleted, so your copy was left alone: ' + held.join(', ')));
      if (!send.length) return box.append(el('p', {}, 'Everything already matches. There is nothing to send.'));
      box.append(el('p', {}, send.length + (send.length > 1 ? ' files have' : ' file has') + ' changed:')); var ul = el('ul', { class: 'changes-list' }); send.forEach(function (f) { ul.append(el('li', {}, f.path)); }); box.append(ul);
      var go = el('button', { type: 'button' }, 'Send my changes'); box.append(go);
      go.onclick = async function () { busy(go, true); try { await site.send(send, 'Design changes'); tell('Sent. Your site will update in a minute or two. If it looks the same, refresh the page.'); } catch (e) { tell(e.message); } };
    } catch (e) { tell(e.message); }
  });

  /* ---------- Set up ---------- */

  $('make-key').href = 'https://github.com/settings/personal-access-tokens/new?name=MostlyWandering+Post+Maker&description=Lets+Post+Maker+update+my+website&expires_in=366&contents=write&pages=write&administration=write&secrets=write&workflows=write&actions=write';
  if (Keep.practice) { $('practice').hidden = false; $('setup-steps').querySelectorAll('input, button').forEach(function (b) { b.disabled = true; b.style.cursor = 'default'; }); }

  function store(key) { Keep.set('site', { owner: site.owner, repo: site.repo, url: saved.url, branch: site.branch, key: $('remember').checked ? key : '' }); saved.key = key; }
  function finished(id) { $(id).classList.add('finished'); }

  async function connect(key) {
    var s = new GitHub(key), me = await s.me(); s.owner = me.login;
    var names = saved.repo && saved.owner === me.login ? [saved.repo] : [me.login.toLowerCase() + '.github.io', 'mostlywandering'];
    for (var i = 0; i < names.length; i++) {
      s.repo = names[i];
      try { s.branch = (await s.info()).default_branch; } catch (e) { if (e.code === 404) continue; throw e; }
      var d = null; try { d = await s.maybe('data/posts.json', null); } catch (e) { if (e.code !== 409) throw e; }   /* 409 means the space is still empty */
      if (d && d.site) { site = s; online = d; saved.url = d.site.url; saved.owner = s.owner; saved.repo = s.repo; return { me: me, found: true }; }
    }
    return { me: me, found: false, half: s };
  }
  async function afterConnect() { banner(); ['s1', 's2', 's3'].forEach(finished); $('forget-row').hidden = false; await loadServices(); await loadLinks(); refresh(); }

  $('check-key').addEventListener('click', async function () {
    var key = $('key').value.trim(), b = this; if (!key) return say('key-say', 'Paste your key in the box first.', 'bad');
    busy(b, true); say('key-say', 'Checking', '');
    try {
      var r = await connect(key); $('key').value = '';
      if (r.found) { store(key); say('key-say', 'Welcome back, ' + r.me.login + '. Your site is already online at ' + saved.url); await afterConnect(); }
      else { saved.key = key; ['s1', 's2'].forEach(finished); say('key-say', 'It works. Hello, ' + r.me.login + '. Now do step 3.'); }
    } catch (e) { say('key-say', e.message, 'bad'); }
    busy(b, false);
  });

  $('go-live').addEventListener('click', async function () {
    var b = this, add = logger('live-log'), step = add('Checking your folder');
    if (!saved.key) return step.bad('Do step 2 first.');
    var got = siteFiles($('site-folder').files); if (!got) return step.bad('Choose the folder named website. It has index.html in it.');
    busy(b, true);
    try {
      step.ok('Found ' + got.length + ' files'); step = add('Making a space for your site');
      var r = await connect(saved.key);
      if (r.found) { store(saved.key); step.ok('Your site is already online at ' + saved.url); await afterConnect(); busy(b, false); return; }
      var s = new GitHub(saved.key, r.me.login, r.me.login.toLowerCase() + '.github.io'), exists = true;
      try { await s.info(); s.repo = 'mostlywandering'; try { await s.info(); } catch (e) { if (e.code !== 404) throw e; exists = false; } } catch (e) { if (e.code !== 404) throw e; exists = false; }
      if (exists) throw new Error('You already have a GitHub project named mostlywandering with something else in it. Rename that one, then try again.');
      var made = await s.call('POST', '/user/repos', { name: s.repo, description: 'The MostlyWandering blog and vlog', private: false, auto_init: true, has_wiki: false, has_projects: false });
      s.branch = made.default_branch || 'main'; site = s; saved.owner = s.owner; saved.repo = s.repo;
      saved.url = 'https://' + s.owner.toLowerCase() + '.github.io/' + (/\.github\.io$/.test(s.repo) ? '' : s.repo + '/');
      step.ok(); step = add('Copying your files');
      var files = [{ path: '.nojekyll', text: '\n' }, { path: '.github/workflows/share.yml', text: window.MW_ROBOT.replace('branches: [main]', 'branches: [' + s.branch + ']') }], pics = 0;
      for (var i = 0; i < got.length; i++) { if (isText(got[i].path)) files.push({ path: got[i].path, text: own(got[i].path, await got[i].file.text()) }); else { files.push({ path: got[i].path, blob: got[i].file }); pics++; } }
      await GitHub.wait(1500);
      await s.send(files, 'Hello, world', function (n) { step.text('Copying your files. Picture ' + n + ' of ' + pics); });
      step.ok('Copied your files'); step = add('Turning on your website'); await s.pages(); step.ok();
      store(saved.key); await readOnline(); step = add('Waiting for it to open. The first time can take a few minutes.');
      var up = await appears(saved.url + 'data/posts.json'); step.ok(up ? 'Your site is online' : 'Your site is set up. GitHub is running slow, so check it in ten minutes.');
      $('live-log').append(el('li', { class: 'ok' }, 'Your address: ' + saved.url)); await afterConnect();
    } catch (e) { step.bad(e.message); }
    busy(b, false);
  });

  /* ---------- Buffer ---------- */

  function namesOf(list) { return list.map(function (s) { return { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', twitter: 'X', threads: 'Threads', pinterest: 'Pinterest', bluesky: 'Bluesky' }[s] || s; }).join(', '); }
  async function loadServices() {
    try { var st = await site.maybe('data/share-status.json', null); if (st && st.ok) { services = st.services || []; $('recheck').hidden = false; if (services.length) { finished('s4'); say('buffer-say', 'Connected: ' + namesOf(services)); } } return st; } catch (e) { return null; }
  }
  async function testBuffer() {
    var before = await loadServices(), mark = before ? before.checkedAt : ''; say('buffer-say', 'Checking your apps. This takes about a minute.', '');
    await site.run('check');
    for (var i = 0; i < 40; i++) {
      await GitHub.wait(5000); var st = await site.maybe('data/share-status.json', null);
      if (st && st.checkedAt !== mark) {
        if (!st.ok) return say('buffer-say', st.error, 'bad');
        services = st.services || []; $('recheck').hidden = false; refresh();
        if (!services.length) return say('buffer-say', 'Your key works, but no apps are connected in Buffer yet. Connect them there, then press Check my apps again.', 'bad');
        finished('s4'); return say('buffer-say', 'Connected: ' + namesOf(services) + '. New posts will go there for you.');
      }
    }
    say('buffer-say', 'GitHub is taking a while. Come back in a few minutes and press Check my apps again.', 'bad'); $('recheck').hidden = false;
  }
  $('save-buffer').addEventListener('click', async function () {
    var k = $('buffer').value.trim(), b = this; if (!site) return say('buffer-say', 'Put your site online first, in step 3.', 'bad'); if (!k) return say('buffer-say', 'Paste your Buffer key in the box first.', 'bad');
    busy(b, true); try { say('buffer-say', 'Locking up your key', ''); await site.secret('BUFFER_API_KEY', k); $('buffer').value = ''; await testBuffer(); } catch (e) { say('buffer-say', e.message, 'bad'); } busy(b, false);
  });
  $('recheck').addEventListener('click', async function () { busy(this, true); try { await testBuffer(); } catch (e) { say('buffer-say', e.message, 'bad'); } busy(this, false); });

  /* ---------- Social links ---------- */

  var LINKS = ['Instagram', 'Facebook', 'YouTube', 'TikTok', 'LinkedIn', 'X'];
  LINKS.forEach(function (n) { var d = el('div'), l = el('label', { for: 'l-' + n }, n); d.append(l, el('input', { id: 'l-' + n, type: 'url', inputmode: 'url', placeholder: 'https://', autocomplete: 'off' })); $('links').append(d); });
  if (Keep.practice) $('links').querySelectorAll('input').forEach(function (i) { i.disabled = true; });
  async function loadLinks() { try { var t = await site.text('js/social-links.js'), m = JSON.parse(t.slice(t.indexOf('= {') + 2, t.lastIndexOf('}') + 1)); LINKS.forEach(function (n) { $('l-' + n).value = m[n] || ''; }); } catch (e) { /* leave blank */ } }
  $('save-links').addEventListener('click', async function () {
    if (!site) return say('links-say', 'Put your site online first, in step 3.', 'bad');
    var m = {}, bad = ''; LINKS.forEach(function (n) { var v = $('l-' + n).value.trim(); if (v && !/^https:\/\//i.test(v)) v = 'https://' + v.replace(/^http:\/\//i, ''); try { if (v) new URL(v); } catch (e) { bad = n; } m[n] = v; });
    if (bad) return say('links-say', 'The ' + bad + ' link does not look right.', 'bad');
    busy(this, true);
    try { await site.send([{ path: 'js/social-links.js', text: '/*\n  YOUR SOCIAL PAGES\n  Paste the web address of each page between the quotes.\n  Leave the quotes empty to hide one.\n*/\nwindow.MW_SOCIAL = ' + JSON.stringify(m, null, 2) + ';\n' }], 'Update social links'); finished('s5'); say('links-say', 'Saved. They will show up on your site in a minute or two.'); } catch (e) { say('links-say', e.message, 'bad'); }
    busy(this, false);
  });
  $('forget').addEventListener('click', function () { Keep.drop('site'); saved = {}; site = null; services = []; online = null; ['s1', 's2', 's3', 's4', 's5'].forEach(function (i) { $(i).classList.remove('finished'); }); $('forget-row').hidden = true; say('key-say', 'Your key is off this computer. Your website is still online.'); banner(); refresh(); $('s2').scrollIntoView(); });

  /* ---------- Start ---------- */

  restore(); kindChanged(); topicTags(); refresh(); banner(); route();
  if (saved.key && !Keep.practice) connect(saved.key).then(function (r) { if (r.found) return afterConnect(); }).catch(function (e) { $('status').textContent = e.message; });
  else if (!Keep.practice && saved.url) say('key-say', 'Paste your key to connect to ' + saved.url, '');
})();
