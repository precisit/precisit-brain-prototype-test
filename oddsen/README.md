# Oddsen

Ett tärnings- och sannolikhetsspel för telefoner och en stor skärm. Värden
öppnar spelet på en dator, alla andra skannar QR-koden med telefonen. Varje
runda ställer en fråga om tärningar — och ni gissar om händelsen sker **mer
eller mindre än hälften** av gångerna. Sedan slår vi tärningarna och visar den
exakta sannolikheten.

**Spela:** https://precisit.github.io/precisit-brain-prototype-test/oddsen/

## Så spelar ni

1. Öppna spelet på en stor skärm och tryck **Starta spel på stor skärm**.
2. Alla andra skannar QR-koden (eller skriver rumskoden) och väljer ett namn.
3. Värden trycker **Starta spelet**. Tio ronder.
4. Varje ronda: frågan visas i 12 sekunder. Tryck **Mindre än hälften** eller
   **Mer än hälften** på telefonen — svaret låses direkt. När alla har svarat
   (eller tiden tar slut) slår värden tärningarna.
5. Rätt gissning ger 1 poäng. Efter 11 sekunder går spelet vidare automatiskt,
   eller så trycker värden **Nästa runda**.
6. Flest poäng efter tio ronder vinner. Delad seger är möjlig.

Efter varje runda står det hur många av alla utfall som ger händelsen, till
exempel `671 av 1296 utfall = 51,8 % → mer än hälften` — det är hela poängen
med spelet: en händelse kan vara *mer* än hälften även när den känns osannolik.

## Så fungerar det

Ingen spelserver. Webbläsarna går med i ett [jsflow](https://jsflow.com)-rum
och pratar direkt med varandra över WebRTC. En webbläsare är värden: den håller
speltillståndet, slår tärningarna och är ensam sanningskälla för poängen.
Telefonerna skickar bara sitt svar. Sidan är vanlig HTML, CSS och JavaScript
utan byggsteg.

Sannolikheterna räknas fram genom brute-force-uppräkning av alla `6^n` utfall
när sidan laddas (`events.js`) — inga handskrivna siffror. Frågor som landar
exakt på 50 % (till exempel *två tärningar: summan är udda*) eller är nästan
säkra (under 10 % / över 90 %) filtreras bort automatiskt, och leken blandar
sidorna så att varannan fråga är "mer" och varannan "mindre".

Den publika jsflow-nyckeln i `app.js` är samma som Heads Up använder och är
publik av design; jsflow-appen tillåter `https://precisit.github.io`,
`http://localhost:*` och `http://127.0.0.1:*`. Rummen heter `oddsen-<KOD>` så
att de aldrig krockar med de andra spelens rum. En egen jsflow-app med egen
nyckel kan skapas i jsflow-panelen om vi vill ha separat kvot.

## Köra lokalt

```sh
python3 -m http.server 8899
# öppna http://127.0.0.1:8899/index.html?host  (stor skärm)
# öppna http://127.0.0.1:8899/index.html?play=KOD i en annan flik (telefon)
```

Rumskoden står i värdens sidopanel och i adressfältet (`?host&r=KOD`). En
telefon kan inte nå datorns localhost — för riktig telefonlek, använd
Pages-länken.

## Test

Node 22 eller nyare, inget att installera:

```sh
node --test test/
```

Testerna täcker de rena delarna: exakta sannolikheter mot kända värden
(21/36, 91/216, 671/1296 …), kortleksbygget, hela rundflödet med poängsättning,
att svaret är hemligt fram till avslöjandet, och att värdspelets klocka driver
ronder till slutresultat.

## Filer

| Fil | Vad det är |
|---|---|
| `index.html`, `styles.css`, `app.js` | Skärmarna, värden, telefonen och all nätverkstrafik |
| `game.js` | Rena spelregler: faser, svar, poäng, ranking |
| `events.js` | Frågebanken och den exakta sannolikhetsuppräkningen |
| `vendor/qrcode.mjs` | QR-kodaren (MIT, Kazuhiko Arase) |
| `test/` | Node-tester för de rena delarna |

## Integritet

Inga konton, inga annonser, ingen analys. Namn och en slumpad spelartoken
sparas i webbläsarens local storage; värden sparar speltillståndet så att en
omladdning inte tappar poängen. Meddelandena går webbläsare emellan via
jsflow; signaleringstjänsten ser anslutningar och metadata men inte
spelmeddelandena. Precis som med alla direkta WebRTC-anslutningar kan deltagare
se varandras IP-adresser. Den statiska sidan serveras av GitHub Pages.

Det här är ett sällskapsspel: en nyfiken spelare kan så klart räkna ut svaret
själv eller läsa koden. Appen skickar aldrig svaret till telefonen före
avslöjandet, men det är inget tävlingssystem.

## Licens

MIT, Copyright (c) 2026 Precisit AB.
