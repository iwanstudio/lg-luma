# Luma 2.9.0 — tryb świąteczny i test nakładki

## Tryb świąteczny

W **Ustawienia → Ogólne** (pierwsza sekcja) naciśnij OK na pozycji
**Tryb świąteczny (1 grudnia – 2 lutego)**, aby przełączać:
Automatyczny → Włączony → Wyłączony. Domyślnie działa tryb automatyczny.
Zakres dat obejmuje cały 1 grudnia i cały 2 lutego, według lokalnej daty telewizora.

Śnieg pojawia się na ekranie głównym. Blokada rodzicielska dostaje również
lampki i bombki przy górnej krawędzi, poza panelem PIN. Ograniczenie animacji
zatrzymuje ruch dekoracji. Efekty nie pobierają klatek ani nie zapisują ich na dysku.

**Świąteczna tapeta w trybie świątecznym** to osobny przełącznik, domyślnie wyłączony.
Zwykła tapeta pozostaje zapamiętana i wraca po wyłączeniu trybu lub zakończeniu sezonu.
Ustawienia zapisują się dotychczasowym mechanizmem Lumy; ta wersja nie zmienia
synchronizacji dwóch plików preferences.json.

## Opcjonalna nakładka testowa

Drugi pakiet to `com.ecklf.luma.overlaytest_0.1.1_all.ipk`.
Jest to mała aplikacja webowa sprawdzająca warstwę `overlay` i przezroczystość
na webOS 5. Główna Luma pozostaje natywną aplikacją Rust/SDL.
Pakiet nie zmienia mapowania Home ani autostartu. Dwukrotne Home nie jest
jeszcze obsługiwane — najpierw potrzebne jest potwierdzenie działania warstwy.

Wersja 0.1.0 na telewizorze pokazała pasek, ale Netflix opuszczał odtwarzanie:
po szarym tle i czarnym ekranie wracało menu filmu. Wersja 0.1.1 wyłącza
systemowy splash oraz spinner. Sprawdzamy hipotezę, że pełnoekranowa warstwa
startowa przerywa film, zanim powstanie właściwe okno overlay. Działanie
odtwarzania w tle nie jest jeszcze potwierdzone. Główna Luma pozostaje w wersji 2.9.0.

Po instalacji obu pakietów można otworzyć nakładkę z ustawień Lumy.
Aby sprawdzić ją nad filmem, uruchom Netflix albo YouTube, a następnie z SSH:

```sh
luna-send -n 1 'luna://com.webos.applicationManager/launch' '{"id":"com.ecklf.luma.overlaytest"}'
```

Pasek zawiera Netflix, YouTube, pełny ekran Lumy oraz zamknięcie paska.
Strzałki lewo/prawo wybierają przycisk, OK go uruchamia, Wstecz zamyka nakładkę.
Sprawdź, czy obraz i dźwięk filmu trwają, czy tło nad paskiem jest przezroczyste
oraz czy po Wstecz pilot wraca do aplikacji bez jej ponownego uruchomienia.
Sam widoczny pasek nie dowodzi ciągłego odtwarzania.

## Budowanie

Główny pakiet: standardowe `pnpm assets`, `pnpm build`, `node tools/package.mjs`.
Następnie `node tools/package-overlay.mjs` buduje osobny pakiet testowy,
korzystając z wygenerowanej ikony. `fast-build.yml` wykonuje oba pakowania
po kontroli i testach Rusta oraz testach obsługi nakładki.

Integracja Home Assistant pozostaje bez zmian. Do tej wersji nie trzeba aktualizować HACS.
