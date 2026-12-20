# Hemskola

Ett litet webbaserat övningssystem för hemmabruk: eleven gör ett inledande test, övar i sin egen takt
på en nivå som anpassar sig, och gör statusprov då och då. Admin ser resultat och lägger in nya övningar.

* 12 ämnen från start (matte, svenska, engelska, K-pop och åtta NO/SO-ämnen), nivå 1–5, ungefär åk 4–9: drygt 1 200 färdiga frågor plus generatorer som skapar nya
* **Matteverktyg** (räknare med variabler, grafer och värdetabeller, formelkort som Pythagoras sats och perfekta tal) på sidan `/matteverktyg`
* Tyska finns med som valfritt extraämne (drygt 200 frågor, ordlista med artiklar och verbformer, faktasida och uppläsning), avstängt tills du slår på det för en elev
* Backend: Python / FastAPI, databas: SQLite, webbserver: nginx, allt i Docker
* Inloggning med rollerna **admin** och **elev** (flera elever går bra)

## Kom igång

```bash
cp .env.example .env        # sätt ADMIN_PASSWORD
docker compose up -d --build
```

Öppna `http://servern:8080`, logga in som admin och skapa elever under **Användare**.
Där kan du också byta lösenord, **Stäng av** ett konto (det går att slå på igen, och allt sparas) eller **Ta bort** det helt. Att ta bort en användare tar
även bort allt som hör till kontot: svar, prov, nivåer, belöningar och uppgifter. Det går inte att ångra (annat än från en säkerhetskopia), och du kan inte
ta bort dig själv. Rutan som frågar innan visar hur många svar som försvinner.
Databasen ligger i `./data/hemskola.db`. Startövningarna läggs in automatiskt första gången, och nya läggs till vid uppgradering utan att befintlig data påverkas.

Om du inte sätter `ADMIN_PASSWORD` skapas ett slumpmässigt lösenord som skrivs i loggen
(`docker compose logs app`).

### Köra utan Docker (test)

```bash
pip install -r requirements-dev.txt
ADMIN_PASSWORD=hemligt uvicorn app.main:app --reload
pytest
```

## Så fungerar det

| Del | Beskrivning |
|---|---|
| Inledande test | 2 frågor per nivå (10 totalt). Uppskattad nivå = högsta nivån där hon klarar minst hälften, i följd uppifrån och ned. Sätter startnivån. |
| Övning | Mestadels frågor på nuvarande nivå, ibland repetition av tidigare missade frågor och nivån under. Direkt återkoppling med förklaring. |
| Nivåbyte | Av de senaste 6 svaren på nivån: **5 rätt eller fler → upp**, **2 rätt eller färre → ner**. Därefter börjar ett nytt fönster. |
| Statusprov | Samma upplägg som det inledande testet. Rätt svar visas först efteråt. Kan höja nivån men sänker den aldrig. Resultaten sparas så att utvecklingen syns. |
| Fakta | Fliken **Fakta** har en faktasida per ämne med grunder, formler, tabeller och bilder (se nedan). Fliken med övningar heter **Övningar**. |
| Uppgifter | Fliken **Uppgifter**: admin skapar uppgifter (text, bild, poäng) och ger dem till elever. Eleven markerar dem som klara och admin godkänner eller avslår (se nedan). |
| Admin | Översikt över alla elever, detaljvy med utveckling per dag, svaga områden, prov och senaste svar. Du kan sätta nivå manuellt. |

Eleven ser bara "Nivå 1–5". Kopplingen till ungefärlig årskurs visas bara för admin.

## Skapa och redigera övningar

Under **Övningar** hittar du en enskild övning med sökrutan (söker i frågan, området, svaren och förklaringen, även med å, ä och ö) och filtren
för ämne, område, nivå, typ och synliga/dolda. Listan visar 50 övningar per sida. Tabellen med antal övningar per nivå ligger hopfälld överst.

**Övningar som behöver ses över:** filtret *Svar* visar besvarade, aldrig besvarade eller **många fel** (minst 3 svar och högst en tredjedel rätt), och *Sortera* ordnar efter lägst andel rätt eller flest svar.
Övningar med många fel är oftast fel facit eller otydliga frågor. Raden får märket *många fel*. På redigeringssidan visas **elevernas senaste svar**, och vid ett felaktigt svar på en fritextövning finns knappen
**Godkänn** som lägger till svaret bland de godkända (du sparar sedan som vanligt). Det är så man rättar en övning där en riktig lösning, till exempel "fyra" i stället för "4", räknats som fel.

* **＋ Ny övning** och **Redigera** (bredvid *Dölj*) öppnar samma formulär. Du väljer ämne, område (förslag från de som redan finns, så du slipper stavningsvarianter),
  nivå och om frågan är **flerval** eller **fritext**.
  * *Flerval:* skriv 2–8 alternativ och markera det rätta med en rundknapp.
  * *Fritext:* skriv ett eller flera godkända svar, ett per rad.
  * Frågan, en förklaring som eleven ser efter svaret, en **bild** (ladda upp, webbadress eller en som redan finns, samma som för uppgifter) och ett **diagram**
    (välj typ så fylls en mall i som du ändrar) kan läggas till.
  * **Ämne:** *Nytt ämne…* skapar ett nytt, och det syns hos eleverna så fort det har en synlig övning.
* **Förhandsgranska** visar övningen som eleven ser den, med det rätta svaret markerat, bild och diagram, och listar eventuella fel. Det sparar ingenting.
* **Spara och skapa nästa** sparar och öppnar ett nytt formulär med samma ämne, nivå, område och typ. Bra när du lägger in flera i rad.
  **Skapa en liknande övning** gör samma sak från en befintlig övning.
