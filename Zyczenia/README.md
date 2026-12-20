# Magiczna Świąteczna Mini Gra HD — Życzenia od rodziny Hulaków

Nowoczesna, mobilna mini gra świąteczna w wysokiej rozdzielczości **Retina HD**, z bajkowymi ilustracjami postaci na podstawie zdjęć rodziny Hulaków, ciepłą oprawą muzyczną (celesta, pozytywka, harfa i dzwonki sań) oraz pamiątkowym **kolażem prawdziwych zdjęć** w finale.

## Jak działa gra

- Dwójka dzieci na ośnieżonym balkonie (5-letni chłopczyk w piżamce w pierniczki i 3-letnia dziewczynka) zrzuca prezenty oraz zimowe przeszkody.
- Gracz przesuwa palcem po ekranie wiklinowy koszyk i zbiera 3 rodzaje prezentów:
  - **Serce** — nabija licznik **Zdrowie** (`0/5` → `5/5`)
  - **Koniczyna** — nabija licznik **Szczęście** (`0/5` → `5/5`)
  - **Dolar `$`** — nabija licznik **Pieniądze** (`0/5` → `5/5`)
- Przeszkody (bez ekranu przegranej):
  - **Śnieżka** — tymczasowo zamraża i spowalnia koszyk (`1.1 s`).
  - **Węgielek** — odejmuje `1` punkt z losowego jeszcze niezapełnionego licznika (zapełnione `5/5` liczniki pozostają bezpieczne w złotej ramce).
- Po zdobyciu `5/5` we wszystkich 3 licznikach na dole sceny pojawiają się **Tata i Mama**, dzieci skaczą z balkonu prosto w ich objęcia, wybuchają fajerwerki i otwiera się elegancka **kartka z życzeniami i prawdziwymi zdjęciami rodziny**.

## Personalizacja życzeń i linków dla rodziny

1. **Edycja treści życzeń**: otwórz plik [`js/config.js`](js/config.js) i zmień pola w sekcji `WISHES`:
   - `title`: nagłówek (`"Wesołych Świąt!"`)
   - `body`: treść życzeń (`"Dużo zdrowia, szczęścia i pieniędzy!"`)
   - `signature`: podpis (`"Wszystkiego najlepszego od rodziny Hulaków!"`)
2. **Imienne linki dla odbiorców**: do opublikowanego adresu strony wystarczy dopisać parametr `?dla=Imię`:
   - `https://twoj-link.netlify.app/?dla=Babci` → wyświetli `Dla: Babci!`
   - `https://twoj-link.netlify.app/?dla=Cioci%20Ani` → wyświetli `Dla: Cioci Ani!`

## Testowanie lokalne

Projekt nie wymaga instalacji żadnych paczek ani narzędzi budujących:
- Otwórz `index.html` w przeglądarce (na komputerze sterowanie myszą lub klawiszami `←`/`→` i `A`/`D`; w DevTools możesz włączyć podgląd smartfona, np. `390 × 844`).

## Darmowa publikacja i wysyłanie linku (w 2 minuty)

> **Ważne:** Na hosting wrzucaj tylko pliki potrzebne do działania gry:
> `index.html`, `css/`, `js/` oraz `assets/` (**pomiń** ciężki folder źródłowy `Zdjęcia/`, żeby strona ładowała się błyskawicznie na telefonach!).

### Opcja 1: Netlify Drop (najszybsza)
1. Wejdź na [app.netlify.com/drop](https://app.netlify.com/drop).
2. Przeciągnij folder z `index.html`, `css/`, `js/` i `assets/`.
3. Po chwili dostaniesz link `https://...netlify.app` gotowy do wysłania rodzinie!

### Opcja 2: GitHub Pages
1. Wrzuć `index.html`, `css/`, `js/` oraz `assets/` do repozytorium na GitHubie.
2. Włącz **Settings → Pages → Branch: `main` / `(root)`** i zapisz.
3. Gra będzie dostępna pod adresem `https://<twoja-nazwa>.github.io/<nazwa-repo>/`.
