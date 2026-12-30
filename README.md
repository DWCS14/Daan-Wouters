# Trendtracker – Meta ads & creative strategy

Een persoonlijke website die elke dag automatisch bijhoudt wat er speelt in Meta ads en creative strategy:

- **Ads** van merken op je watchlist (via TrendTrack), inclusief long-runners (= winnaars)
- **Formats, hooks en angles** die opkomen of wegzakken (automatisch getagd met trefwoorden, zonder AI)
- **YouTube-video's** van experts en **nieuws** over Meta (via gratis RSS)
- Een **dagelijkse briefing** die een geplande Claude-taak schrijft (zie `BRIEFING_INSTRUCTIONS.md`)
- Je eigen **swipe file** (ads die je zelf spot, ook vanaf je telefoon)

De site is statisch: hij leest alleen JSON-bestanden uit de map `data/`. Er draaien geen AI-kosten in de site.

> **Status:** YouTube, nieuws, de dagelijkse briefing, het swipe-file-formulier en de pagina Tests werken. Nog te doen: de nieuwe briefing-instructies (weekrecap + test-ideeën) in de geplande taak plakken, en TrendTrack koppelen (de ads zijn voorbeelddata).

---

## Lokaal openen

Eenmalig nodig: **Node.js** (gratis, versie 20 of nieuwer) – <https://nodejs.org> → "LTS" downloaden en installeren.

Daarna:

1. **Makkelijk:** dubbelklik op `start-lokaal.bat`. De eerste keer installeert hij de onderdelen (±1 minuut), daarna opent de site vanzelf in je browser.
2. **Of via de terminal** in deze map:
   ```
   npm install
   npm run dev
   ```
   De site opent op <http://localhost:5173>. Stoppen: sluit het venster of druk `Ctrl + C`.

Handige opdrachten (in de terminal, in deze map):

| Opdracht | Wat het doet |
|---|---|
| `npm run fetch` | Alle bronnen nu ophalen (zelfde als de dagelijkse run) |
| `npm run fetch:youtube` / `npm run fetch:news` / `npm run fetch:meta` | Eén bron ophalen |
| `npm run mock` | Voorbeelddata opnieuw maken (overschrijft nooit echte data) |
| `npm run sync-forms` | Keuzelijsten in de GitHub-formulieren bijwerken uit tags.json en watchlist.json |

---

## Mappenstructuur

| Map / bestand | Wat staat erin |
|---|---|
| `config/sources.json` | YouTube-kanalen, nieuwsfeeds, X-accounts, LinkedIn-profielen |
| `config/watchlist.json` | Merken die je volgt, in groepen |
| `config/tags.json` | Trefwoordregels voor hook-types en angles |
| `config/settings.json` | Instellingen, o.a. het dagelijkse maximum aan TrendTrack-ads (credits!) |
| `data/ads/ads.json` | Alle opgehaalde ads |
| `data/ads/history/` | Eén bestand per dag: nieuwe ads + verbruikte credits |
| `data/youtube.json`, `data/news.json` | Video's en nieuws |
| `data/swipe.json` | Je swipe file |
| `data/briefings/JJJJ-MM-DD.md` | De dagelijkse briefings |
| `data/meta.json` | Status van de laatste run per bron |
| `scripts/` | De ophaal-scripts (één per bron) |
| `src/` | De website zelf |

---

## Iets toevoegen of aanpassen

Alle instellingen staan in `config/`. Je kunt ze op GitHub direct in de browser bewerken (potlood-icoon → *Commit changes*). Na elke wijziging wordt de site vanzelf opnieuw gebouwd (±2 minuten).

**Let op de komma's.** JSON is streng: tussen twee items staat een komma, na het laatste item níet.

### Een merk toevoegen (`config/watchlist.json`)

Voeg in de juiste groep bij `brands` toe:

```json
{ "name": "Merknaam", "niche": "supplements", "website": "merk.nl", "facebookPageId": "", "trendtrackBrandtrackerId": "" }
```

- `facebookPageId`: het nummer uit de Meta Ad Library-link (`view_all_page_id=...`).
- `trendtrackBrandtrackerId`: de ID van je brandtracker in TrendTrack (vul ik in fase 4 samen met je in).

**Concurrenten van je eigen projecten:** zet ze bij het project onder `"concurrenten": [ ... ]` in hetzelfde formaat.

### Een YouTube-kanaal toevoegen (`config/sources.json` → `youtube`)