* Samma kontroller som vid import gäller, och en fråga kan bara finnas en gång per ämne. Finns den redan får du en länk till den.
* **Har elever svarat** på övningen ser du hur många. Gamla svar behåller sitt rätt eller fel även om du ändrar facit. Gör du en stor ändring kan du kryssa i
  *Spara som ny övning och dölj den gamla*, så hör elevernas statistik fortfarande till den gamla frågan (frågetexten måste då vara en annan).
* **Ta bort** fungerar bara för övningar som ingen har svarat på och som inte ingår i något prov. Annars döljer du dem.
* Generatorer (∞) är kod och kan inte redigeras, bara döljas. Bilder du laddar upp här sparas som `ovning-….` i bildmappen och tas aldrig bort automatiskt.

## Lägg in fler övningar

Under **Importera** klistrar du in eller laddar upp JSON. Be Claude generera i det här formatet (under *Be Claude skriva nya övningar* på sidan
finns en färdig text att kopiera, där du bara byter ämne, nivå och antal):

```json
[
  {
    "subject": "matte",
    "topic": "Procent",
    "level": 3,
    "type": "text",
    "question": "Hur mycket är 10 % av 350?\nSvara endast med talet.",
    "answer": "35",
    "explanation": "10 % är en tiondel: 350 : 10 = 35."
  },
  {
    "subject": "svenska",
    "topic": "Ordklasser",
    "level": 2,
    "type": "mc",
    "question": "Vilket ord är ett adjektiv?",
    "options": ["springa", "snabb", "bord", "under"],
    "answer": "snabb",
    "explanation": "Adjektiv beskriver hur något är."
  }
]
```

* `type`: `mc` (flerval, `answer` måste finnas i `options`) eller `text` (fritext)
* `answer` kan vara en lista med flera godkända svar, t.ex. `["20:15", "20.15"]`
* Tal jämförs som tal: `4,25` och `4.25` är samma sak, `1/2` räknas som `0,5` och `%` ignoreras
* Nya ämnen (t.ex. `engelska`) dyker upp automatiskt hos eleven
* Samma ämne och samma frågetext läggs bara in en gång

Exempel på prompt: *"Skapa 25 övningar i matte, nivå 3, området bråk, i det här JSON-formatet. Blanda flerval och fritext."*
Tips: be om minst 20–30 övningar per nivå, så att samma frågor inte kommer för ofta. **Exportera** gärna
befintliga övningar och klistra in som exempel, så att nya får samma stil. Granska gärna nya övningar
innan eleven får dem, särskilt facit.

### Granska innan eleven ser nya övningar

Med rutan **Granska först** ikryssad (den är det som standard) läggs importerade övningar in *dolda* och märkta "väntar på godkännande".
Eleverna ser dem inte förrän du godkänt dem. Orden i ordlistan berörs inte.

* En siffra på **Övningar** i menyn och en ruta överst i övningslistan visar hur många som väntar. **Granska dem →** (eller *Visa → Väntar på godkännande*)
  öppnar granskningslistan, där frågan, rätta svar, alternativ och förklaring syns på varje rad.
* **Godkänn** gör övningen synlig. **Redigera** öppnar den (med förhandsgranskningen redan uppe) och där finns *Spara och godkänn*.
  **Ta bort** tar bort en som inte duger. **Godkänn alla** godkänner allt som matchar listans filter, på alla sidor, så du kan till exempel granska ett ämne i taget.
* Det du själv har dolt (*Dölj*) räknas inte som väntande och påverkas aldrig av *Godkänn*. Startmaterialet som följer med appen godkänns förstås direkt.
* Nytt i databasen: kolumnen `exercises.review`, som läggs till automatiskt vid uppgradering (0 för alla befintliga övningar).

## Genererade övningar, ordlista, bilder och diagram

**Oändliga övningar.** Förutom de vanliga övningarna finns *generatorer*: små program som skapar en ny fråga med slumptal
(matte nivå 1–5: addition, bråk, procent, ekvationer, klockan, area, stapeldiagram, koordinater, rötter m.m.) eller slumpade ord
(svenska: ordklasser, böjning av verb/substantiv/adjektiv, en/ett, motsatser, synonymer). Varje gång eleven får en genererad fråga
sparas den, så att svaret kan rättas och visas i elevens historik. De räknas som vanliga övningar i nivåsystemet och proven.
Under **Övningar** visas `+ n ∞` för generatorer. Nya generatorer läggs i `app/generators.py` och `app/generators_sv.py`.

**Ordlista.** Under **Ord** ser du ordlistan som driver de svenska generatorerna. Fler ord läggs in via **Importera**:

```json
{"words": [{"word": "cykla", "pos": "verb", "level": 1, "forms": {"presens": "cyklar", "preteritum": "cyklade"}}]}
```

Ordklasser: verb, substantiv, adjektiv, adverb, preposition, pronomen, konjunktion, subjunktion, interjektion, räkneord.
En fil kan ha både `exercises` och `words`: `{"exercises": [...], "words": [...]}`. Dölj ord som ger konstiga frågor med knappen **Dölj**.

**Bilder.** Under **Bilder** laddar du upp png, jpg, gif, webp eller svg (högst 3 MB, svg med script avvisas), eller klistrar in en webbadress till en bild (png, jpg, gif, webp) som servern hämtar åt dig, med ett valfritt filnamn. En befintlig fil skrivs aldrig över, är namnet upptaget läggs fyra slumpbokstäver till. Filerna ligger i `data/media`, och samma bild kan användas i övningar, faktasidor och uppgifter. Bilder som uppgifter använder (och uppgifters egna bilder, som heter `uppgift-….`) visas med antal användningar, och en bild som en övning använder raderas inte när uppgiften ändras. Hämtningen följer samma säkerhetsregler som för uppgifter, se nedan.
Koppla en bild till en övning med `"image": "filnamn.png"` i importen.

