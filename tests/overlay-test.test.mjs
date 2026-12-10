import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

const source = await fs.readFile(new URL('../tv/overlay-test/overlay.js', import.meta.url), 'utf8');

test('overlay launch does not request a full-screen splash or spinner', async () => {
  const manifest = JSON.parse(
    await fs.readFile(new URL('../tv/overlay-test/appinfo.json', import.meta.url), 'utf8'),
  );
  assert.equal(manifest.defaultWindowType, 'overlay');
  assert.equal(manifest.transparent, true);
  assert.equal(manifest.noSplashOnLaunch, true);
  assert.equal(manifest.spinnerOnLaunch, false);
});

function probe() {
  const keys = new Map();
  const callbacks = new Map();
  let closed = 0;
  let focused = -1;
  let service;
  let timeout;
  const status = { textContent: '' };
  const ids = ['netflix', 'youtube.leanback.v4', 'com.ecklf.luma', null];
  const buttons = ids.map((id, index) => ({
    focus() {
      focused = index;
      callbacks.get(`focus${index}`)?.();
    },
    click() {
      callbacks.get(`click${index}`)();
    },
    addEventListener(name, callback) {
      callbacks.set(`${name}${index}`, callback);
    },
    getAttribute() {
      return id;
    },
  }));
  class Bridge {
    constructor() {
      service = this;
    }
    call(uri, payload) {
      this.uri = uri;
      this.payload = JSON.parse(payload);
    }
    cancel() {
      this.cancelled = true;
    }
  }
  vm.runInNewContext(source, {
    PalmServiceBridge: Bridge,
    document: {
      querySelectorAll: () => buttons,
      getElementById: () => status,
      addEventListener: (name, callback) => keys.set(name, callback),
    },
    window: {
      close() {
        closed++;
      },
      addEventListener() {},
    },
    setTimeout(callback) {
      timeout = callback;
      return 1;
    },
    clearTimeout() {},
  });
  return {
    get closed() {
      return closed;
    },
    get focused() {
      return focused;
    },
    get service() {
      return service;
    },
    get status() {
      return status.textContent;
    },
    expire() {
      timeout();
    },
    key(keyCode) {
      keys.get('keydown')({ keyCode, preventDefault() {} });
    },
  };
}

test('remote navigation wraps and Back closes the overlay', () => {
  const app = probe();
  assert.equal(app.focused, 0);
  app.key(37);
  assert.equal(app.focused, 3);
  app.key(39);
  assert.equal(app.focused, 0);
  app.key(461);
  assert.equal(app.closed, 1);
});

test('launch closes only after success and leaves failures visible', () => {
  const app = probe();
  app.key(39);
  app.key(13);
  assert.equal(app.service.payload.id, 'youtube.leanback.v4');
  assert.equal(app.closed, 0);
  app.service.onservicecallback('{"returnValue":false,"errorText":"Denied"}');
  assert.match(app.status, /Denied/);
  assert.equal(app.closed, 0);
  app.key(13);
  app.service.onservicecallback('{"returnValue":true}');
  assert.equal(app.closed, 1);
});

test('timed out calls are cancelled and late replies cannot close the overlay', () => {
  const app = probe();
  app.key(13);
  const service = app.service;
  app.expire();
  assert.equal(service.cancelled, true);
  assert.match(app.status, /Brak odpowiedzi/);
  service.onservicecallback('{"returnValue":true}');
  assert.equal(app.closed, 0);
});