```json
{ "name": "Kanaalnaam", "channelId": "UCxxxxxxxxxxxxxxxx", "favorite": false, "enabled": true }
```

`favorite: true` = bovenaan tonen (★). De channel-ID (begint met `UC`) vind je op YouTube via kanaal → *Meer over dit kanaal* → *Kanaal delen* → *Kanaal-ID kopiëren*.

### Een nieuwsfeed toevoegen (`config/sources.json` → `news`)

```json
{ "name": "Naam van de site", "url": "https://site.com/blog", "feedUrl": "https://site.com/feed/", "enabled": true, "keywords": ["meta", "facebook"] }
```

- `feedUrl` is het RSS-adres. Vaak werkt `/feed/` of `/rss.xml` achter het websiteadres.
- `keywords` is optioneel: alleen berichten met een van deze woorden komen erin. Handig voor brede sites. Laat het weg om alles te tonen.

### Een X-account of LinkedIn-profiel toevoegen

```json
{ "handle": "naamzonderapenstaartje", "category": "ads-creative", "enabled": true }
```

```json
{ "name": "Voornaam Achternaam", "profileUrl": "https://www.linkedin.com/in/...", "category": "ads-creative", "enabled": true }
```

Deze worden niet automatisch opgehaald (X-API is betaald, LinkedIn mag niet gescraped worden). De dagelijkse Claude-briefing gebruikt deze lijsten.

### Tag-regels aanpassen (`config/tags.json`)

Elke tag heeft een `name`, `color` en `keywords`. Voeg gewoon woorden toe (Nederlands en Engels door elkaar mag, hoofdletters maken niet uit):

```json
{ "id": "urgentie", "name": "Urgentie / schaarste", "color": "#f47230", "scope": "full", "keywords": ["today only", "op = op", "laatste kans"], "patterns": [] }
```

- `scope: "opening"` = alleen de eerste zin bekijken (voor hooks); `"full"` = hele tekst (voor angles).
- `patterns` is voor gevorderden (reguliere expressies); mag leeg blijven.

De tags worden in de browser berekend, dus een aanpassing werkt meteen op alle bestaande ads.

---

## De dagelijkse run

Elke ochtend om 06:00 (Nederlandse tijd) haalt GitHub Actions nieuwe data op (`.github/workflows/fetch-data.yml`), slaat die op in `data/` en bouwt daarna de site opnieuw (`.github/workflows/deploy.yml`). Werkt pas zodra de code op GitHub staat (fase 3).

GitHub kan geplande runs soms 5 tot 30 minuten later starten dan gepland; dat is normaal. Omdat GitHub in UTC rekent en Nederland zomer- en wintertijd heeft, start de workflow om 04:00 én 05:00 UTC; alleen de run die op of na 06:00 Nederlandse tijd valt, haalt echt data op.

**Handmatig starten:** GitHub → je repo → tabblad **Actions** → links **fetch-data** → knop **Run workflow** → **Run workflow**.

## Wat als een bron faalt?

De gratis YouTube-feed geeft soms urenlang een fout (HTTP 503), vooral 's ochtends. Daarom:

- probeert het script mislukte kanalen meteen nog twee keer;
- haalt **fetch-data** later op de dag (rond 09:30, 12:30, 16:30 en 20:30 in de zomer, een uur eerder in de winter) alleen de kanalen op die nog misten;
- staat een kanaal dat nog niet gelukt is met de foutcode op de pagina **Bronnen**. De oude video's blijven staan.

**Betrouwbaarder: een gratis YouTube-key.** Met een key gebruikt het script de officiële YouTube Data API in plaats van de feed. Dat kost 1 punt per kanaal van de 10.000 gratis punten per dag.
1. Ga naar https://console.cloud.google.com, maak een project en zet bij *APIs & Services* → *Library* de **YouTube Data API v3** aan.
2. *Credentials* → *Create credentials* → *API key*. Beperk de key tot de YouTube Data API v3.
3. GitHub → je repo → *Settings* → *Secrets and variables* → *Actions* → **New repository secret**. Name: `YOUTUBE_API_KEY`, Secret: de key. Zet hem nergens anders neer.

Elke bron heeft een eigen script. Faalt er één (bijv. een YouTube-kanaal is offline), dan:

- blijven de andere bronnen gewoon werken;
- blijft de oude data van die bron staan;
- zie je de fout op de pagina **Bronnen** (bovenaan: "Status laatste run") en in GitHub → **Actions** → de laatste run → rode stap.