**Diagram.** En övning kan ha ett `"diagram"` som ritas som SVG, utan bildfiler. Typer: `bar_chart`, `pie_chart`, `clock`, `fraction`,
`rectangle`, `right_triangle`, `number_line`, `coordinate`, `angle`. Exempel:

```json
{"subject": "matte", "topic": "Diagram", "level": 1, "type": "text", "question": "Vilken dag lånades flest böcker?",
 "answer": "Tor", "diagram": {"type": "bar_chart", "title": "Utlånade böcker", "labels": ["Mån", "Tor"], "values": [5, 12]}}
```

Uppgraderar du en befintlig installation läggs de nya tabellerna och kolumnerna till automatiskt, utan att data försvinner.

## Lägg till på hemskärmen (mobil och surfplatta)

Hemskola har en egen app-ikon (en uppslagen bok med gnistor) och kan läggas på hemskärmen så att den öppnas i helskärm, utan adressfält:

* **iPhone/iPad (Safari):** dela-knappen → *Lägg till på hemskärmen*.
* **Android (Chrome):** menyn ⋮ → *Lägg till på startskärmen* / *Installera app*.

Ikonerna ligger i `app/static/icons/` (180 px för iOS, 192 och 512 px för Android, samt favicon). De är helt ogenomskinliga, eftersom iOS annars fyller
genomskinliga delar med svart. Vill du byta ut dem: ändra `tools/make_icons.py` och kör `python tools/make_icons.py app/static/icons` (kräver Pillow).
Ikonen och namnet läses när appen läggs till, så en redan tillagd genväg med fult utseende behöver tas bort och läggas till igen.

## Teman (utseende)

Knappen 🎨 i menyn öppnar **Utseende**, där var och en (elev eller admin) väljer sitt eget färgtema:

| Tema | Utseende |
|---|---|
| **Standard** | Det ursprungliga gröna utseendet, som blir mörkt när enheten är inställd på mörkt läge. Alla börjar här. |
| **Ljust** | Rent och vitt med blå knappar |
| **Mörkt** | Mörkt med ljusblå knappar |
| **Lila** / **Lila natt** | Ljust respektive mörkt med lila |
| **Hav** | Ljust med havsblått |
| **Solnedgång** | Varmt och ljust med orange |

Valet sparas på användaren (kolumnen `users.theme`, läggs till automatiskt) och följer med mellan enheter. Enhetens senaste val finns också i en kaka
så att inloggningssidan har rätt färger. Varje tema har även sin egen symbol vid *Hemskola* och en färgad linje under menyn. Utskrifter blir alltid
svart på vitt.

**Lägga till ett eget tema:** lägg ett block `html[data-theme="namn"] { … }` med alla variabler (kopiera ett av de befintliga) sist i `app/static/style.css` och en rad
i `THEMES` i `app/themes.py`. Testerna kontrollerar att blocket är komplett, att förhandsvisningen stämmer och att all text når kontrast 4,5:1 mot sin bakgrund.

## Ämnen

Matte och svenska har generatorer. **Engelska** har generatorer för glosor (engelska ↔ svenska, nivå 1–5) och oregelbundna verb,
som hämtar ord ur ordlistan (ordklass `glosa`, se `app/seed/words_en.json`). Lägg till fler glosor så här:

```json
{"words": [{"word": "bicycle", "pos": "glosa", "level": 2, "sv": ["cykel"]},
           {"word": "wake", "pos": "glosa", "level": 3, "sv": ["vakna"], "forms": {"past": "woke", "pastpart": "woken"}}]}
```

Det finns 12 ämnen (plus de valfria extraämnena tyska och Linux, se nedan): matte, svenska, engelska, K-pop, de naturorienterande **biologi, fysik, kemi och teknik** samt de samhällsorienterande
**geografi, historia, religionskunskap och samhällskunskap** (ämnesnamn i importen: `biologi`, `fysik`, `kemi`, `teknik`, `geografi`, `historia`,
`religionskunskap`, `samhallskunskap`). Äldre installationer hade samlingsämnena `no` och `so`: vid uppgradering flyttas deras övningar, svar och
nivåer automatiskt till de nya ämnena. Egna övningar som blev kvar i `no`/`so` visas som "NO (natur)" respektive "SO (samhälle)" tills du flyttar dem:
under **Övningar** finns en **Flytta**-knapp med val av ämne på varje sådan övning. När ämnet är tomt följer elevernas nivåer med
till de nya ämnena (så länge ämnet har kvar övningar rörs nivåerna inte). Startövningar finns i `app/seed/*.json`, bland annat med diagram och med de medföljande
exempelbilderna i `app/seed/media/` (de kopieras till `data/media` vid start, och befintliga filer skrivs aldrig över).
Varje ämne har ungefär 20–35 färdiga frågor per nivå, och en del av dem använder bilder eller diagram (stapel, cirkel, tidslinje, klocka).
Filer som heter `<ämne>_2.json` är de utökade frågeuppsättningarna. NO/SO-ämnena har även generatorer (`app/generators_no.py`): grundämnen och
formler, densitet och Ohms lag, binära tal, huvudstäder, årtal, moms, ränta och mycket annat, där svaret räknas ut i kod.
Nya ämnen skapas automatiskt: importera övningar med t.ex. `"subject": "engelska"`. Egna visningsnamn läggs i `SUBJECT_LABELS` i `app/logic.py`.

