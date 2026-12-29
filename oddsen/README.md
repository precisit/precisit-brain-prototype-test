# Oddsen

Tärningsspelet från **Kingdom Come: Deliverance** (Farkle) för telefoner och en
stor skärm. Värden öppnar bordet på en dator, alla andra skannar QR-koden med
telefonen. Den vars tur det är plockar ihop kombinationer på sin telefon och
väljer själv: säkra potten, eller slå igen och riskera allt.

**Spela:** https://precisit.github.io/precisit-brain-prototype-test/oddsen/

## Regler (samma poängtabell som i spelet)

Sex tärningar slås. Efter varje kast måste du spara minst en poänggivande
tärning eller kombination, och sedan väljer du:

- **Stanna** — potten för turen läggs till din total och turen går vidare.
- **Slå igen** — de sparade tärningarna läggs åt sidan och du slår om resten.
  Slår du en **krasch** (inga poänggivande tärningar) förlorar du hela potten
  för turen. Använder du alla sex tärningarna får du slå om alla sex — men det
  är fortfarande samma tur, så en krasch kostar hela potten.

| Kombination | Poäng |
|---|---|
| En etta | 100 |
| En femma | 50 |
| Tre ettor / tvåor / treor / fyror / femmor / sexor | 1000 / 200 / 300 / 400 / 500 / 600 |
| Fyra lika (2× trefalden), fem lika (4×), sex lika (8×) | t.ex. sex tvåor = 1600 |
| Stege 1–5 / 2–6 | 500 / 750 |
| Hel stege 1–6 | 1500 |

Först till målpoängen (2000, 4000 eller 6000 — värden väljer) vinner.

## Sannolikhetsdelen

Varje kast visar **kraschrisken** för antalet tärningar som återstår, uträknad
genom att räkna upp alla `6^n` utfall:

| Tärningar | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Kraschrisk | 66,7 % | 44,4 % | 27,8 % | 15,7 % | 7,7 % | 3,1 % |

Det är spelets egentliga beslut: potten växer men risken stiger snabbare när
få tärningar är kvar. Siffrorna räknas fram i `scoring.js` (inget är skrivet för
hand) och står på både storskärmen och telefonen.

## Så fungerar det

Ingen spelserver. Webbläsarna går med i ett [jsflow](https://jsflow.com)-rum
och pratar direkt med varandra över WebRTC. En webbläsare är värden: den håller
tillståndet, slår alla tärningar och rättar varje handling. Telefonerna skickar
bara tre saker: sitt val, "spara" och "stanna". Sidan är vanlig HTML, CSS och
JavaScript utan byggsteg.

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

29 tester täcker poängtabellen mot KCD:s värden (en etta 100, tre sexor 600,
fyra ettor 2000, sex tvåor 1600, stegar 500/750/1500 …), att en tärning som
inte ingår i en kombination gör valet ogiltigt, kraschsannolikheterna, samt
hela turflödet: spara → slå igen, krasch som nollställer potten, "alla sex
tärningar" som ger nya sex tärningar, säkring, målpoäng och frånkopplade
spelare.

## Filer

| Fil | Vad det är |
|---|---|
| `index.html`, `styles.css`, `app.js` | Skärmarna, bordet, telefonen och all nätverkstrafik |
| `game.js` | Rena turregler: spara, slå igen, krascha, säkra, vinna |
| `scoring.js` | Poängtabellen, validering av kombinationer och kraschrisken |
| `vendor/qrcode.mjs` | QR-kodaren (MIT, Kazuhiko Arase) |
| `test/` | Node-tester för de rena delarna |

## Integritet

Inga konton, inga annonser, ingen analys. Namn och en slumpad spelartoken
sparas i webbläsarens local storage; värden sparar speltillståndet så att en
omladdning inte tappar spelet. Meddelandena går webbläsare emellan via jsflow;
signaleringstjänsten ser anslutningar och metadata men inte spelmeddelandena.
Precis som med alla direkta WebRTC-anslutningar kan deltagare se varandras
IP-adresser. Den statiska sidan serveras av GitHub Pages.

Reglerna och poängtabellen är från Kingdom Come: Deliverance (Warhorse
Studios); det här är en inofficiell flerpersonsversion för Precisit.

## Licens

MIT, Copyright (c) 2026 Precisit AB.