Wat je kunt doen:

1. **Eenmalige fout** (internet, server even down): niets doen, morgen probeert hij het opnieuw. Of start de run handmatig.
2. **Een kanaal/feed bestaat niet meer:** zet in `config/sources.json` bij die bron `"enabled": false`.
3. **TrendTrack geeft `insufficient_credits`:** je credits zijn op. Verlaag `dailyMaxAds` in `config/settings.json` of wacht tot je maandtegoed weer aangevuld is.
4. **TrendTrack geeft `invalid_api_key`:** de key in GitHub Secrets klopt niet (meer). Maak in TrendTrack een nieuwe en vervang het secret `TRENDTRACK_API_KEY`.

## Dashboard: verloop over tijd

Onderaan het **Dashboard** staat het blok **Verloop over tijd**:
- **Aandeel hook-types of angles per week** (laatste 8 of 12 weken) als gestapelde vlakgrafiek, op basis van de startdatum (`firstSeenAt`) van nieuwe ads. De 5 meest voorkomende types krijgen een vaste kleur, de rest heet "Overig" (gestreept grijs). Een kleur blijft bij hetzelfde type, ook als je filtert.
- Filter op **groep**: alle merken, eigen projecten + concurrenten, of DTC & e-commerce. Bij wisselen schuift de grafiek vloeiend naar de nieuwe vorm.
- Beweeg over de grafiek (of tik erop) voor de percentages per week; **Toon als tabel** geeft alle cijfers.
- **Long-runner race**: de 10 actieve ads die het langst lopen, als balken. De stippellijn is de long-runner-grens (`longRunnerMinDays` in `config/settings.json`). Klik op een balk om de ad te openen.
- Heb je op je computer of telefoon "minder beweging" aangezet, dan staan de animaties uit.

Nu zijn dit voorbeeld-ads; zodra TrendTrack (of later de Meta Ad Library) gekoppeld is, werkt het vanzelf op echte data.

## Dagelijkse briefing (Claude)

De briefing op de pagina **Vandaag** wordt geschreven door een geplande taak in Claude (valt onder je abonnement, geen extra kosten in de site).

**Instellen (eenmalig):**
1. Maak in Claude een geplande taak die elke dag om **07:30** draait.
2. Geef de taak toegang tot de GitHub-repo **DWCS14/Daan-Wouters** (met schrijfrechten) en webzoeken.
3. Plak als opdracht alles uit `BRIEFING_INSTRUCTIONS.md` onder de streep.

De taak zet elke ochtend een bestand `data/briefings/JJJJ-MM-DD.md` in de repo. Daarna bouwt de site zich vanzelf opnieuw en staat de briefing op **Vandaag** (oudere briefings kies je in het keuzemenu rechtsboven de briefing). Zodra de eerste echte briefing er is, verdwijnt de voorbeeldbriefing uit beeld.

**Vermeldingen per expert:** op de pagina **Experts** zie je per X-account en LinkedIn-persoon in welke briefings ze genoemd zijn. Dat werkt omdat de briefing X-accounts als `@handle` en LinkedIn-personen met hun volledige naam schrijft, precies zoals in `config/sources.json`.

**Briefing klopt niet of ontbreekt?** Kijk in Claude bij de runs van de geplande taak. Een briefing met fouten kun je op GitHub gewoon bewerken of verwijderen in `data/briefings/`.

## Weekrecap en LinkedIn-concept (vrijdag)

Elke **vrijdag** schrijft de geplande Claude-taak naast de briefing een weekrecap: `data/recaps/JJJJ-Www.md` (bijv. `2026-W50.md`). Daarin staan:
- de **3 lessen van de week**, uit briefings, swipes en tests (afgeronde tests met een les gaan voor);
- de **tests** die deze week zijn bijgewerkt;
- een **LinkedIn-concept** in het Engels: maximaal 1.300 tekens, persoonlijke leer-toon, hooguit 3 hashtags. Exacte bedragen (spend, CPA, ROAS) van je projecten komen er niet in.

Op de pagina **Recaps** kies je de week. Rechts staat het LinkedIn-concept met een teller (rood boven 1.300 tekens) en de knop **Kopieer tekst**. Lees het concept altijd na voordat je post.

De voorbeeldrecap verdwijnt zodra de eerste echte recap er is.

> Gebruik je de geplande taak al? Plak dan de nieuwe versie van `BRIEFING_INSTRUCTIONS.md` (alles onder de streep) opnieuw in de taak, anders doet hij de recap en de test-ideeën nog niet.

