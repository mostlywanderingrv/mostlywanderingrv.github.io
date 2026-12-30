/*
  MostlyWandering page builder
  ----------------------------
  This file turns a post into web pages. Post Maker uses it in the browser.
  You do not need to edit it to change how the site looks.
  To change the look, edit css/style.css or Templates/MostlyWandering.dwt.
*/
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.MW = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOPICS = ['Downsizing', 'Organizing', 'Buying an RV', 'RV hacks', 'Pets on the road', 'Selling a home', 'Storage', 'Places', 'Updates'];

  var TAGS = {
    'Downsizing': ['Downsizing', 'RVLife', 'SimpleLiving'],
    'Organizing': ['RVOrganization', 'RVLife', 'SmallSpaceLiving'],
    'Buying an RV': ['RVBuying', 'RVLife', 'Motorhome'],
    'RV hacks': ['RVHacks', 'RVTips', 'RVLife'],
    'Pets on the road': ['RVDogs', 'DogsWhoTravel', 'RVLife'],
    'Selling a home': ['Downsizing', 'HomeSelling', 'RVLife'],
    'Storage': ['Storage', 'Downsizing', 'RVLife'],
    'Places': ['RVTravel', 'SlowTravel', 'RVLife'],
    'Updates': ['RVLife', 'SlowTravel', 'MostlyWandering']
  };

  /* Every place a post can go. "needs" says what the app will not post without. */
  var APPS = {
    facebook:  { name: 'Facebook',        limit: 5000, needs: '',      service: ['facebook'] },
    instagram: { name: 'Instagram photo', limit: 2200, needs: 'photo', service: ['instagram'] },
    reels:     { name: 'Reels',           limit: 2200, needs: 'clip',  service: ['instagram', 'facebook'] },
    tiktok:    { name: 'TikTok',          limit: 2200, needs: 'photo', service: ['tiktok'] },
    youtube:   { name: 'YouTube Shorts',  limit: 4500, needs: 'clip',  service: ['youtube'] },
    linkedin:  { name: 'LinkedIn',        limit: 3000, needs: '',      service: ['linkedin'] },
    x:         { name: 'X',               limit: 280,  needs: '',      service: ['twitter'] }
  };

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function plain(html) {
    return String(html || '').replace(/<\/(p|h2|h3|li|blockquote|figcaption)>/gi, ' ').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
  }
  function slugify(t) {
    return String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'post';
  }
  function niceDate(iso) {
    var p = String(iso).slice(0, 10).split('-');
    return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }
  function shorten(s, n) {
    s = String(s || '').trim();
    if (s.length <= n) return s;
    var cut = s.slice(0, n - 1), i = cut.lastIndexOf(' ');
    return (i > n * 0.5 ? cut.slice(0, i) : cut).replace(/[\s,.:;!?]+$/, '') + '\u2026';
  }
  function youtubeId(url) {
    var m = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
    return m ? m[1] : '';
  }
  function kind(p) { return p.type === 'vlog' ? 'Vlog' : 'Blog'; }
  function newestFirst(posts) {
    return posts.slice().sort(function (a, b) { return a.date === b.date ? b.stop - a.stop : (a.date < b.date ? 1 : -1); });
  }

  /* ---------- The Dreamweaver template ---------- */

  /* Fill the editable parts of the .dwt file and return a normal web page. up = '' for main pages, '../' for posts. */
  function fillTemplate(dwt, parts, up) {
    var html = dwt.replace(/<!--\s*TemplateBeginEditable name="([^"]+)"\s*-->[\s\S]*?<!--\s*TemplateEndEditable\s*-->/g, function (all, name) {
      return '\u0001' + name + '\u0002';
    });
    html = html.replace(/((?:href|src|poster|srcset)=")\.\.\//g, '$1' + up);
    html = html.replace(/<html([^>]*)>/i, '<html$1><!-- InstanceBegin template="/Templates/MostlyWandering.dwt" codeOutsideHTMLIsLocked="false" -->');
    html = html.replace(/<\/html>/i, '<!-- InstanceEnd --></html>');
    return html.replace(/\u0001([^\u0002]+)\u0002/g, function (all, name) {
      return '<!-- InstanceBeginEditable name="' + name + '" -->\n' + (parts[name] || '').trim() + '\n<!-- InstanceEndEditable -->';
    });
  }

  /* Swap what sits between <!-- mw:name:start --> and <!-- mw:name:end --> */
  function setPart(html, name, inner) {
    var re = new RegExp('(<!-- mw:' + name + ':start -->)[\\s\\S]*?(<!-- mw:' + name + ':end -->)', 'g');
    return html.replace(re, function (all, a, b) { return a + '\n' + inner + '\n' + b; });
  }
  function getPart(html, name) {
    var m = html.match(new RegExp('<!-- mw:' + name + ':start -->([\\s\\S]*?)<!-- mw:' + name + ':end -->'));
    return m ? m[1].trim() : '';
  }

  /* ---------- Lists of posts ---------- */

  function img(p, up, size, eager) {
    return '<img src="' + up + esc(p.cover.src) + '" alt="' + esc(p.cover.alt) + '" width="' + (p.cover.w || 1600) + '" height="' + (p.cover.h || 900) + '" ' +
      (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async">';
  }
  function playMark(p) { return p.type === 'vlog' ? '<span class="play" aria-hidden="true"></span>' : ''; }

  function newestVlog(posts) { return newestFirst(posts).filter(function (x) { return x.type === 'vlog'; })[0]; }

  /* The newest video gets its own big spot on the home page, so it is left out of the road list. */
  function trail(posts) {
    var big = newestVlog(posts), rest = posts.filter(function (p) { return p !== big; });
    if (!rest.length) return '<li class="empty"><p>The first story is on its way. Check back soon.</p></li>';
    return newestFirst(rest).slice(0, 6).map(function (p) {
      return '<li class="stop">\n' +
        '  <span class="sign"><span>Stop</span> ' + p.stop + '</span>\n' +
        '  <a class="stop-link" href="posts/' + p.slug + '.html">\n' +
        '    <span class="photo">' + img(p, '', 'm') + playMark(p) + '</span>\n' +
        '    <span class="kicker">' + kind(p) + ', ' + esc(p.topic) + '</span>\n' +
        '    <h3>' + esc(p.title) + '</h3>\n' +
        '  </a>\n' +
        '  <p>' + esc(p.summary) + '</p>\n' +
        '</li>';
    }).join('\n');
  }

  function rows(posts) {
    if (!posts.length) return '<li class="empty"><p>The first story is on its way. Check back soon.</p></li>';
    return newestFirst(posts).map(function (p, i) {
      return '<li class="row" data-topic="' + esc(p.topic) + '">\n' +
        '  <a class="photo" href="posts/' + p.slug + '.html" tabindex="-1" aria-hidden="true">' + img(p, '', 'm', i === 0).replace(/alt="[^"]*"/, 'alt=""') + playMark(p) + '</a>\n' +
        '  <div>\n' +
        '    <p class="kicker">Stop ' + p.stop + ', ' + esc(p.topic) + '</p>\n' +
        '    <h2><a href="posts/' + p.slug + '.html">' + esc(p.title) + '</a></h2>\n' +
        '    <p>' + esc(p.summary) + '</p>\n' +
        '    <p class="meta"><time datetime="' + p.date + '">' + niceDate(p.date) + '</time></p>\n' +
        '  </div>\n' +
        '</li>';
    }).join('\n');
  }

  function screen(posts) {
    var p = newestVlog(posts);
    if (!p) return '<p class="empty">The first video is on its way. Check back soon.</p>';
    return '<a class="screen-photo photo" href="posts/' + p.slug + '.html" tabindex="-1" aria-hidden="true">' + img(p, '', 'l').replace(/alt="[^"]*"/, 'alt=""') + playMark(p) + '</a>\n' +
      '<div>\n  <span class="sign"><span>Stop</span> ' + p.stop + '</span>\n  <h2>' + esc(p.title) + '</h2>\n  <p>' + esc(p.summary) + '</p>\n' +
      '  <p><a class="button light" href="posts/' + p.slug + '.html">Watch this one</a> <a class="quiet" href="vlog.html">See all videos</a></p>\n</div>';
  }

  function firstLink(posts) {
    var p = newestFirst(posts)[0];
    return p ? '<a class="button" href="posts/' + p.slug + '.html">' + (p.type === 'vlog' ? 'Watch the newest video' : 'Read the newest story') + '</a>' : '<a class="button" href="blog.html">Read the blog</a>';
  }

  /* Put fresh lists into any page that has list markers. */
  function refreshLists(html, posts) {
    html = setPart(html, 'newest', firstLink(posts));
    html = setPart(html, 'trail', trail(posts));
    html = setPart(html, 'screen', screen(posts));
    html = setPart(html, 'blog', rows(posts.filter(function (p) { return p.type !== 'vlog'; })));
    html = setPart(html, 'vlog', rows(posts.filter(function (p) { return p.type === 'vlog'; })));
    return html;
  }

  /* ---------- One post page ---------- */

  function player(p, up) {
    var id = youtubeId(p.youtube);
    if (id) {
      return '<div class="player">\n<a class="photo yt" data-yt="' + id + '" href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener noreferrer">' +
        img(p, up, 'l', true) + '<span class="play" aria-hidden="true"></span><span class="hide">Play the video: ' + esc(p.title) + '</span></a>\n</div>';
    }
    var file = p.film || p.clip;
    if (!file) return '<figure class="cover">' + img(p, up, 'l', true) + '</figure>';
    return '<div class="player' + (p.film ? '' : ' tall') + '">\n<video controls playsinline preload="metadata" poster="' + up + esc(p.cover.src) + '" src="' + up + esc(file) + '">' +
      '<a href="' + up + esc(file) + '">Download the video</a></video>\n</div>';
  }

  function olderLine(p, posts) {
    var older = newestFirst(posts).filter(function (x) { return x.slug !== p.slug && x.stop < p.stop; })[0];
    return older ? '<p class="older"><span class="kicker">One stop back</span><a href="' + older.slug + '.html">' + esc(older.title) + '</a></p>' : '<p class="older"><span class="kicker">More stories</span><a href="../blog.html">See the whole blog</a></p>';
  }

  function postPage(dwt, p, story, posts, site) {
    var url = site.url + 'posts/' + p.slug + '.html', pic = site.url + (p.wide || p.cover.src), up = '../';
    var data = p.type === 'vlog'
      ? { '@context': 'https://schema.org', '@type': 'VideoObject', name: p.title, description: p.summary, thumbnailUrl: pic, uploadDate: p.date }
      : { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.summary, image: pic, datePublished: p.date, dateModified: String(p.updated || p.date).slice(0, 10), mainEntityOfPage: url };
    if (p.type === 'vlog') {
      if (youtubeId(p.youtube)) data.embedUrl = 'https://www.youtube.com/embed/' + youtubeId(p.youtube);
      else if (p.film || p.clip) data.contentUrl = site.url + (p.film || p.clip);
    }
    var head = [
      '<meta name="description" content="' + esc(p.summary) + '">',
      '<meta name="mw-updated" content="' + esc(p.updated || p.date) + '">',
      '<link rel="canonical" href="' + url + '">',
      '<meta property="og:type" content="article">',
      '<meta property="og:site_name" content="MostlyWandering">',
      '<meta property="og:title" content="' + esc(p.title) + '">',
      '<meta property="og:description" content="' + esc(p.summary) + '">',
      '<meta property="og:url" content="' + url + '">',
      '<meta property="og:image" content="' + esc(pic) + '">',
      '<meta property="og:image:alt" content="' + esc(p.cover.alt) + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<script type="application/ld+json">' + JSON.stringify(data).replace(/</g, '\\u003c') + '</script>'
    ].join('\n');
    var list = p.type === 'vlog' ? 'vlog' : 'blog';
    var main = [
      '<article class="post">',
      '  <header class="post-head">',
      '    <span class="sign"><span>Stop</span> ' + p.stop + '</span>',
      '    <p class="kicker"><a href="../' + list + '.html">' + kind(p) + '</a>, ' + esc(p.topic) + '</p>',
      '    <h1>' + esc(p.title) + '</h1>',
      '    <p class="meta"><time datetime="' + p.date + '">' + niceDate(p.date) + '</time></p>',
      '  </header>',
      p.type === 'vlog' ? player(p, up) : '<figure class="cover">' + img(p, up, 'l', true) + '</figure>',
      '  <div class="story">',
      '<!-- mw:story:start -->',
      story,
      '<!-- mw:story:end -->',
      '  </div>',
      '  <footer class="post-foot">',
      '    <div class="share" data-share>',
      '      <h2>Pass it along</h2>',
      '      <p><a href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url) + '" target="_blank" rel="noopener noreferrer">Facebook</a>',
      '      <a href="https://x.com/intent/post?text=' + encodeURIComponent(p.title) + '&amp;url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener noreferrer">X</a>',
      '      <a href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener noreferrer">LinkedIn</a>',
      '      <button type="button" data-copy="' + esc(url) + '">Copy the link</button></p>',
      '    </div>',
      '    ' + olderLine(p, posts),
      '  </footer>',
      '</article>'
    ].join('\n');
    return fillTemplate(dwt, { doctitle: '<title>' + esc(p.title) + ' | MostlyWandering</title>', head: head, main: main }, up);
  }

  /* ---------- Feed and site map ---------- */

  function feed(posts, site) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>MostlyWandering</title>\n<link>' + site.url + '</link>\n<description>Blog and vlog posts about the slow road, with two dogs on board.</description>\n<language>en-us</language>\n' +
      newestFirst(posts).slice(0, 30).map(function (p) {
        var u = site.url + 'posts/' + p.slug + '.html';
        return '<item><title>' + esc(p.title) + '</title><link>' + u + '</link><guid>' + u + '</guid><pubDate>' + new Date(p.date + 'T12:00:00Z').toUTCString() + '</pubDate><category>' + esc(p.topic) + '</category><description>' + esc(p.summary) + '</description></item>';
      }).join('\n') + '\n</channel></rss>\n';
  }
  function sitemap(posts, site) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      ['index.html', 'blog.html', 'vlog.html', 'about.html'].concat(newestFirst(posts).map(function (p) { return 'posts/' + p.slug + '.html'; }))
        .map(function (u) { return '<url><loc>' + site.url + (u === 'index.html' ? '' : u) + '</loc></url>'; }).join('\n') + '\n</urlset>\n';
  }

  /* ---------- Words for each social app ---------- */

  function cleanTags(text) {
    var seen = {};
    return String(text || '').split(/[\s,]+/).map(function (t) { return t.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, ''); })
      .filter(function (t) { var k = t.toLowerCase(); if (!t || seen[k]) return false; seen[k] = 1; return true; }).slice(0, 5);
  }

  function captions(p, site) {
    var url = site.url + 'posts/' + p.slug + '.html';
    var tags = cleanTags(p.tags), hash = tags.map(function (t) { return '#' + t; });
    var verb = p.type === 'vlog' ? 'Watch the full video' : 'Read the full story';
    var bio = verb + ' at the link in our bio.';
    var xTail = '\n' + url + (hash.length ? '\n' + hash.slice(0, 2).join(' ') : '');
    var xRoom = 278 - ('\n' + hash.slice(0, 2).join(' ')).length - 25;     /* X counts any link as 23 characters */
    if (url.length > 23) xRoom = Math.min(xRoom, 278 - xTail.length);
    var both = p.title + '. ' + p.summary;
    return {
      facebook: p.title + '\n\n' + p.summary + '\n\n' + verb + ': ' + url,
      instagram: p.title + '\n\n' + p.summary + '\n\n' + bio + '\n\n' + hash.join(' '),
      reels: p.title + '\n\n' + p.summary + '\n\n' + bio + '\n\n' + hash.join(' '),
      tiktok: p.title + '. ' + p.summary + ' ' + hash.join(' '),
      youtube: p.summary + '\n\n' + verb + ': ' + url + '\n\n' + hash.slice(0, 3).join(' '),
      linkedin: p.title + '\n\n' + p.summary + '\n\n' + verb + ': ' + url + (hash.length ? '\n\n' + hash.slice(0, 3).join(' ') : ''),
      x: (both.replace(/([.?!])\. /, '$1 ').length <= xRoom ? both.replace(/([.?!])\. /, '$1 ') : shorten(p.title, xRoom)) + xTail
    };
  }

  return {
    TOPICS: TOPICS, TAGS: TAGS, APPS: APPS, esc: esc, plain: plain, slugify: slugify, niceDate: niceDate, shorten: shorten, youtubeId: youtubeId,
    newestFirst: newestFirst, fillTemplate: fillTemplate, setPart: setPart, getPart: getPart, refreshLists: refreshLists, postPage: postPage, olderLine: olderLine,
    feed: feed, sitemap: sitemap, captions: captions, cleanTags: cleanTags
  };
});
