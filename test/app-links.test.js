import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appHref, appUrl, relativeLinks, setRelativeLinks, APP_SITE } from '../src/app-links.js';

test('appHref: relative by default, or on GitHub Pages', () => {
  assert.equal(appHref('codices', { text: 'urn:cts:greekLit:tlg0012.tlg001.msA:1.1' }), 'codices.html?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1');
  assert.equal(appHref('codices', { page: 'urn:cite2:hmt:msA.v1:12r' }, false), 'https://neelsmith.github.io/hmt-apps/codices.html?page=urn:cite2:hmt:msA.v1:12r');
  assert.equal(appHref('images'), 'images.html');
  assert.equal(appHref('images', { images: 'urn:cite2:a:b:1,urn:cite2:a:b:2' }), 'images.html?images=urn:cite2:a:b:1,urn:cite2:a:b:2');
  assert.equal(appHref('images', { image: 'urn:cite2:hmt:vaimg.2017a:V1@0.1,0.2,0.3,0.4' }, false), APP_SITE + 'images.html?image=urn:cite2:hmt:vaimg.2017a:V1@0.1,0.2,0.3,0.4');
});

test('the setting: relative by default; appUrl follows it', () => {
  assert.equal(relativeLinks(), true);
  assert.equal(appUrl('codices', { page: 'p' }), 'codices.html?page=p');
  setRelativeLinks(false, false);
  assert.equal(appUrl('codices', { page: 'p' }), APP_SITE + 'codices.html?page=p');
  setRelativeLinks(true, false);
  assert.equal(appUrl('codices', { page: 'p' }), 'codices.html?page=p');
});