## Tests: van idee tot les

Op de pagina **Tests** staan je creative-tests in kolommen per status: **idee → gemaakt → live → afgerond** (en **geschrapt**, verborgen tot je erop klikt). Bovenaan staat de rij **Lessen**: afgeronde tests waar je een les bij hebt geschreven, nieuwste eerst.

**Test-ideeën uit de briefing**
De geplande taak zet elke ochtend de punten onder "Om te testen" ook als **idee** in `data/tests.json` (zonder dubbele). Zo'n idee heeft nog geen issue: klik bij de test op **Oppakken →** om er een te maken. Het idee wordt dan die test (geen dubbele kaart), en daarna werk je hem bij zoals hieronder. In de briefing staat bij een punt waarvan al een test is: **✓ Test #nummer**.

**Test toevoegen**
- Klik op **+ Test toevoegen** (pagina Tests), of op **→ Maak test** achter een punt onder "Om te testen" in de briefing. Die tweede vult titel, project, hook, angle, format, hypothese en bron al zoveel mogelijk voor je in: controleer het even.
- Klik op GitHub op **Create**. Binnen ±1 minuut staat de test in `data/tests.json` en reageert GitHub met ✅. Het issue blijft open zolang de test loopt.

**Test bijwerken (ook op je telefoon)**
Klik bij een test op **Bijwerken**: je komt bij het issue. Plaats daar een reactie:
- alleen een status is genoeg: `gemaakt`, `live`, `afgerond` of `geschrapt`;
- of meerdere regels tegelijk (elke regel is optioneel):

```
status: afgerond
resultaat: POV won op hookrate
spend: 450
ctr: 1,9
cpa: 11,20
roas: 2,4
les: herkenbare ochtendsituatie werkt beter dan een vraag
```

Je kunt zo ook `titel:`, `project:`, `hook:`, `angle:`, `format:`, `hypothese:` en `bron:` aanpassen.

GitHub reageert met ✅ en wat er is aangepast. Bij `afgerond` of `geschrapt` gaat het issue vanzelf dicht; zet je de status later terug, dan gaat het weer open. Een reactie zonder zulke regels (bijv. "top!") wordt genegeerd.

Goed om te weten:
- Alleen issues en reacties van jou (de eigenaar) worden verwerkt.
- De voorbeeldtests verdwijnen bij je eerste echte test.
- Project kies je uit de groep "Eigen projecten" in `config/watchlist.json`, of "algemeen".
- Iets fout? Bewerk `data/tests.json` op GitHub.

## Projectpagina's

Elk merk in de groep **"Eigen projecten"** (`config/watchlist.json`) krijgt een eigen pagina. Je vindt ze in het menu onder **Projecten** (op je telefoon achteraan in de menubalk) en via **Projectpagina →** op de Watchlist.

Per project zie je:
- **Tests**: lopende tests, en afgeronde tests met hun les. Met de knop **+ Test voor …** is het project al ingevuld.
- **Concurrenten**: per concurrent de nieuwe ads van de laatste 14 dagen en de long-runners.
- **Eigen ads** van het merk (zodra die er zijn).
- **Swipes** van dit merk, van een concurrent, of uit dezelfde niche.
- **In de briefings**: elke regel uit een briefing waarin de projectnaam voorkomt.

Is iets leeg, dan staat er wat je moet invullen. Meestal is dat in `config/watchlist.json`:
- `niche` (nu nog "TODO") → nodig om swipes uit dezelfde niche te tonen;
- `website`;
- `concurrenten`: naam en liefst een `facebookPageId` (zie "Een merk toevoegen").

Een nieuw eigen project toevoegen = een merk toevoegen aan de groep "Eigen projecten". De pagina, het menu-item en de keuze in de formulieren komen er dan vanzelf bij (zie "Keuzelijsten in de formulieren").

## Keuzelijsten in de formulieren

De keuzelijsten **hook-type**, **angle** en **project** in het swipe- en testformulier komen uit `config/tags.json` en `config/watchlist.json`. GitHub-formulieren zijn vaste bestanden, dus die worden opnieuw gemaakt door een script:

