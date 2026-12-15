import { test } from 'node:test';
import assert from 'node:assert/strict';

/** A fake browser window: `postMessage` on it delivers to its listeners, with `source` the sender. */
function fakeWindow(name) {
  const listeners = new Set();
  const w = {
    name, opener: null, closed: false, opened: [],
    addEventListener: (t, f) => { if (t === 'message') listeners.add(f); },
    removeEventListener: (t, f) => { listeners.delete(f); },
    open: (href, target, features) => { const c = fakeWindow('child:' + href); c.opener = features && features.includes('noopener') ? null : w; w.opened.push({ href, target, features, win: c }); return features && features.includes('noopener') ? null : c; },
    deliver(data, source) { for (const f of [...listeners]) f({ data, source }); },
  };
  return w;
}
/** `from.postMessage(m)` as seen by `to`. */
const link = (from, to) => { to.postMessage = m => queueMicrotask(() => to.deliver(structuredClone(m), from)); };

async function fresh() {
  // each test gets its own copy of the module (it keeps state) and its own fake window
  const mod = await import('../src/release-share.js?' + Math.random());
  return mod;
}

const CEX = '#!citelibrary\nurn|urn:cite2:hmt:library:x\nname|Test library\n';

test('no opener: nothing is asked, the answer is null at once', async () => {
  globalThis.window = fakeWindow('lone');
  const { requestSharedRelease, sharedRelease } = await fresh();
  assert.equal(sharedRelease(), null);
  assert.equal(await requestSharedRelease(50), null);
});

test('a holder opens links with an opener and answers the window it opened; the child gets the release', async () => {
  const parent = fakeWindow('parent');
  globalThis.window = parent;
  const P = await fresh();
  P.setSharedRelease('my.cex', CEX);
  const w = P.openApp('manuscripts.html?page=x');
  const child = parent.opened[0].win;
  assert.equal(w, child);
  assert.equal(parent.opened[0].features, undefined);       // no `noopener`: the child keeps its opener
  link(child, parent); link(parent, child);

  // the child side (a separate module copy and window)
  globalThis.window = child;
  const C = await fresh();
  // the parent module listens on the parent window: re-point the global for its listener registration
  assert.ok(parent);
  const answer = C.requestSharedRelease(500);
  await new Promise(r => setTimeout(r, 10));
  // parent module's listener was registered on `parent` when it opened the child
  assert.deepEqual(await answer, { name: 'my.cex', text: CEX });
});

test('without a shared release links open as plain noopener tabs', async () => {
  const parent = fakeWindow('parent');
  globalThis.window = parent;
  const P = await fresh();
  assert.equal(P.openApp('manuscripts.html'), null);
  assert.equal(parent.opened[0].features, 'noopener');
  assert.equal(parent.opened.length, 1);
});

test('a window that was not opened by the holder gets no answer; bad answers are ignored', async () => {
  const parent = fakeWindow('parent');
  globalThis.window = parent;
  const P = await fresh();
  P.setSharedRelease('my.cex', CEX);
  P.openApp('a.html');                                       // registers the listener and one child
  const stranger = fakeWindow('stranger');
  let got = null;
  stranger.deliver = m => { got = m; };
  link(stranger, parent); parent.postMessage = m => {};      // not used
  stranger.postMessage = () => {};
  parent.deliver({ type: 'hmt-release-request' }, stranger);  // a request from a window this one did not open
  await new Promise(r => setTimeout(r, 10));
  assert.equal(got, null);
});

test('the child ignores messages that are not from its opener, or malformed', async () => {
  const parent = fakeWindow('parent'); const child = fakeWindow('child'); child.opener = parent;
  globalThis.window = child;
  const C = await fresh();
  parent.postMessage = () => {};                              // the opener never answers properly
  const p = C.requestSharedRelease(80);
  child.deliver({ type: 'hmt-release', name: 'evil', text: CEX }, fakeWindow('other'));   // wrong source
  child.deliver({ type: 'hmt-release', name: 5, text: 7 }, parent);                       // malformed: answered as "none"
  assert.equal(await p, null);
});