### Ämnesgrupper och ämnesval per elev

Startsidan och adminvyerna delar in ämnena i grupper: *Grundämnen* (matte, svenska, engelska), *Naturorienterande ämnen (NO)*,
*Samhällsorienterande ämnen (SO)* och *Fritid och skoj* (K-pop). Ämnen du skapat själv hamnar under *Övrigt*. Grupperna ligger i
`SUBJECT_GROUPS` i `app/logic.py`.

Under **Elever → en elev** finns rutan **Ämnen för eleven** med två val per ämne:

* **Visas för eleven**: avstängda ämnen syns inte på elevens startsida och kan inte övas eller provas. Redan gjorda svar och nivåer sparas.
* **Med i rapporten**: styr vilka ämnen som tas med i PDF-rapporten (även antal svar, andel rätt och dagar i rad räknas bara på dessa).
  Fritidsämnen som K-pop är som standard *inte* med i rapporten. Vill du ändra rapporten bara en gång kan du bocka i eller ur ämnen under
  *Ämnen i rapporten* i rapportrutan, utan att ändra elevens inställning.

Rutorna vid gruppnamnen slår på eller av hela gruppen. Nya elever och nya ämnen får standardvalen (allt visas, allt utom fritidsämnen
är med i rapporten). Valen sparas i tabellen `user_subjects`, som läggs till automatiskt vid uppgradering.

**Ämnen som är avstängda tills du slår på dem.** Ämnen i `OPT_IN_SUBJECTS` (i `app/logic.py`) är tvärtom avstängda för *alla* elever som standard,
och är dessutom inte med i rapporten. De syns, kan övas och har en faktasida först när du bockar i **Visas för eleven** för just den eleven. Det gör
att ett sådant ämne kan importeras och godkännas utan att någon som inte ska ha det får se det. Det gäller även elever som sparat sina ämnesval förut.
Än så länge är det tyska och Linux (se nedan). Ämnena visas under gruppen *Extra*.

### Linux (valfritt extraämne)

Filen `exercises/linux.json` innehåller 129 övningar om terminalkommandon och att sköta och drifta Linux: navigera och hantera filer, text och pipes,
rättigheter och användare, processer, systemd och cron, paket och uppdateringar, nätverk, SSH och brandvägg, diskar, loggar och backup, Docker samt
felsökning och säkerhet. Nivå 1 är de allra första kommandona och nivå 5 är riktig driftkunskap (inoder, OOM, sshd_config, setuid, 3-2-1-regeln).
Nivåtexterna "ungefär åk …" som admin ser gäller skolämnena och betyder inget för Linux.
Textfrågorna accepterar de vanliga skrivsätten av kommandot (till exempel både `docker compose up -d` och `docker-compose up -d`).
Det finns också en faktasida med kommandon (`app/facts/linux.md`).

1. Gå till **Importera**, välj `exercises/linux.json` och låt **Granska först** vara ikryssad. Övningarna läggs in dolda.
2. Läs igenom dem under **Övningar → Väntar på godkännande** och godkänn (*Godkänn alla* med ämnet Linux valt).
3. Slå på Linux för de elever som ska ha det under **Elever → eleven → Ämnen för eleven**. Ingen elev ser något av detta förrän du gjort det.

### Matteverktyg (räknare, grafer och formler)

Länken **Matteverktyg** i menyn öppnar `/matteverktyg`, för både elever och admin. Den är inte knuten till något ämnesval, så alla inloggade ser den.
Sidan har fyra flikar (och adressen `#rakna`, `#grafer`, `#formler/pythagoras` eller `#perfekta` går direkt till rätt ställe):

* **Räknare.** Skriv ett uttryck som `3,5 · (2 + 4)`, `√16`, `sin(30)` eller `2π`, och svaret visas redan medan man skriver. Variabler (`x = 5`, sedan `3x + 1`),
  egna funktioner (`f(x) = x^2 - 1`, sedan `f(4)`), `ans` för senaste svaret och snabbknappar för π, √, x² med mera. Decimalkomma fungerar, och mellan tal i en funktion
  används semikolon: `max(3; 7)`. Vinklar räknas i grader eller radianer (grader som standard). Felmeddelandena är på svenska och säger vad som är fel ("Man kan inte dela med noll").
* **Grafer och tabeller.** Upp till sex funktioner som `3x`, `x^2 - 4` eller `sin(x)` ritas i ett koordinatsystem. Peka eller tryck för att läsa av värden, dra för att flytta,
  scrolla eller nyp för att zooma, eller skriv in fönstret (`-2π` går bra). Skriver man `k*x + m` får man reglage för k och m. Under grafen finns en värdetabell
  med eget start, slut och steg. Lodräta språng (som i `1/x` och `tan(x)`) ritas som glapp.
* **Formler.** Kort med uträkning steg för steg: Pythagoras sats (hitta hypotenusan, hitta en katet, kolla om en triangel är rätvinklig, med figur), area och omkrets,
  cirkel, volym, avstånd mellan punkter, trigonometri, procent, medelvärde/median/typvärde, hastighet, räta linjen och andragradsekvationer. Linje och andragradsekvation har en
  knapp som ritar funktionen i grafen. Fälten tar också uttryck (`2*pi`) och decimalkomma.