- **Automatisch:** pas je `tags.json` of `watchlist.json` aan (ook via de GitHub-website), dan werkt de workflow **sync-forms** binnen ±1 minuut de formulieren bij.
- **Met de hand:** `npm run sync-forms`, of op GitHub: Actions → **sync-forms** → Run workflow.
- **Controle:** bij elke deploy wordt gekeken of de formulieren nog kloppen. Zo niet, dan zie je bij de deploy-run een gele waarschuwing "Formulieren verouderd". De site wordt gewoon gebouwd.

Iets aan een formulier zelf veranderen (tekst, volgorde, nieuw veld)? Doe dat in `scripts/sync-forms.ts`, niet in de `.yml`-bestanden in `.github/ISSUE_TEMPLATE`: die worden overschreven.

Oude swipes en tests met vrije tekst (bijv. een angle die niet in tags.json staat) blijven gewoon werken: die tekst wordt getoond zoals hij is.

## Swipe file: zelf ads opslaan

1. Klik op de site (pagina **Swipe file**) op **+ Ad toevoegen**. Je komt op een GitHub-formulier (werkt ook op je telefoon; je moet ingelogd zijn op GitHub).
2. Vul merk en hook-tekst in en kies het format. Kies daarnaast als je wilt het **project** waarvoor de ad inspiratie is, het **hook-type** en de **angle** (uit je tags), en vul link, niche en notities in. Met een project staat de swipe ook op die projectpagina. Een screenshot sleep of plak je in het vak **Screenshot** (op je telefoon: tik erin en kies een foto).
3. Klik **Submit new issue**. Binnen ±1 minuut zet een GitHub Action de ad in `data/swipe.json`, sluit het issue met een ✅-reactie, en een paar minuten later staat hij op de site.

Goed om te weten:
- Alleen issues van jou (de eigenaar van de repo) worden verwerkt. Opent iemand anders een issue, dan gebeurt er niets.
- De voorbeeld-swipes verdwijnen automatisch bij je eerste echte swipe.
- Een swipe aanpassen of verwijderen: bewerk `data/swipe.json` op GitHub.
- Omdat de repo openbaar is, zijn je screenshots ook openbaar.

## TrendTrack (ads)

> **Status:** nog niet gekoppeld; de site toont voorbeeld-ads. Koppelen kan later met de stappen hieronder.

**Key toevoegen (eenmalig):**
1. TrendTrack → workspace-instellingen → **API** → maak een API-key aan (de publieke API moet aan staan voor je workspace).
2. GitHub → je repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
3. Name: `TRENDTRACK_API_KEY`, Secret: plak de key → **Add secret**.

**Eerst testen:** Actions → **trendtrack-test** → Run workflow. Kost ca. 6 credits (3 brandtrackers + 3 ads) en raakt je ads-data niet aan. Het resultaat staat in `data/trendtrack/test-result.json`.

**Dagelijkse run aanzetten:** zet in `config/settings.json` bij `trendtrack` → `"dailyRunEnabled": true`.

**Credits in de hand houden** (`config/settings.json` → `trendtrack`):

| Instelling | Betekenis |
|---|---|
| `dailyMaxAds` | Harde bovengrens aan opgehaalde rijen per dag (standaard 200) |
| `dailyMaxRequests` | Maximaal aantal API-aanroepen per dag |
| `perBrandtrackerLimit` | Aantal top-ads per brandtracker (standaard 10) |
| `workspaceTopAdsLimit` | Top-ads van je hele workspace (0 = uit) |
| `refreshDays` | Brandtrackers zonder nieuwe ads worden toch elke zoveel dagen ververst |
| `query.enabled` | Extra zoekopdracht via `/ads/query` (duurder: 1,5 credit per ad) |

Kosten: 1 credit per rij voor brandtrackers en top-ads, 1,5 per ad uit de zoekopdracht. Mislukte of lege requests kosten niets. Met de standaardinstellingen is het maximum 200 credits per dag (~6.000 per maand); in de praktijk minder, omdat alleen brandtrackers met nieuwe ads worden opgehaald. Verbruik per dag staat in `data/ads/history/` en op de pagina **Bronnen**.

**Merk koppelen:** na de eerste run staan je brandtrackers met hun ID op de pagina **Bronnen**. Kopieer de ID naar `trendtrackBrandtrackerId` bij het merk in `config/watchlist.json`.

## Meta Ad Library

Naast TrendTrack kan de site ads rechtstreeks uit de **Meta Ad Library API** halen (gratis). Het script `scripts/fetch-meta-adlib.ts` staat klaar en draait mee in de dagelijkse run, maar doet niets zolang de secret `META_ADLIB_TOKEN` niet bestaat. Zodra die er is, worden de ads vanzelf elke ochtend opgehaald. Tot die tijd laat de **Ads-explorer** zien wat er nog moet gebeuren.

