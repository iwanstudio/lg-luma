(function () {
  'use strict';
  var list = document.getElementById('apps');
  var hint = document.getElementById('hint');
  var status = document.getElementById('status');
  var buttons = [];
  var selected = 0;
  var pending = null;
  var timer = null;
  var labels = {
    hint: 'Wstecz zamyka · Dwa szybkie Home: ekran główny',
    home: 'Pełny ekran Lumy',
    close: 'Zamknij pasek',
    empty: 'Brak przypiętych aplikacji. Wybierz je na ekranie głównym Lumy.',
    opening: 'Otwieranie aplikacji…',
    error: 'Nie udało się otworzyć aplikacji.',
    timeout: 'Brak odpowiedzi telewizora. Spróbuj ponownie albo naciśnij Wstecz.',
  };
  function focus(index) {
    if (!buttons.length) return;
    selected = (index + buttons.length) % buttons.length;
    buttons[selected].focus();
    buttons[selected].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function cancelPending() {
    if (pending) pending.cancel();
    clearTimeout(timer);
    pending = null;
  }
  function close() {
    cancelPending();
    window.close();
  }
  function launch(id, params) {
    if (pending) return;
    if (typeof PalmServiceBridge === 'undefined') {
      status.textContent = labels.error;
      return;
    }
    status.textContent = labels.opening;
    var bridge = new PalmServiceBridge();
    pending = bridge;
    timer = setTimeout(function () {
      if (pending !== bridge) return;
      pending = null;
      bridge.cancel();
      status.textContent = labels.timeout;
    }, 8000);
    bridge.onservicecallback = function (reply) {
      if (pending !== bridge) return;
      clearTimeout(timer);
      pending = null;
      try {
        var result = JSON.parse(reply);
        if (result.returnValue === true) window.close();
        else status.textContent = labels.error + (result.errorText ? ' ' + result.errorText : '');
      } catch {
        status.textContent = labels.error;
      }
    };
    try {
      bridge.call(
        'luna://com.webos.applicationManager/launch',
        JSON.stringify({ id: id, params: params || {} }),
      );
    } catch {
      clearTimeout(timer);
      pending = null;
      status.textContent = labels.error;
    }
  }
  function button(title, id, params) {
    var element = document.createElement('button');
    element.textContent = title;
    element.setAttribute('type', 'button');
    if (id) element.setAttribute('data-app', id);
    var index = buttons.length;
    element.addEventListener('focus', function () {
      selected = index;
    });
    element.addEventListener('click', function () {
      if (id) launch(id, params);
      else close();
    });
    list.appendChild(element);
    buttons.push(element);
  }
  function parse(value) {
    try {
      if (typeof value === 'string') value = JSON.parse(value);
      if (value && value.params && value.version !== 1) value = value.params;
      return value && value.version === 1 && Array.isArray(value.apps) ? value : null;
    } catch {
      return null;
    }
  }
  function launchParams(event) {
    var value = event && parse(event.detail);
    if (!value && window.PalmSystem) value = parse(window.PalmSystem.launchParams);
    return value;
  }
  function render(value) {
    cancelPending();
    buttons = [];
    list.textContent = '';
    selected = 0;
    if (value && value.labels)
      Object.keys(labels).forEach(function (key) {
        if (typeof value.labels[key] === 'string') labels[key] = value.labels[key];
      });
    if (value && typeof value.language === 'string') document.documentElement.lang = value.language;
    hint.textContent = labels.hint;
    var seen = Object.create(null);
    if (value)
      value.apps.forEach(function (app) {
        if (
          !app ||
          typeof app.id !== 'string' ||
          !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,255}$/.test(app.id) ||
          app.id === 'com.ecklf.luma.overlaytest' ||
          seen[app.id]
        )
          return;
        seen[app.id] = true;
        button(typeof app.title === 'string' ? app.title.slice(0, 120) : app.id, app.id);
      });
    status.textContent = buttons.length ? '' : labels.empty;
    button(labels.home, 'com.ecklf.luma', { lumaFullHome: true });
    button(labels.close, null);
    focus(0);
  }
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 37 || event.keyCode === 39) {
      event.preventDefault();
      focus(selected + (event.keyCode === 37 ? -1 : 1));
    } else if (event.keyCode === 13) {
      event.preventDefault();
      if (buttons[selected]) buttons[selected].click();
    } else if (event.keyCode === 461 || event.keyCode === 27) {
      event.preventDefault();
      close();
    }
  });
  document.addEventListener(
    'webOSLaunch',
    function (event) {
      var value = launchParams(event);
      if (value) render(value);
    },
    true,
  );
  document.addEventListener(
    'webOSRelaunch',
    function (event) {
      var value = launchParams(event);
      if (value) render(value);
      else focus(selected);
      if (window.PalmSystem && window.PalmSystem.activate) window.PalmSystem.activate();
    },
    true,
  );
  render(launchParams(null));
  if (window.PalmSystem && window.PalmSystem.stageReady) window.PalmSystem.stageReady();
})();
