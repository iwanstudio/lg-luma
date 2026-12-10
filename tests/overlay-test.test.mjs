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

function probe(
  apps = [
    { id: 'netflix', title: 'Netflix' },
    { id: 'youtube.leanback.v4', title: 'YouTube' },
  ],
) {
  const keys = new Map();
  const events = new Map();
  let closed = 0;
  let focused;
  let service;
  let timeout;
  let activated = 0;
  class Element {
    constructor() {
      this.children = [];
      this.attributes = new Map();
      this.events = new Map();
      this.value = '';
    }
    set textContent(value) {
      this.value = value;
      this.children = [];
    }
    get textContent() {
      return this.value;
    }
    setAttribute(name, value) {
      this.attributes.set(name, value);
    }
    getAttribute(name) {
      return this.attributes.get(name) ?? null;
    }
    appendChild(child) {
      this.children.push(child);
    }
    addEventListener(name, callback) {
      this.events.set(name, callback);
    }
    focus() {
      focused = this;
      this.events.get('focus')?.();
    }
    click() {
      this.events.get('click')?.();
    }
    scrollIntoView() {
      this.scrolled = true;
    }
  }
  const elements = new Map(['apps', 'status', 'hint'].map((id) => [id, new Element()]));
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
      documentElement: {},
      createElement: () => new Element(),
      getElementById: (id) => elements.get(id),
      addEventListener: (name, callback) => keys.set(name, callback),
    },
    window: {
      PalmSystem: {
        launchParams: JSON.stringify({ version: 1, apps }),
        activate() {
          activated++;
        },
        stageReady() {},
      },
      close() {
        closed++;
      },
      addEventListener: (name, callback) => events.set(name, callback),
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
      return elements.get('apps').children.indexOf(focused);
    },
    get service() {
      return service;
    },
    get status() {
      return elements.get('status').textContent;
    },
    get buttons() {
      return elements.get('apps').children;
    },
    get activated() {
      return activated;
    },
    expire() {
      timeout();
    },
    relaunch(apps) {
      events.get('webOSRelaunch')({ detail: { version: 1, apps } });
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

test('favorites refresh on relaunch in order and stale launches cannot close the new bar', () => {
  const app = probe();
  app.key(13);
  const old = app.service;
  app.relaunch([
    { id: 'org.jellyfin.webos', title: 'Jellyfin' },
    { id: 'netflix', title: 'Netflix' },
  ]);
  assert.equal(old.cancelled, true);
  assert.deepEqual(
    app.buttons.map((button) => button.textContent),
    ['Jellyfin', 'Netflix', 'Pełny ekran Lumy', 'Zamknij pasek'],
  );
  old.onservicecallback('{"returnValue":true}');
  assert.equal(app.closed, 0);
  assert.equal(app.activated, 1);
  assert.equal(app.focused, 0);
});

test('full Home requests are explicit and empty pins never invent default applications', () => {
  const app = probe([]);
  assert.equal(app.buttons.length, 2);
  assert.match(app.status, /Brak przypiętych/);
  app.key(13);
  assert.equal(app.service.payload.id, 'com.ecklf.luma');
  assert.equal(app.service.payload.params.lumaFullHome, true);
});

test('app titles remain text and malformed or duplicate ids are rejected', () => {
  const title = '<img src=x onerror=alert(1)>';
  const app = probe([
    { id: 'netflix', title },
    { id: 'netflix', title: 'Duplicate' },
    { id: 'bad id', title: 'Bad' },
    { id: 'com.ecklf.luma.overlaytest', title: 'Self' },
  ]);
  assert.equal(app.buttons.length, 3);
  assert.equal(app.buttons[0].textContent, title);
  assert.equal(app.buttons[0].children.length, 0);
});
