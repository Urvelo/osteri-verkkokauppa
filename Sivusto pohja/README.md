# Verkkokaupan pohja

Itsenäinen, tavallisen verkkokaupan monisivuinen pohja. Ei AliExpress-, dropshipping- tai Supabase-riippuvuuksia.

## Kansiorakenne

- `frontend/` — Vite-sivusto ja omat sivut
- `frontend/src/` — käyttöliittymän koodi, yhteiset palvelut ja integraatiorekisteri
- `backend/functions/` — Firebase Cloud Functions ja maksujen webhook
- `firestore.rules` — tuotteiden, tilausten ja palautuspyyntöjen käyttöoikeudet
- `firebase.json` — Firebase Hostingin, Functionsin ja Firestore-sääntöjen julkaisuasetukset

Sivut:

- `/` — etusivu ja tuotevalikoima
- `/product/?id=...` — yksittäinen tuote
- `/cart/` ja `/checkout/` — ostoskori ja kassan yhteenveto
- `/account/` — Google-kirjautuminen ja omat tilaukset
- `/returns/` — palautuspyynnön tekeminen kirjautuneelle asiakkaalle
- `/admin/` — ylläpito: tuotteet, tilaukset ja palautuspyynnöt
- `/contact/`, `/shipping/`, `/returns-policy/`, `/privacy/` — kaupan yhteys- ja ehtosivut

## Liitännäiset

`frontend/src/integrations.js` on liitännäisten käyttöönoton rekisteri. Se sisältää tässä pohjassa käytössä olevat Firebase-, Stripe-kassa- ja palautuspyyntöliitännäiset. Varsinaiset integraatiot ovat omissa tiedostoissaan `frontend/src/services/`- ja `backend/functions/`-kansioissa.

Alla oleva lista kokoaa myös alkuperäisestä Erät.fi-koodista tunnistetut palvelut, joita voi harkita myöhemmin. Ne eivät ole automaattisesti asennettuja tai käytössä tässä pohjassa.

| Palvelu | Käyttötarkoitus | Tila tässä pohjassa |
|---|---|---|
| Firebase Hosting | Sivuston julkaisu | Käytössä |
| Firebase Authentication (Google) | Asiakkaiden ja ylläpitäjien kirjautuminen | Käytössä |
| Cloud Firestore | Tuotteet, tilaukset ja palautuspyynnöt | Käytössä |
| Firebase Cloud Functions | Luotetut palvelinoperaatiot ja Stripe-webhook | Käytössä |
| Stripe | Maksaminen | Checkout-runko käytössä; vaatii omat tunnukset ja webhook-asetukset |
| PayPal | Vaihtoehtoinen maksutapa | Ei kytketty; lisää vain, jos sitä tarvitaan |
| Supabase | Vaihtoehtoinen tietokanta ja kirjautuminen | Ei käytössä; pohja käyttää Firestorea, joten rinnakkaista tietokantaa ei tarvita ilman erillistä tarvetta |
| Sähköpostipalvelu (esim. Firebase Trigger Email tai muu palvelinpuolen sähköpostipalvelu) | Tilausvahvistukset ja ilmoitukset | Ei kytketty |
| EmailJS | Selaimesta lähetettävät sähköpostit | Oli vanhassa Erät.fi-koodissa; harkitse palvelinpuolen lähettäjää tilausviesteihin |
| FormSubmit | Yhteydenotto- ja lomakeviestit | Oli vanhassa Erät.fi-koodissa; ei kytketty |
| Firebase Storage, ImgBB tai SafeNote | Tuote- tai palautuskuvien tallennus | Ei kytketty; tuotekuvat annetaan nyt HTTPS-osoitteina. Alkuperäisessä koodissa palautuslomake käytti SafeNotea ja backendissä oli erillinen ImgBB-toiminto |
| Google Analytics 4 | Käyttötilastot | Ei kytketty |
| `api.country.is` | Kävijän maan tunnistaminen | Oli vanhassa koodissa; ei kytketty eikä ole välttämätön |
| AliExpress DS API | Dropshipping-tuotteiden tuonti ja varastotiedot | Tarkoituksella pois tästä tavallisen verkkokaupan pohjasta |
| Cloudflare Worker / Firebase-arvosteluproxy | AliExpress-arvostelujen välitys | Tarkoituksella pois tästä pohjasta |
| jsPDF | PDF-kuittien luonti | Ei kytketty; lisää vain, jos PDF-kuittia tarvitaan |
| D3, TopoJSON ja world-atlas | Karttanäkymät | Ei kytketty; eivät kuulu verkkokaupan perustoimintoihin |
| Google Fonts | Ulkoiset fontit | Valinnainen; huomioi ulkoiset verkkopyynnöt ja tietosuoja |