* **Perfekta tal.** Tal som är lika med summan av sina delare (6 = 1 + 2 + 3). *Är talet perfekt?* visar alla delare och summan för tal upp till
  en biljon, och säger om talet är perfekt, ymnigt (summan blir större) eller defekt (mindre). *Bygg ett perfekt tal* använder Euklides recept
  2ᵖ⁻¹ · (2ᵖ − 1): eleven väljer p, sidan avgör med Lucas–Lehmer-testet om 2ᵖ − 1 är ett primtal och visar då hela talet (p = 521 ger 314 siffror,
  högst p = 23 209). När det inte går förklaras varför, till exempel `2¹¹ − 1 = 2047 = 23 · 89`. Sist finns en tabell över alla 52 kända perfekta tal
  med upptäcktsår, där de tal eleven själv byggt får en stjärna (sparas bara i webbläsaren). Räkningen ligger i `app/static/perfekta.js` (BigInt, ingen DOM)
  och testas med `node tests/js/perfekta.test.js`. Faktasidan för matte har också ett avsnitt om perfekta tal.

Allt räknas i webbläsaren och inget som skrivs sparas på servern. Det enda som kommer ihåg något är webbläsaren själv (valet av avrundning och grader/radianer).
Inga externa bibliotek används, så sidan fungerar på ett hemnät utan internet. Uttryck tolkas av en egen parser (`app/static/mathcore.js`, ingen `eval`).
Räknekärnan har egna tester som körs med `node tests/js/mathcore.test.js` och `node tests/js/perfekta.test.js` (och av `pytest` när Node finns installerat).

### Tyska (valfritt extraämne)

Tyska följer med i installationen (`app/seed/tyska.json`, `app/seed/words_de.json`), så det finns direkt, men det är **avstängt för alla elever** tills du
bockar i **Visas för eleven** för just den eleven under **Elever → eleven → Ämnen för eleven**. Vill du ha tyskan med i PDF-rapporten bockar du också i
**Med i rapporten** (som standard är det av).

* **202 färdiga frågor**, nivå 1–5, i sex områden: *Ord och fraser* (hälsningar, siffror och tid, länder och vardag), *Uttal och stavning*,
  *Artiklar och substantiv*, *Verb* (presens, modalverb, perfekt, verb med delar), *Meningar* (ordföljd, nekande, frågeord, bisatser) samt *Kasus och adjektiv*.
* **Ordlista med 331 ord** (`pos: "tyska"`): substantiv med artikel (`der`/`die`/`das`) och pluralform, verb med alla personer i presens och perfekt,
  adjektiv, siffror och småord. Generatorerna (`app/generators_de.py`) skapar glosor åt båda hållen, artikelfrågor, plural, verbformer och perfekt, så att
  det aldrig tar slut. Substantiv visas alltid med sin artikel.
* **Faktasida** (`app/facts/tyska.md`) med uttal, artiklar, plural, verb, ordföljd, kasus och ord som luras.
* **Skrivsvar utan ä, ö, ü och ß** godkänns (ae, oe, ue och ss), eftersom många inte har de tangenterna. Stor bokstav på substantiv kontrolleras inte i skrivsvar.
* **Uppläsning** med tysk röst (se nedan). Enheten behöver ha en tysk röst installerad.
* Innehållet är skrivet av AI och har kontrollerats i tester (artiklar, pluralformer, verbböjning, att rätt svar bara finns en gång). Be gärna någon som kan
  tyska läsa igenom det en gång. Fel går att rätta eller stänga av under **Övningar**.
* Nivåtexterna "ungefär åk …" som admin ser gäller skolämnena och betyder inget för tyska: nivå 1 är första orden och fraserna, nivå 5 är bisatser, kasus och perfekt.

## Fakta

Fliken **Fakta** bredvid **Övningar** har en sida per ämne: grunder och sedan lite mer som är bra att kunna. Matte har räkneordning, bråk,
procent, geometri, formler och grafer. Kemi har atomen och hela periodiska systemet med alla 118 grundämnen (bilden `periodiska_hela.svg`),
tabeller över vanliga grundämnen och formler, syror och baser, reaktionsformler och mol. Fysik, biologi, teknik, geografi, historia,
religionskunskap, samhällskunskap, svenska, engelska och K-pop/BTS (med hangul och glosor) har också egna sidor.

* Varje ämneskort på **Övningar** har en länk *📖 Fakta om …*, och under pågående övning finns samma länk (öppnas i ny flik).
  Länken finns **inte** i inledande test och statusprov, så provet mäter vad eleven kan utan hjälp.
* Eleven ser faktasidorna för de ämnen som är påslagna för henne (*Visas för eleven*, se ovan). Admin ser alla.
* Sidorna går att skriva ut (**Skriv ut**-knappen), och bilder öppnas i full storlek när man klickar på dem.
* Innehållet är skrivet med utgångspunkt i åk 4–9, men fakta ändras med tiden (årtal, folkmängder, vem som styr). Läs gärna igenom sidorna ibland.

**Så ändrar du innehållet:** varje sida är en textfil i `app/facts/<ämne>.md` (t.ex. `matte.md`). Vill du ändra utan att bygga om containern
lägger du en fil med samma namn i mappen `facts` bredvid databasen, alltså `data/facts/matte.md`. Den används då i stället för den
inbyggda och läses om automatiskt när filen ändras. En ny fil, t.ex. `data/facts/ritkonst.md`, ger en ny faktasida för ett ämne med det namnet.
Ämnesnamnet får bara innehålla `a-z`, `0-9` och `_`.

Filformatet är en liten delmängd av markdown:

