# Oddsen

Tärningsspelet från **Kingdom Come: Deliverance** (Farkle) för telefoner och en
stor skärm. Värden öppnar bordet på en dator, alla andra skannar QR-koden med
telefonen. Den vars tur det är plockar ihop kombinationer på sin telefon och
väljer själv: säkra potten, eller slå igen och riskera allt.

**Spela:** https://precisit.github.io/precisit-brain-prototype-test/oddsen/

## Regler (samma poängtabell som i spelet)

Farkle är ett tvåspelarspel (fler spelare fungerar, de turas om i ordning).
Sex tärningar slås och minst en poänggivande tärning måste läggas åt sidan varje
kast. Sedan väljer du:

- **Slå igen** — de markerade tärningarna läggs åt sidan och du slår om resten.
  Slår du en **krasch** (inga poänggivande tärningar) förlorar du hela potten
  för turen. Använder du alla sex tärningarna får du slå om alla sex — men det
  är fortfarande samma tur, så en krasch kostar hela potten.
- **Stanna (score and pass)** — turen tar slut och potten läggs till din total.
  De tärningar du markerat i det här kastet räknas in; har du inte markerat
  något säkras bara potten du redan tjänat. Poängen från ett kast räknas bara
  för det kastet — du kan inte spara en etta och lägga till två ettor från
  nästa kast.

| Kombination | Poäng |
|---|---|
| En etta | 100 |
| En femma | 50 |
| Tre ettor / tvåor / treor / fyror / femmor / sexor | 1000 / 200 / 300 / 400 / 500 / 600 |
| Fyra lika (2× trefalden), fem lika (4×), sex lika (8×) | t.ex. sex tvåor = 1600 |
| Stege 1–5 / 2–6 | 500 / 750 |
| Hel stege 1–6 | 1500 |

Först till målpoängen (2000, 4000 eller 6000 — värden väljer, standard 4000) vinner.

## Lathund och effekter

Knappen **Lathund** (finns på startsidan, storskärmen och telefonen) öppnar en
ruta med hela poängtabellen, turordningen och kraschrisken per antal tärningar.
Riskraderna räknas fram av `bustProbability()` så att lathunden aldrig kan bli
ifrån sig själv.

Varje spelomgång bär ett `event` i tillståndet (`game.js`: `pushEvent`) med en
`seq` som bara räknar uppåt. Skärmarna jämför `seq` med det senaste de visat och
spelar effekten en gång:

| Händelse | Effekt |
|---|---|
| `bust` | röd **Krasch!**-ruta som skakar till, med potten som försvann |
| `hot` | gul **Alla sex tärningar!**-ruta med potten som står kvar |
| `bank` | grön rad: vem som säkrade hur mycket |
| `win` | grön **vinnare**-ruta |

Dessutom skakar tärningarna till när ett nytt kast kommer in (klassen `rolling`,
sedan `settled`), och telefonen visar de två senaste raderna ur loggen så att man
ser vad som hände även när det inte var ens tur.

## Sannolikhetsdelen

Varje kast visar **kraschrisken** för antalet tärningar som återstår, uträknad
genom att räkna upp alla `6^n` utfall:

| Tärningar | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Kraschrisk | 66,7 % | 44,4 % | 27,8 % | 15,7 % | 7,7 % | 3,1 % |

Det är spelets egentliga beslut: potten växer men risken stiger snabbare när
få tärningar är kvar. Siffrorna räknas fram i `scoring.js` (inget är skrivet för
hand) och står på både storskärmen och telefonen.

## Utmaning via Slack (duellänk)

`?duel=KOD` är samma länk för båda spelarna: den som öppnar först blir bordet (och
spelar sin egen tur på samma skärm), den andra blir gäst. Rollerna avgörs med
`peersAtJoin.present` från jsflow — den som kom in i ett tomt rum är bordet —
och om bordet försvunnit (stängd flik, omladdning) tar lägsta peer-id över.

`?watch=KOD` är en tittarsida: den går med i rummet utan namn och utan drag,
visar ställningen live och skriver `RESULTAT: <vinnare> vinner` i sidtiteln när
matchen är klar. Den används av Miras resultatvakt (ett cron-jobb som öppnar
tittarsidan, läser resultatet och postar vinnaren i Slack-tråden).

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

39 tester täcker poängtabellen mot KCD:s värden (en etta 100, tre sexor 600,
fyra ettor 2000, sex tvåor 1600, stegar 500/750/1500 …), att en tärning som
inte ingår i en kombination gör valet ogiltigt, kraschsannolikheterna, samt
hela turflödet: spara → slå igen, "stanna" som räknar in de markerade
tärningarna, krasch som nollställer potten, "alla sex tärningar" som ger nya sex
tärningar, målpoäng, tvåspelarkravet, frånkopplade spelare och de händelser
(`bust`, `hot`, `bank`, `win`) som skärmarna animerar.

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