Erät.fi:ssä oli useita rinnakkaisia sähköpostitapoja. Lisäksi koodi kirjoitti viestejä Firestore `mail`-kokoelmaan, mikä voi edellyttää Firebase Trigger Email -laajennusta; pelkkä lähdekoodi ei vahvista, että laajennus on asennettu tai mitä sähköpostipalvelua se käyttää.

### Tunnusten ja asetusten turvallinen käsittely

- Käyttöönoton valinta kuuluu `frontend/src/integrations.js`-tiedostoon. Palvelun toteutus kuuluu omaan palvelutiedostoonsa, ei rekisteriin.
- Selaimelle tarkoitetut asetukset, kuten Firebase Web -konfiguraatio, voidaan asettaa `frontend/.env`-tiedostossa. Kaikki `VITE_`-arvot päätyvät selaimen ladattavaan koodiin, joten niihin ei saa laittaa salaisuuksia.
- Maksu-, sähköposti-, kuva- ja muiden palveluiden salaiset avaimet kuuluvat palvelinpuolelle Firebase Secret Manageriin. Älä tallenna oikeita tunnuksia repositorioon tai READMEhen.
- `frontend/.env.example` ja `backend/functions/.env.example` sisältävät vain asetusten nimet ja esimerkkirakenteen. Pidä oikeat `.env`-tiedostot paikallisina ja varmista, ettei niitä julkaista.
- Ennen uuden liitännäisen käyttöönottoa tarkista palvelun tietosuojavaikutukset, käyttöoikeudet, hinnat ja mahdolliset webhook-suojaukset.

## Paikallinen käynnistys

Tarvitset Node.js 20+:n ja Firebase-projektin.

1. Kopioi `frontend/.env.example` tiedostoksi `frontend/.env`.
2. Täytä Firebase Web Appin arvot, kaupan nimi, ylläpitäjän sähköpostiosoite ja yhteyssähköposti.
3. Vaihda `.firebaserc`-tiedostoon oman Firebase-projektisi tunnus.
4. Aseta sama ylläpitäjän sähköposti myös `firestore.rules`-tiedostoon.
5. Ota Firebase Consolessa käyttöön Firestore Database ja Google-kirjautuminen. Lisää kehityspalvelimen verkkotunnus Authenticationin hyväksyttyihin verkkotunnuksiin.
6. Asenna riippuvuudet ja käynnistä Vite projektin juuresta:

   ```sh
   npm install
   npm install --prefix backend/functions
   npm run dev
   ```

Tuotteiden hallinta käyttää Firestorea. Ylläpitäjä voi lisätä tuotteen, hinnan, kuvauksen ja HTTPS-kuvaosoitteen Hallinta-sivulta. Tuote näkyy julkisessa kaupassa, kun `Näytä kaupassa` on valittuna.

## Stripe-testitila ja Functions

Stripe-avaimet ovat palvelimen salaisuuksia. Älä lisää niitä `frontend/.env`-tiedostoon tai mihinkään `VITE_`-alkuiseen asetukseen.

1. Luo `backend/functions/.env.<firebase-project-id>` tiedoston `backend/functions/.env.example` pohjalta. Aseta `PUBLIC_SITE_URL` kaupan HTTPS-osoitteeksi ja `SHIPPING_FEE_CENTS` toimituskuluksi sentteinä (`490` = 4,90 €).
2. Aseta Stripe-testisalaisuudet Secret Manageriin:

   ```sh
   firebase functions:secrets:set STRIPE_SECRET_KEY
   firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
   ```

3. Määritä Stripe-testitilaan webhook, joka osoittaa julkaistuun `stripeWebhook`-funktioon. Kuuntele `checkout.session.completed`-tapahtumaa.
4. Julkaise sivusto ja taustatoiminnot projektin juuresta:

   ```sh
   npm run build
   firebase deploy
   ```

Stripe Checkout hakee hinnat Firestoresta palvelinpuolella. Maksettu tilaus tallennetaan Firestoreen vain Stripen allekirjoitetun webhookin jälkeen. Jos ostaja on kirjautunut sisään kassalle siirtyessään, tilaus näkyy hänen asiakastilillään. Vierastilaus ei liity asiakastiliin. Palautuspyynnön lähetys vaatii kirjautumisen ja kyseisen tilin tilauksen.

## Ennen oikeaa julkaisua

Tämä on toiminnallinen lähtöpohja, ei valmis verkkokauppa tai lakineuvonta. Ehtosivut ovat paikkamerkkejä: korvaa ne oman yrityksesi tiedoilla ja tarkistetuilla ehdoilla. Testaa Firebase-oikeudet, Google-kirjautuminen ja Stripe-testitila ennen oikeita maksuja. Lisää tarvittaessa varastosaldot, ilmoitukset, toimitustavat, veroasetukset, tilausvahvistukset, varmuuskopiot ja tietosuojavelvoitteet. Vierastilausten palautuspolku pitää toteuttaa erikseen ennen tuotantokäyttöä.
