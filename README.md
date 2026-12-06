# Trakko

Web app in italiano per tracciare le spedizioni: incolli il codice, Trakko riconosce il corriere in automatico (tramite [17TRACK](https://www.17track.net)) e mostra stato, percorso, data di arrivo prevista e la timeline completa degli eventi. I pacchi tracciati restano nella raccolta "I miei pacchi".

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- API 17TRACK v2.4 e API DeepL Free, chiamate **solo lato server**
- Nessun database: raccolta, impostazioni e cache delle traduzioni vivono nel `localStorage` del browser
- Test con Vitest (`npm test`)

## Setup locale

```bash
npm install
cp .env.example .env.local   # poi inserisci le tue chiavi
npm run dev
```

Apri http://localhost:3000.

## Variabili d'ambiente

| Nome | Obbligatoria | Descrizione |
| --- | --- | --- |
| `SEC_KEY_17TRACK` | Sì | Security key dell'API 17TRACK (dashboard 17TRACK → Settings → Security). |
| `DEEPL_API_KEY` | No | Chiave dell'API DeepL. Le chiavi dei piani gratuiti finiscono con `:fx` e usano `api-free.deepl.com`; le altre usano `api.deepl.com`. Senza chiave l'app funziona lo stesso e mostra il testo originale con la nota "Traduzione non disponibile". |

Entrambe sono usate solo dal server: mai esposte al browser, mai scritte nei log. I file `.env*` sono nel `.gitignore` (tranne `.env.example`, che è vuoto). Non committare mai le chiavi.

## Funzioni

### I miei pacchi

- Ogni codice tracciato con successo entra nella raccolta, con nome personalizzabile (max 40 caratteri), corriere, stato, ultimo evento, arrivo previsto, data di aggiunta e dell'ultimo aggiornamento.
- Le card sono ordinate per ultimo evento del corriere. Tap = dettaglio con la timeline (indirizzo `/?pacco=CODICE`, quindi il tasto "indietro" funziona).
- Azioni: rinomina, archivia, elimina (con conferma nella card, senza finestre del browser).
- **Aggiorna tutti** e aggiornamento automatico all'apertura (o al ritorno sulla pagina) se l'ultimo ha più di 10 minuti. I pacchi archiviati non vengono aggiornati.
- La vecchia cronologia "Ricerche recenti" (`trakko-history`) viene migrata al primo avvio e poi rimossa.

### Archivio

- Quando un pacco passa a "Consegnato" finisce da solo negli **Archiviati**, con la data di consegna, e compare un avviso in basso.
- Dagli archiviati si può ripristinare o eliminare un pacco, oppure svuotare tutto l'archivio.
- Un pacco ripristinato a mano non viene archiviato di nuovo.

### Impostazioni (icona ingranaggio)

- **Lingua del tracciamento**: Italiano / English. Lo stato del pacco è tradotto in locale; le descrizioni degli eventi passano da DeepL.
- **Tema**: Chiaro / Scuro / Automatico (segue il sistema).
- Nel dettaglio, l'interruttore **Mostra testo originale** mostra le descrizioni come le ha scritte il corriere.

### Arrivo previsto

Mostrato in evidenza nel dettaglio ("martedì 8 dicembre" oppure "tra l'8 e il 10 dicembre") e in breve sulle card. Compare **solo** se 17TRACK fornisce `estimated_delivery_date`: nessuna stima calcolata da Trakko.

## Come funziona

### `POST /api/track`

| `mode` | Corpo | Cosa fa | Quota 17TRACK |
| --- | --- | --- | --- |
| `start` | `{ number }` | `/register` (rilevamento automatico del corriere) + `/gettrackinfo`. Se il codice è già registrato (errore `-18019901`) salta la registrazione. | 1 registrazione per codice nuovo |
| `poll` | `{ number }` | Solo `/gettrackinfo`. Il client lo usa ogni 4 secondi (max 5 tentativi) finché 17TRACK non ha dati. | Nessuna |
| `refresh` | `{ numbers: [...] }` | Solo `/gettrackinfo` con **fino a 40 codici** in una richiesta (limite di 17TRACK v2.4). Non registra mai codici. Il client divide raccolte più grandi in blocchi da 40. | Nessuna |

### `POST /api/translate`

Corpo: `{ texts: string[], target: "it" | "en" }`. Risposta: `{ ok: true, translations: string[] }` nello stesso ordine.

- Massimo 50 testi per richiesta, 500 caratteri per testo, 8.000 caratteri in totale.
- I testi già nella lingua di destinazione (riconoscimento prudente italiano/inglese) e quelli senza lettere non vengono mandati a DeepL. I duplicati vengono inviati una volta sola.
- Una sola richiesta a DeepL (`/v2/translate`, lingua `IT` o `EN-GB`) per tutti i testi rimasti.
- Cache delle traduzioni in memoria sul server e in `localStorage` sul client (chiave: lingua + testo): ricaricare o aggiornare non riconsuma caratteri.
- Errori gestiti: chiave mancante, chiave non valida (403), quota esaurita (456), troppe richieste (429), rete. In tutti i casi l'app mostra il testo originale. Dopo un errore il client non riprova per 5 minuti.

## Quota e limiti

- Ogni **nuovo** codice consuma 1 registrazione della quota 17TRACK. Ricercare o aggiornare un codice già tracciato è gratis.
- Rate limit in memoria su `/api/track`: 30 richieste/minuto per IP; 5 nuove ricerche ogni 10 minuti per IP e 20 all'ora in totale; 6 refresh/minuto per IP e 60/minuto in totale.
- Rate limit su `/api/translate`: 20 richieste/minuto per IP, 20.000 caratteri/ora per IP, 100.000 caratteri/giorno in totale.
- DeepL non vende più il piano API Free (500.000 caratteri al mese): i nuovi account ricevono il piano API Developer, con **1.000.000 di caratteri in totale che non si rinnovano**. Per questo Trakko salta i testi già nella lingua giusta e tiene in cache ogni traduzione.
- Su Vercel i limiti e la cache del server sono per istanza: protezione di base, non un tetto garantito.

## Limiti noti su iOS (Safari)

- **Suggerimenti di compilazione automatica**: Safari ignora `autocomplete="off"` e decide in base a `id`, `name`, etichetta e testi vicini. Il campo usa nomi neutri (`trkField`), l'etichetta "Codice di tracciamento", `type="search"` e gli attributi che i password manager rispettano (`data-1p-ignore`, `data-lpignore`, `data-form-type="other"`). Riduce i suggerimenti, ma Safari può comunque cambiare comportamento tra una versione e l'altra.
- **Barra sopra la tastiera (↑ ↓ ✓)**: fa parte dell'interfaccia di iOS e una pagina web non può nasconderla. Le frecce restano disattivate perché quando la tastiera è aperta c'è un solo campo attivo (mentre rinomini un pacco, il campo del codice viene temporaneamente disattivato).

## Script

- `npm run dev` – sviluppo
- `npm run build` – build di produzione
- `npm run lint` – ESLint
- `npm test` – test (route `refresh` e `translate` con `fetch` simulato, raccolta, date)

## Liquid glass

Bottoni, tab, card e switch usano [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT), copiato in `src/components/liquid-glass/` così com'è: non modificare quei file, personalizza solo con props e classi `bg-*`/`text-*`. Dipende da `@ui-sdk/core` e `@ui-sdk/react`, bloccati alla stessa versione esatta (beta). La cartella è esclusa da ESLint. Senza WebGL2 i componenti mostrano il loro aspetto CSS.
