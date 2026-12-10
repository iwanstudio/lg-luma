(function () {
  'use strict';
  var buttons = Array.prototype.slice.call(document.querySelectorAll('button'));
  var status = document.getElementById('status');
  var selected = 0;
  var pending = null;
  var timer = null;

  function focus(index) {
    selected = (index + buttons.length) % buttons.length;
    buttons[selected].focus();
  }

  function close() {
    if (pending) pending.cancel();
    clearTimeout(timer);
    pending = null;
    window.close();
  }

  function launch(id) {
    if (pending) return;
    if (typeof PalmServiceBridge === 'undefined') {
      status.textContent = 'Podgląd na komputerze. Uruchamianie aplikacji działa na telewizorze.';
      return;
    }
    status.textContent = 'Otwieranie aplikacji…';
    var bridge = new PalmServiceBridge();
    pending = bridge;
    timer = setTimeout(function () {
      if (pending !== bridge) return;
      pending = null;
      bridge.cancel();
      status.textContent = 'Brak odpowiedzi telewizora. Spróbuj ponownie albo naciśnij Wstecz.';
    }, 8000);
    bridge.onservicecallback = function (reply) {
      if (pending !== bridge) return;
      clearTimeout(timer);
      pending = null;
      try {
        var result = JSON.parse(reply);
        if (result.returnValue === true) {
          window.close();
        } else {
          status.textContent =
            'Nie udało się otworzyć aplikacji: ' + (result.errorText || 'brak dostępu');
        }
      } catch {
        status.textContent = 'Telewizor zwrócił nieczytelną odpowiedź.';
      }
    };
    try {
      bridge.call('luna://com.webos.applicationManager/launch', JSON.stringify({ id: id }));
    } catch {
      clearTimeout(timer);
      pending = null;
      status.textContent = 'Nie udało się wysłać polecenia do telewizora.';
    }
  }

  buttons.forEach(function (button, index) {
    button.addEventListener('focus', function () {
      selected = index;
    });
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-app');
      if (id) launch(id);
      else close();
    });
  });
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 37 || event.keyCode === 39) {
      event.preventDefault();
      focus(selected + (event.keyCode === 37 ? -1 : 1));
    } else if (event.keyCode === 13) {
      event.preventDefault();
      buttons[selected].click();
    } else if (event.keyCode === 461 || event.keyCode === 27) {
      event.preventDefault();
      close();
    }
  });
  window.addEventListener('webOSRelaunch', function () {
    focus(selected);
  });
  focus(0);
  if (window.PalmSystem && window.PalmSystem.stageReady) window.PalmSystem.stageReady();
})();
