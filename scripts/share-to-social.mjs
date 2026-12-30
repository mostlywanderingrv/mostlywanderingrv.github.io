/*
  SHARE TO SOCIAL
  ---------------
  GitHub runs this file each time you publish a post.
  It reads data/posts.json, finds posts that have not gone out yet,
  and hands them to Buffer. Buffer then posts them to your apps.

  Your Buffer key is stored in GitHub as a secret. It is never in this file.
  The results are saved in data/share-status.json so nothing gets posted twice.
*/
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const KEY = process.env.BUFFER_API_KEY || '';
const TASK = process.env.TASK || 'new';
const API = process.env.BUFFER_API || 'https://api.buffer.com';
const UPLOADS = process.env.BUFFER_UPLOADS || 'https://uploads.buffer.com/uploads';
const WAIT = Number(process.env.WAIT_MS || 10000);
const STATUS = 'data/share-status.json';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const readJson = async (file, other) => { try { return JSON.parse(await readFile(file, 'utf8')); } catch { return other; } };

/* Which Buffer channel each choice in Post Maker uses */
const SERVICES = { facebook: ['facebook'], instagram: ['instagram'], reels: ['instagram', 'facebook'], tiktok: ['tiktok'], youtube: ['youtube'], linkedin: ['linkedin'], x: ['twitter'] };

async function buffer(query, variables) {
  const res = await fetch(API, { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error('Buffer did not accept the key. Make a new one and connect Buffer again.');
  if (res.status === 429) throw new Error('Buffer asked us to slow down. Try again later.');
  if (!res.ok || body.errors?.length) throw new Error(body.errors?.[0]?.message || `Buffer had a problem (${res.status}).`);
  return body.data;
}

async function getChannels() {
  const { account } = await buffer('query { account { organizations { id } } }');
  const all = [];
  for (const org of account.organizations) {
    const { channels } = await buffer('query Get($id: OrganizationId!) { channels(input: { organizationId: $id }) { id service } }', { id: org.id });
    channels.forEach((c) => all.push({ ...c, org: org.id }));
  }
  return all;
}

/* Buffer keeps its own copy of every picture and clip. Send the file once, then use its id. */
const sent = new Map();
async function upload(file, org) {
  const tag = org + file;
  if (sent.has(tag)) return sent.get(tag);
  const bytes = await readFile(file);
  const code = (s) => Buffer.from(s).toString('base64');
  const res = await fetch(UPLOADS, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`, 'Tus-Resumable': '1.0.0', 'Content-Type': 'application/offset+octet-stream',
      'Upload-Length': String(bytes.length), 'Upload-Metadata': `filename ${code(path.basename(file))},organizationId ${code(org)}`
    },
    body: bytes
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error('The Buffer key cannot upload pictures. Make a new key with every permission turned on.');
  if (!res.ok || !body.id) throw new Error(body.error || `Buffer could not take the file (${res.status}).`);
  sent.set(tag, body.id);
  return body.id;
}

/* Build the post the way each app wants it */
async function build(app, post, channel, site) {
  const url = `${site.url}posts/${post.slug}.html`;
  const card = { url, title: post.title, description: post.summary, thumbnail: { url: site.url + post.wide } };
  const photo = async () => [{ image: { id: await upload(post.card, channel.org), metadata: { altText: post.cover.alt || post.title } } }];
  const clip = async () => {
    if (!post.clip) throw new Error('This app needs a short clip, and this post does not have one.');
    return [{ video: { id: await upload(post.clip, channel.org) } }];
  };
  const base = { channelId: channel.id, text: post.captions[app], schedulingType: 'automatic', mode: post.when === 'addToQueue' ? 'addToQueue' : 'shareNow' };

  if (app === 'facebook') return { ...base, metadata: { facebook: { type: 'post', linkAttachment: card } } };
  if (app === 'linkedin') return { ...base, metadata: { linkedin: { linkAttachment: card } } };
  if (app === 'x') return base;
  if (app === 'instagram') return { ...base, assets: await photo(), metadata: { instagram: { type: 'post', shouldShareToFeed: true } } };
  if (app === 'tiktok') return post.clip ? { ...base, assets: await clip() } : { ...base, assets: await photo(), metadata: { tiktok: { title: post.title.slice(0, 90) } } };
  if (app === 'youtube') return { ...base, text: base.text.replace(/[<>]/g, ''), assets: await clip(), metadata: { youtube: { title: post.title.replace(/[<>]/g, '').slice(0, 100), categoryId: '19' } } };
  if (app === 'reels') return { ...base, assets: await clip(), metadata: channel.service === 'instagram' ? { instagram: { type: 'reel', shouldShareToFeed: true } } : { facebook: { type: 'reel' } } };
  throw new Error('Unknown app: ' + app);
}

async function send(input) {
  const { createPost } = await buffer('mutation Make($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }', { input });
  if (!createPost?.post?.id) throw new Error(createPost?.message || 'Buffer did not accept this post.');
}

/* Apps look at the page to make the link picture, so wait until the page is really online. */
async function waitForPage(url) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(url, { method: 'HEAD' })).ok) return true; } catch { /* not yet */ }
    await sleep(WAIT);
  }
  return false;
}

const { site, posts } = await readJson('data/posts.json', { site: {}, posts: [] });
const status = await readJson(STATUS, { services: [], posts: {} });
const save = () => writeFile(STATUS, JSON.stringify(status, null, 1) + '\n');
status.posts ||= {};

try {
  if (!KEY) {
    Object.assign(status, { ok: false, checkedAt: now(), services: [], error: 'Buffer is not connected yet.' });
    await save(); console.log('No Buffer key yet. Nothing to do.');
  } else {
    const channels = await getChannels();
    Object.assign(status, { ok: true, checkedAt: now(), services: [...new Set(channels.map((c) => c.service))], error: '' });
    await save(); console.log('Connected apps:', status.services.join(', ') || 'none');

    for (const post of TASK === 'check' ? [] : posts) {
      const log = (status.posts[post.slug] ||= {});
      const todo = (post.send || []).filter((app) => SERVICES[app] && (!log[app] || (TASK === 'retry' && log[app].state !== 'sent')));
      if (!todo.length) continue;
      const live = await waitForPage(`${site.url}posts/${post.slug}.html`);

      for (const app of todo) {
        const places = channels.filter((c) => SERVICES[app].includes(c.service));
        const before = log[app]?.done || [], done = [...before], bad = [];
        if (!live) bad.push('The page was not online yet.');
        else if (!places.length) bad.push('This app is not connected in Buffer.');
        else for (const channel of places) {
          if (done.includes(channel.id)) continue;
          try { await send(await build(app, post, channel, site)); done.push(channel.id); }
          catch (e) { bad.push(e.message); }
        }
        log[app] = { state: bad.length ? 'failed' : 'sent', at: now(), done, ...(bad.length ? { note: bad.join(' ') } : {}) };
        await save(); console.log(post.slug, app, log[app].state, log[app].note || '');
      }
    }
  }
} catch (e) {
  Object.assign(status, { ok: false, checkedAt: now(), error: e.message });
  await save(); console.error(e.message); process.exitCode = 1;
}