```markdown
# Rubrik för sidan
Första stycket är ingressen som visas på översiktssidan.

## Ett avsnitt                      (### ger en underrubrik)
Vanlig text med **fet**, *kursiv* och `kod`.
- punktlista            1. numrerad lista
| Kolumn 1 | Kolumn 2 |            (första raden är rubriker, raden |---|---| ignoreras)
| a | b |
= A = b · h | Rektangelns area      (formelruta, flera rader efter varandra grupperas)
![solsystemet.svg](Bildtext)        (bild från mediamappen, se Bilder i admin)
@diagram {"type": "angle", "degrees": 60}   (diagram, samma format som i övningarna)
> Tips eller extra viktig information
```

## Områden, dagsmål, poäng, märken och belöningar

Det här är till för motivationen. **Allt går att slå av per elev** under **Elever → en elev → Dagsmål, poäng och belöningar**.
Bara skolämnen räknas, alltså inte fritidsämnen som K-pop.

* **Välja område:** på varje ämneskort kan eleven välja ett område att öva på (till exempel *Geometri* eller *Bråk, decimaltal och procent*)
  eller *Mitt svagaste område*. Svar i ett valt område räknas för nivån precis som vanligt. Frågornas många små områdesnamn grupperas i
  större områden i `app/areas.py`. Nya områdesnamn från egna importer hamnar i *Övrigt* tills du lägger in dem där.
