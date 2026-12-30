/* Talks to your own GitHub account. Nothing here goes to anyone else. */
window.GitHub = (function () {
  'use strict';
  var API = 'https://api.github.com';
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function b64(buf) { var b = new Uint8Array(buf), s = '', n = 32768; for (var i = 0; i < b.length; i += n) s += String.fromCharCode.apply(null, b.subarray(i, i + n)); return btoa(s); }

  function Site(key, owner, repo) { this.key = key; this.owner = owner || ''; this.repo = repo || ''; this.branch = 'main'; }

  Site.prototype.call = async function (method, path, body, kind) {
    var res;
    try {
      res = await fetch(API + path, {
        method: method, cache: 'no-store',
        headers: Object.assign({ Authorization: 'Bearer ' + this.key, Accept: kind === 'raw' ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) { throw say('We could not reach GitHub. Check your internet and try again.', 0); }
    if (res.ok) return res.status === 204 ? null : kind === 'raw' ? res.text() : res.json();
    var more = ''; try { more = (await res.json()).message || ''; } catch (e) { /* no details */ }
    if (res.status === 401) throw say('Your key did not work. It may be old or missing a letter. Make a new one in Set up, step 2.', 401);
    if (res.status === 403 && /rate limit/i.test(more)) throw say('GitHub asked us to slow down. Wait a few minutes and try again.', 429);
    if (res.status === 403) throw say('Your key is not allowed to do this. Make a new key in Set up, step 2, and choose All repositories.', 403);
    throw say(more || 'GitHub had a problem (' + res.status + '). Try again in a minute.', res.status);
  };
  function say(words, code) { var e = new Error(words); e.code = code; return e; }

  Site.prototype.at = function (rest) { return '/repos/' + this.owner + '/' + this.repo + rest; };
  Site.prototype.me = function () { return this.call('GET', '/user'); };
  Site.prototype.info = function () { return this.call('GET', '/repos/' + this.owner + '/' + this.repo); };
  Site.prototype.text = function (path) { return this.call('GET', this.at('/contents/' + path.split('/').map(encodeURIComponent).join('/') + '?ref=' + this.branch), null, 'raw'); };
  Site.prototype.json = async function (path) { return JSON.parse(await this.text(path)); };
  Site.prototype.maybe = async function (path, other) { try { return await this.json(path); } catch (e) { if (e.code === 404) return other; throw e; } };
  Site.prototype.files = async function () {
    var t = await this.call('GET', this.at('/git/trees/' + this.branch + '?recursive=1')), m = {};
    t.tree.forEach(function (f) { if (f.type === 'blob') m[f.path] = f.sha; }); return m;
  };

  /* Send a set of files as one change. Each file is { path, text } or { path, blob } or { path, gone: true } */
  Site.prototype.send = async function (files, note, progress) {
    var me = this, tree = [], done = 0, blobs = files.filter(function (f) { return f.blob; });
    files.filter(function (f) { return !f.blob; }).forEach(function (f) {
      tree.push(f.gone ? { path: f.path, mode: '100644', type: 'blob', sha: null } : { path: f.path, mode: '100644', type: 'blob', content: f.text });
    });
    async function worker() {
      var f; while ((f = blobs.shift())) {
        var r = await me.call('POST', me.at('/git/blobs'), { content: b64(await f.blob.arrayBuffer()), encoding: 'base64' });
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: r.sha }); done++; if (progress) progress(done);
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    for (var i = 0; ; i++) {
      var head = await this.call('GET', this.at('/git/ref/heads/' + this.branch)), last = await this.call('GET', this.at('/git/commits/' + head.object.sha));
      var t = await this.call('POST', this.at('/git/trees'), { base_tree: last.tree.sha, tree: tree });
      var c = await this.call('POST', this.at('/git/commits'), { message: note, tree: t.sha, parents: [head.object.sha] });
      try { return await this.call('PATCH', this.at('/git/refs/heads/' + this.branch), { sha: c.sha }); }
      catch (e) { if (i > 2 || (e.code !== 422 && e.code !== 409)) throw e; await wait(1500); }  /* something else changed at the same moment, so try again on top of it */
    }
  };

  Site.prototype.pages = async function () {
    try { await this.call('POST', this.at('/pages'), { build_type: 'legacy', source: { branch: this.branch, path: '/' } }); }
    catch (e) { if (e.code !== 409) throw e; }
    return this.call('GET', this.at('/pages'));
  };
  Site.prototype.secret = async function (name, value) {
    var k = await this.call('GET', this.at('/actions/secrets/public-key'));
    return this.call('PUT', this.at('/actions/secrets/' + name), { encrypted_value: MWSeal.seal(value, k.key), key_id: k.key_id });
  };
  Site.prototype.run = async function (task) {
    for (var i = 0; ; i++) {
      try { return await this.call('POST', this.at('/actions/workflows/share.yml/dispatches'), { ref: this.branch, inputs: { task: task } }); }
      catch (e) { if (i > 5 || (e.code !== 404 && e.code !== 422)) throw e; await wait(4000); }  /* a brand new site needs a moment */
    }
  };
  /* GitHub names every file by its contents. Same name means nothing changed. */
  Site.fingerprint = async function (bytes) {
    var top = new TextEncoder().encode('blob ' + bytes.byteLength + '\0'), all = new Uint8Array(top.length + bytes.byteLength);
    all.set(top); all.set(new Uint8Array(bytes), top.length);
    if (!window.crypto || !crypto.subtle) return slowHash(all);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', all))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  };
  function slowHash(b) {     /* same answer, for browsers that turn the fast way off for files on your computer */
    var n = b.length, w = new Uint32Array((((n + 8) >> 6) + 1) * 16), h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0], x = new Uint32Array(80), i, t;
    for (i = 0; i < n; i++) w[i >> 2] |= b[i] << (24 - (i % 4) * 8);
    w[n >> 2] |= 0x80 << (24 - (n % 4) * 8); w[w.length - 2] = Math.floor(n / 536870912); w[w.length - 1] = (n * 8) >>> 0;
    var r = function (v, k) { return (v << k) | (v >>> (32 - k)); };
    for (i = 0; i < w.length; i += 16) {
      var a = h[0], c = h[1], d = h[2], e = h[3], f = h[4];
      for (t = 0; t < 80; t++) {
        x[t] = t < 16 ? w[i + t] : r(x[t - 3] ^ x[t - 8] ^ x[t - 14] ^ x[t - 16], 1);
        var g = t < 20 ? ((c & d) | (~c & e)) + 0x5A827999 : t < 40 ? (c ^ d ^ e) + 0x6ED9EBA1 : t < 60 ? ((c & d) | (c & e) | (d & e)) + 0x8F1BBCDC : (c ^ d ^ e) + 0xCA62C1D6;
        var z = (r(a, 5) + g + f + x[t]) | 0; f = e; e = d; d = r(c, 30); c = a; a = z;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + c) | 0; h[2] = (h[2] + d) | 0; h[3] = (h[3] + e) | 0; h[4] = (h[4] + f) | 0;
    }
    return h.map(function (v) { return (v >>> 0).toString(16).padStart(8, '0'); }).join('');
  }
  Site.slowHash = slowHash;
  Site.wait = wait;
  return Site;
})();
