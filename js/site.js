/* Small helpers for the public pages. The site still works if this file is missing. */
(function () {
  'use strict';

  /* Underline the page you are on */
  var here = location.pathname.split('/').pop() || 'index.html';
  var inPost = document.querySelector('.post .kicker a');
  if (inPost) here = inPost.getAttribute('href').split('/').pop();
  document.querySelectorAll('.top nav a').forEach(function (a) {
    if (a.getAttribute('href').split('/').pop() === here) a.setAttribute('aria-current', inPost ? 'true' : 'page');
  });

  /* Social links at the bottom of the page */
  var list = document.querySelector('[data-social]');
  if (list && window.MW_SOCIAL) {
    Object.keys(window.MW_SOCIAL).reverse().forEach(function (name) {
      var url = window.MW_SOCIAL[name];
      if (!/^https:\/\//i.test(url)) return;
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = url; a.textContent = name; a.target = '_blank'; a.rel = 'noopener noreferrer me';
      li.appendChild(a); list.insertBefore(li, list.firstChild);
    });
  }

  /* YouTube loads only after someone presses play, so pages open fast */
  document.querySelectorAll('.yt').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || location.protocol === 'file:') return;
      e.preventDefault();
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.yt + '?autoplay=1&rel=0';
      f.title = a.textContent.trim();
      f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      a.replaceWith(f); f.focus();
    });
  });

  /* Copy the link */
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var words = b.textContent;
      navigator.clipboard.writeText(b.dataset.copy).then(function () { b.textContent = 'Link copied'; }, function () { b.textContent = b.dataset.copy; });
      setTimeout(function () { b.textContent = words; }, 2500);
    });
  });

  /* Topic buttons show up once there are enough posts to need them */
  var topics = document.querySelector('[data-topics]'), rows = [].slice.call(document.querySelectorAll('.row'));
  if (topics && rows.length > 5) {
    var names = ['All'].concat(rows.map(function (r) { return r.dataset.topic; }).filter(function (t, i, all) { return all.indexOf(t) === i; }));
    names.forEach(function (n, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', function () {
        topics.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        rows.forEach(function (r) { r.hidden = n !== 'All' && r.dataset.topic !== n; });
      });
      topics.appendChild(b);
    });
    topics.hidden = false;
  }

  /* Draw the road that winds between the posts on the home page */
  var stops = document.querySelector('.stops');
  if (stops && stops.querySelectorAll('.stop').length > 1) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), tar = document.createElementNS(NS, 'path'), paint = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'road'); svg.setAttribute('aria-hidden', 'true');
    tar.setAttribute('class', 'tar'); paint.setAttribute('class', 'paint');
    svg.appendChild(tar); svg.appendChild(paint);
    var draw = function () {
      var w = stops.clientWidth, h = stops.clientHeight, d, narrow = w < 720;
      var items = [].slice.call(stops.querySelectorAll('.stop'));
      if (narrow) {
        d = 'M 14 0'; var y = 0, side = 1;
        h += 120; while (y < h) { var next = Math.min(y + 190, h); d += ' C ' + (14 + 13 * side) + ' ' + (y + (next - y) * 0.35) + ', ' + (14 + 13 * side) + ' ' + (y + (next - y) * 0.65) + ', 14 ' + next; y = next; side = -side; }
      } else {
        var mid = w / 2, swing = Math.min(w * 0.045, 52), above = stops.offsetTop + 20, pts = [[mid - swing, -above]];
        items.forEach(function (el, i) { pts.push([mid + (i % 2 ? swing : -swing) * -1, el.offsetTop + 60 + el.offsetHeight * 0.32]); });
        pts.push([mid, h + 160]);
        d = 'M ' + pts[0][0] + ' ' + pts[0][1];
        for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], m = (a[1] + b[1]) / 2; d += ' C ' + a[0] + ' ' + m + ', ' + b[0] + ' ' + m + ', ' + b[0] + ' ' + b[1]; }
      }
      tar.setAttribute('d', d); paint.setAttribute('d', d);
    };
    var box = document.createElement('div');
    box.appendChild(svg); stops.parentNode.style.position = 'relative'; stops.parentNode.insertBefore(box, stops);
    var place = function () { box.style.cssText = 'position:absolute;pointer-events:none;left:0;right:0;top:' + stops.offsetTop + 'px;height:' + stops.offsetHeight + 'px'; draw(); };
    place();
    if (window.ResizeObserver) new ResizeObserver(place).observe(stops);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }
})();