* **Dagsmål:** admin sätter antal svar per dag (standard 15, 0 = inget mål). Svar i prov räknas också. Eleven ser en mätare på Övningar.
* **Poäng:** 10 poäng per rätt svar i övning (högst 15 rätta per ämne och dag, så att man inte kan pumpa ett ämne), 20 poäng när dagsmålet nås,
  50 extra för varje vecka i rad och 50 när eleven själv tar sig upp en nivå, plus poängen på godkända [uppgifter](#uppgifter). Prov och K-pop ger inga poäng. Poäng räknas från den dag
  funktionen först användes för eleven, medan märken räknas på allt som gjorts.
* **Belöningar:** du lägger in belöningar med ett poängpris (t.ex. *Bio-kväll, 500 poäng*). Eleven ser hur långt hon har kvar. När poängen
  räcker markerar du belöningen som *utdelad* och dess poäng dras av. *Ångra* ger tillbaka poängen. Kryssar du i **Kan tas ut flera gånger**
  (t.ex. *Godis, 50 poäng*) kan den delas ut om och om igen, och poängen dras varje gång. Den ligger kvar tills du tar bort den, och
  admin och elev ser hur många gånger den delats ut. **Eleven kan själv be om en belöning** (och för en som kan tas ut flera gånger välja hur många, så länge poängen räcker)
  med knappen *Jag vill ha den* under Framsteg. Poängen reserveras då (eleven kan inte be om mer än hon har), men dras först när du godkänner. Förfrågningarna
  visas högst upp på Elever-sidan (och som en siffra i fliken *Elever*) samt vid belöningen på elevens sida, där du godkänner eller avslår. Avslår du, eller
  eleven tar tillbaka förfrågan, blir poängen tillgängliga igen. *Ångra* ångrar den senaste utdelningen. En belöning som redan delats ut och sedan tas bort
  döljs i stället för att raderas, så att poängen som använts på den fortsätter dras av och inte betalas tillbaka.
* **Öva på det jag missat:** på startsidan finns ett kort när eleven har frågor hon svarat fel på (med knappar per ämne om det är fler än ett).
  En fråga räknas som missad när det senaste svaret på den var fel, i övning eller prov, och den försvinner från listan när hon svarar rätt.
  Svarar hon fel igen ligger den kvar. Samma fråga kommer inte direkt efter att den besvarats (minst tre andra emellan när det finns så många),
  så den sista väntar tills hon gjort något annat. Svaren räknas som vanliga övningssvar för nivå, dagsmål och poäng. En missad generator
  kommer tillbaka som en ny uppgift av samma sort.
* **Märken:** 19 märken (första svaret, 100/500/1000 svar, dagar i rad, dagsmål, 5 och 10 rätt i rad, nivåer, prov med mera) som visas
  på sidan **Framsteg**. De räknas ut från svaren och listan finns i `app/motivation.py`.

Nya tabeller (`user_prefs`, `goal_days`, `level_ups`, `rewards`, `reward_requests`) läggs till automatiskt vid uppgradering och ingen befintlig data ändras.
Nya elever och befintliga elever får standardvärdena (område på, dagsmål 15, poäng och märken på).

### Veckan som gått

Överst på **Elever** (adminstartsidan) finns en sammanfattning per aktiv elev för de senaste sju dagarna jämfört med veckan före: antal svar och andel rätt,
aktiva dagar, mest övade ämnen, nya nivåer, prov, dagsmålsdagar, områden som behöver mer träning (minst 4 svar och högst 60 % rätt, inte fritidsämnen)
och hur många frågor som väntar under *Öva på det jag missat*. Allt räknas ut från svaren när sidan öppnas, så inget nytt sparas.

### Utveckling över tid

Veckosammanfattningen ser bara sju dagar bakåt. För att se om eleven faktiskt går framåt finns **andel rätt per vecka** som diagram, på två ställen:
eleven har en egen flik **Utveckling** i menyn, och du hittar samma diagram under **Elever → eleven → Utveckling över tid** (det finns också en länk
från veckosammanfattningen). Där kan du välja 8, 12, 26 eller 52 veckor bakåt.

* **Alla ämnen tillsammans** är ett stort diagram med andel rätt (linjen) och antal svar (staplarna). Här räknas bara ämnen som är med i rapporten,
  så fritidsämnen som K-pop (och Linux) påverkar inte linjen. Vilka som lämnats utanför står under diagrammet.
* **Per ämne** finns ett litet diagram för varje ämne som eleven svarat i. Eleven ser bara de ämnen som är påslagna för henne, du ser alla.
* Veckorna är lokala (måndag–söndag) och numrerade som i skolan. Veckan som pågår är med, men den är inte slut än. Prov räknas med.
* **Veckor med färre än 5 svar är osäkra** och ritas som ringar med streckad linje, för en vecka med två svar och båda rätt betyder inte 100 % kunnande.
  Veckor utan svar bryter linjen. Axeln börjar vid elevens första svar (men visar aldrig färre än fyra veckor).
* Över varje diagram står senaste veckan och en jämförelse mellan periodens första och sista halva ("↗ 11 procentenheter bättre"). Jämförelsen visas
  bara när båda halvorna har minst 10 svar, annars står det att det är för lite data.
* Under diagrammen finns en tabell med siffrorna (andel rätt och antal svar per vecka). Diagrammen är vanlig SVG som ritas på servern, utan JavaScript,
  och följer elevens valda tema.

Allt räknas ut från svaren när sidan öppnas (`app/trend.py`), så inget nytt sparas i databasen.

### Uppläsning i språkämnen (🔊)

I språkämnen får frågor och svarsalternativ en **högtalarknapp** som läser upp texten med enhetens egen röst (webbläsarens inbyggda `speechSynthesis`).
Det kostar inget, skickar ingenting till någon tjänst och passar bäst för uttal. Ämnen som heter `engelska`, `franska`, `tyska`, `spanska` eller
`italienska` får knapparna (engelska och tyska finns redan, de andra när du lägger in ämnen med de namnen, se *Lägg in fler övningar*).

* **Bara det som är på språket läses upp**, med rätt röst. "Vad betyder 'dog' på svenska?" läser bara upp *dog*, och i "Hur säger man 'hund' på engelska?"
  får i stället varje svarsalternativ en egen knapp. Svenska delar läses aldrig med en utländsk röst. Är servern osäker på vilket språk en text har
  läses den inte upp alls, så en fråga utan knapp är ett säkert val och inget fel. Reglerna finns i `app/speech.py`.
* **Rätt svar läses aldrig upp före svaret.** Först på svarssidan finns knappen *Hör hur det låter*, och för en lucka ("I ___ twelve years old.") läses då hela
  meningen med rätt ord i.
* Inget spelas av sig självt, bara när man trycker. Ett tryck till på samma knapp stoppar.
* Det är enhetens röster som gäller. Saknas en röst för språket (vanligt på en Linux-dator utan talsyntes) visas ett meddelande om det i stället för att
  fel röst läser. Telefoner och Windows/Mac brukar ha engelska, franska, tyska, spanska och italienska. I webbläsare utan talstöd syns inga knappar.
* Admin kan slå av och på uppläsning per elev under **Elever → eleven → Dagsmål, poäng och belöningar** (på som standard).
* När du ber Claude skriva övningar i ett språkämne: skriv hela frågan på språket, eller en svensk fråga med det främmande ordet inom enkla citattecken och
  en ledtråd (*på svenska* / *på franska*). Under **Importera** finns texten att kopiera, med den instruktionen inbyggd.

## Uppgifter

Egna uppgifter som eleven ska göra utanför appen (städa rummet, läsa en bok, rita något) och som ger poäng när du godkänt dem.
Fliken **Uppgifter** finns för både admin och elev, och en siffra i fliken visar hur många som väntar (för admin: uppgifter att
granska, för eleven: uppgifter att göra och nya svar från admin, alltså godkännanden och avslag eleven inte har öppnat än).

**Admin** (fliken *Uppgifter*):

1. **Ny uppgift:** rubrik, fri text (radbrytningar behålls), poäng vid godkänt och en valfri bild. Bilden kan laddas upp (png, jpg, gif, webp
   eller svg), hämtas från en webbadress (png, jpg, gif, webp) eller väljas bland bilderna som redan finns i mediamappen (miniatyrer, ingen
   kopia görs, så samma bild kan användas av flera uppgifter och övningar). Uppladdade och hämtade bilder är högst 3 MB och sparas som
   `uppgift-….<ändelse>`. Städningen tar bara bort `uppgift-`-filer och bara när varken en uppgift eller en övning använder dem.
   Du kan också kryssa i **Visa på rapporten när uppgiften är godkänd** (se nedan).
2. **Ge till elever:** öppna uppgiften och kryssa i en eller flera elever. Samma uppgift kan ges till flera, och till samma elev igen
   när hon fått den godkänd. En elev som redan har den pågående hoppas över.
3. **Granska:** när eleven markerat en uppgift som klar dyker den upp överst under *Att granska* (och under uppgiften). Du kan **godkänna**
   (eleven får uppgiftens poäng) eller **avslå**. Avslag kräver en kommentar, och eleven kan då göra om uppgiften. Du kan ändra ett beslut
   i efterhand, och poängen följer med.
4. **Arkivera** en uppgift för att dölja den för nya tilldelningar. Den kan bara tas bort helt om den aldrig getts till någon, så att
   utdelade poäng inte försvinner.

**Eleven** ser sina uppgifter under *Att göra*, *Väntar på att admin tittar på dem* och *Klara*. Hon öppnar en uppgift, läser texten och
bilden, och trycker **Jag har gjort uppgiften** (med en valfri kommentar). Efter granskningen ser hon admins kommentar och poängen.

**På rapporten:** uppgifter där du kryssat i *Visa på rapporten* och som eleven fått godkända under rapportperioden visas i ett eget avsnitt
*Uppgifter* i PDF-rapporten, med datum, rubrik och början av texten (högst 160 tecken). Poäng och dina kommentarer tas aldrig med. Det
räknas ut när rapporten skapas, så avmarkerar du uppgiften eller ändrar beslutet försvinner den från rapporten.

Poängen läggs till elevens poäng (se ovan) och kan användas till belöningar. De sparas när uppgiften godkänns, så att en senare ändring
av uppgiftens poäng inte påverkar redan utdelade poäng. Elever som har poäng avstängda ser inte poängen på uppgifterna.

**Bild från webbadress:** servern hämtar bilden, och därför är det bara publika `http`/`https`-adresser på vanliga portar som fungerar.
Adresser som pekar på hemnätet, servern själv eller liknande (t.ex. `localhost`, `192.168.x.x`) avvisas, även efter omdirigeringar. Containern
behöver komma ut på internet för att funktionen ska fungera. Annars går det bra att ladda upp bilden i stället.

Nya tabeller (`tasks`, `task_assignments`) och kolumner (`task_assignments.result_seen`, `tasks.in_report`, `rewards.repeatable`,
`rewards.times_given`, `rewards.retired`) läggs till automatiskt vid uppgradering, och redan utdelade belöningar räknas som utdelade en gång. nginx tillåter nu uppladdningar upp till 4 MB, så
nginx-containern behöver startas om en gång efter uppdateringen för att den nya gränsen ska gälla.

## K-pop

Ämnet **K-pop** (`"subject": "kpop"`) har ett par hundra frågor om grupper, fans, historia, koreanska och hangul, plus matteuppgifter med konserter, streams och biljetter.
Det finns även generatorer för koreanska glosor (ordklass `koreanska`, se `app/seed/words_kpop.json`): koreanska → svenska, svenska → koreanska
och att läsa hangul. Bilderna (lightstick, scen, hangul, flagga) är egenritade SVG-filer i `app/seed/media/`. Inga fotografier av artister används.
Fakta om grupper ändras med tiden, så granska gärna frågorna ibland. Lägg till ord så här:

```json
{"words": [{"word": "jjang", "pos": "koreanska", "level": 4, "hangul": "짱", "sv": ["bäst, toppen"]}]}
```

## Rapport till skolan

På varje elevs sida i admin finns **Rapport att visa skolan**. Välj period (7, 30, 90 dagar eller hela tiden) och öppna en PDF med
antal frågor, andel rätt, aktivitet per dag/vecka, nivå och prov per ämne, områden som behöver övas, områden som går bra
och exempel på senaste felsvar. Nivåerna är en uppskattning från övningsprogrammet och inget betyg. PDF:en skapas med reportlab.

## Drift

* **Säkerhetskopior:** tas automatiskt och ligger i `data/backups/`. Fliken **Säkerhetskopior** (länk i sidfoten) visar dem och låter dig ladda ner dem.
  * *Nattlig* kopia en gång per dygn efter kl 03 (de 14 senaste sparas). Missas natten, till exempel för att datorn var avstängd, tas den så fort appen går igen.
  * *Före uppdatering:* varje gång appen startar med ny kod tas en kopia **innan** databasen uppgraderas (de 5 senaste sparas). Går en uppdatering snett kan du alltså backa.
  * *Manuell:* knappen **Ta en kopia nu** (de 10 senaste sparas).
  * Kopiorna tas med SQLites backup-funktion och kontrolleras, så de är hela även medan appen används. Varje kopia är en enda fil.
  * **Ladda ner allt (zip)** ger databasen och alla bilder i en fil, till exempel för att flytta systemet eller fylla en testmiljö.
  * Sidan varnar om ingen kopia tagits på över 36 timmar. Kopior på samma dator räddar dig inte om datorn går sönder, så ladda då och då ner en och spara den någon annanstans.
  * Av: `BACKUPS=0` i `.env`. Annan mapp: `BACKUP_DIR`.
  * **Återställa:** stoppa stacken, ta bort `hemskola.db-wal` och `hemskola.db-shm` i datamappen, kopiera kopian över `hemskola.db` (bilderna ur en zip till `data/media/`) och starta igen. Appen uppgraderar själv en äldre databas.
  * Manuellt, utan appen: `sqlite3 data/hemskola.db ".backup data/backup-$(date +%F).db"`.
* **Version:** sidfoten (för admin) visar t.ex. `2026.11.12 (a7a86e5)`. Det första är utgåvan (datum, räknas upp vid varje ändring) och det andra en kontrollsumma över koden. Samma kontrollsumma betyder exakt samma kod,
  så du ser direkt om testmiljön och den skarpa matchar. Samma uppgift finns på `/healthz`, så `curl http://adress:8080/healthz` räcker.
* **Åtkomst utanför hemnätet:** lägg HTTPS framför (egen reverse proxy, Caddy/Traefik eller certbot) och sätt `COOKIE_SECURE=1` i `.env`.
  Utan HTTPS bör sidan bara nås i hemnätet eller via VPN.
* **Port:** ändra `8080:80` i `docker-compose.yml`, eller ta bort `ports` om en annan proxy kopplas till nginx-containern.
* Inloggningen stoppar efter 10 felaktiga försök per IP-adress och 10 minuter. Lösenord lagras med scrypt.
* Sidan har ingen CSRF-token utan förlitar sig på `SameSite=Lax` på sessionskakan, vilket räcker för hemmabruk.

## Idéer framåt

* Fler generatorer för biologi och religionskunskap, och fler frågor per nivå
* Fler generatorer och fler ord i ordlistan, t.ex. engelska glosor
* Påminnelser till admin (veckosammanfattningen finns redan på startsidan, men skickas inte)
