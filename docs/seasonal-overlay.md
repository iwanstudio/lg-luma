# Luma 2.10.0 — Home, pasek aplikacji i świąteczna blokada

## Home i przypięcia

- Jedno krótkie Home: otwarcie paska po około 350 ms.
- Dwa krótkie Home w odstępie do 350 ms: pełny ekran główny Lumy.
- Wstecz na pasku: zamknięcie paska i powrót sterowania do aplikacji pod nim.
- Pasek zawiera aplikacje przypięte na ekranie głównym Lumy, w tej samej kolejności.
  Zmiany przypięć są przekazywane przy następnym otwarciu, bez osobnej konfiguracji.
- Pusta lista przypięć nie jest zastępowana listą wszystkich aplikacji.
- Pozycje „Pełny ekran Lumy” i „Zamknij pasek” są na końcu listy.
- Tło paska ma krycie 84%; tekst i zaznaczenie pozostają czytelne.

Potrzebne są oba pakiety: Luma 2.10.0 i pasek 0.2.0
(`com.ecklf.luma.overlaytest_0.2.0_all.ipk`). Najpierw należy zainstalować pasek.
Zachowujemy ID pakietu testowego, aby aktualizacja zastąpiła wersję 0.1.1.

Obsługa pojedynczego i podwójnego Home działa w natywnym procesie Lumy uruchomionym
jako systemowy Home, przez istniejącą subskrypcję registerApp. Nie zmieniamy
systemowych filtrów klawiszy, mikrofonu, wskaźnika ani skrótów numerycznych LG.
Krótki czas oczekiwania pozwala rozpoznać podwójne Home przed uruchomieniem nakładki.

Tylko zdarzenia SAM `relaunch` z powodem `hotKey` trafiają do tego mechanizmu.
Jawne uruchomienie kafelka Lumy, powrót systemowy i blokada rodzicielska otwierają
pełny ekran bez oczekiwania. Blokada anuluje oczekujące otwarcie paska. Jeśli pasek
nie jest zainstalowany lub jego start się nie powiedzie, Luma otwiera pełny ekran.

Pasek otrzymuje wyłącznie identyfikatory, nazwy aplikacji i napisy interfejsu.
Nie otrzymuje kodu parowania, adresu ani tokena Home Assistant i nie czyta plików ustawień.

## Świąteczna blokada

W sezonie lub po ręcznym włączeniu trybu świątecznego:

- śnieg zastępuje kolorowe bańki,
- złote dzwonki zastępują skaczące klocki,
- tło przedstawia zimowy las z choinkami,
- bombki i lampki u góry pozostają,
- pole PIN i przyciski pozostają odsłonięte,
- ograniczenie animacji zatrzymuje ruch.

Tło blokady działa niezależnie od przełącznika świątecznej tapety na ekranie głównym.
Poza trybem świątecznym blokada zachowuje dotychczasowe bańki i klocki.

## Stan testów sprzętowych

Użytkownik potwierdził, że po wyłączeniu splash/spinner w pasku 0.1.1 szare tło zniknęło,
a Netflix nadal odtwarza film pod nakładką. Zachowujemy te ustawienia w 0.2.0.
Nowe rozpoznawanie Home, przekazywanie przypięć i wygląd blokady trzeba sprawdzić
na telewizorze po instalacji. Testy jednostkowe nie potwierdzają zachowania kompozytora.

W razie problemu z Home można jawnie otworzyć pełną Lumę z SSH:

```sh
luna-send -n 1 'luna://com.webos.applicationManager/launch' '{"id":"com.ecklf.luma"}'
```

Diagnostyka natywnego Home jest w `/tmp/luma-home.log`.

## Budowanie

`fast-build.yml` sprawdza kod i testy Rusta oraz obsługi paska, generuje grafiki,
kompiluje ARM soft-float i buduje oba IPK. Integracja Home Assistant pozostaje
bez zmian. Nie trzeba aktualizować HACS.