**Stappen**
0. **Eerst je identiteit bevestigen:** ga naar https://www.facebook.com/ID en doorloop de bevestiging van identiteit en locatie. Volgens Meta kan dat een paar dagen duren. Alleen een Meta for Developers-account is niet genoeg: zonder deze bevestiging weigert de API je verzoeken. Gebruik overal hetzelfde persoonlijke Facebook-account.
1. **App maken:** ga naar https://developers.facebook.com → *Mijn apps* → *App maken*. Kies het type "Overig"/"Zakelijk" en geef hem een naam (bijv. "Trendtracker").
2. **Token maken:** open de *Graph API Explorer* (https://developers.facebook.com/tools/explorer), kies rechtsboven je app en klik op **Generate Access Token**. Dit is een kort geldig token (ongeveer 1 à 2 uur).
3. **Langer geldig maken:** plak het token in de *Access Token Debugger* (https://developers.facebook.com/tools/debug/accesstoken) en klik onderaan op **Extend Access Token**. Kopieer het nieuwe token: dat is ca. **60 dagen** geldig.
4. **Als secret opslaan:** GitHub → je repo → *Settings* → *Secrets and variables* → *Actions* → **New repository secret**. Name: `META_ADLIB_TOKEN`, Secret: het token. Zet het token nergens anders neer (niet in code, niet in een bericht).
5. **Page-ID's invullen:** de API zoekt per merk op `facebookPageId` in `config/watchlist.json`. Die vind je in de Ad Library-link van het merk (`view_all_page_id=...`). Let op: het lange nummer in de gewone Facebook-link van een pagina (`facebook.com/6156...`) is bij nieuwere pagina's een ánder nummer en werkt niet. Merken zonder ID worden overgeslagen. (Stand 15 december 2026: alles ingevuld behalve Dynamic Voetbal.)
6. **Kleine test:** *Actions* → **meta-adlib-test** → *Run workflow*. Dat haalt 3 ads van één merk op en zet ze in `data/meta-adlib/test-result.json`. Je echte ads-data blijft ongemoeid. Op de pagina **Bronnen** zie je de status en tot wanneer het token geldig is.
7. **Klaar:** vanaf de volgende ochtend worden de ads opgehaald; de voorbeeld-ads verdwijnen bij de eerste echte run. Pauzeren kan met `"dailyRunEnabled": false` bij `metaAdLibrary` in `config/settings.json`.

**Instellingen** (`config/settings.json` → `metaAdLibrary`)

| Instelling | Betekenis |
|---|---|
| `dailyRunEnabled` | `true` = elke ochtend ophalen zodra er een token is; `false` = pauze (alleen de vervaldatum van het token wordt gecheckt) |
| `maxAdsPerBrand` | maximaal aantal ads per merk per run |
| `countries` | EU-landen waar de ad bereik had (standaard alle 27) |
| `activeStatus` | `ALL`, `ACTIVE` of `INACTIVE` |
| `apiVersion` | Graph API-versie; verhogen als Meta een oude versie uitfaseert |

**Token vernieuwen:** het long-lived token verloopt na ca. 60 dagen. De pagina **Bronnen** waarschuwt 7 dagen van tevoren (en laat zien wanneer hij verlopen is). Herhaal dan stap 2–4 en overschrijf de secret.

**Goed om te weten**
- Het token wordt nooit opgeslagen of gelogd. Het veld `ad_snapshot_url` bevat het token en wordt daarom direct weggegooid; de site linkt naar `https://www.facebook.com/ads/library/?id=<ad-id>`.
- `reach` is `eu_total_reach`: het bereik in de EU (alleen bekend voor ads die in de EU liepen).
- De API geeft **geen format en geen afbeelding** terug. Ads uit de Ad Library tellen dus wel mee voor hook-types, angles, long-runners en nieuwe ads, maar niet in de grafiek per format.

## Geheimen (API-keys)

- De TrendTrack-key, het Meta-token en de YouTube-key staan **alleen** in GitHub Secrets (`TRENDTRACK_API_KEY`, `META_ADLIB_TOKEN`, `YOUTUBE_API_KEY`), nooit in een bestand in de repo.
- Zonder key draait alles in **mock-modus** (voorbeelddata, kost niets).
- `.env.example` laat zien welke geheimen er bestaan.
