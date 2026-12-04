# Trakko

Web app in italiano per tracciare le spedizioni: incolli il codice, Trakko riconosce il corriere in automatico (tramite [17TRACK](https://www.17track.net)) e mostra stato, percorso, consegna stimata e la timeline completa degli eventi.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- API 17TRACK v2.4, chiamata **solo lato server** dalla route `/api/track`
- Nessun database: la cronologia delle ricerche vive nel `localStorage` del browser

## Setup locale

```bash
npm install
cp .env.example .env.local   # poi inserisci la tua chiave
npm run dev
```

Apri http://localhost:3000.

## Variabili d'ambiente

| Nome | Obbligatoria | Descrizione |
| --- | --- | --- |
| `SEC_KEY_17TRACK` | Sì | Security key dell'API 17TRACK (dashboard 17TRACK → Settings → Security). Usata solo dal server, mai esposta al browser. |

I file `.env*` sono nel `.gitignore` (tranne `.env.example`, che è vuoto). Non committare mai la chiave.

## Come funziona

1. Il client invia il codice a `POST /api/track` con `mode: "start"`.
2. Il server registra il numero su 17TRACK (`/register`, rilevamento automatico del corriere). Se è già registrato (errore `-18019901`) salta la registrazione e **non consuma quota**.
3. Il server legge i dati con `/gettrackinfo` e li restituisce in un formato semplificato.
4. Se 17TRACK non ha ancora dati, il client riprova con `mode: "poll"` (solo lettura, nessuna registrazione) ogni 4 secondi, per un massimo di 5 tentativi.

## Quota e limiti

- Ogni **nuovo** codice consuma 1 registrazione della quota 17TRACK. Ricercare un codice già tracciato è gratis.
- La route ha un rate limit in memoria: 30 richieste/minuto per IP, 5 nuove ricerche ogni 10 minuti per IP, 20 nuove ricerche all'ora in totale. Su Vercel il limite è per istanza, quindi è una protezione di base, non un tetto garantito.

## Script

- `npm run dev` – sviluppo
- `npm run build` – build di produzione
- `npm run lint` – ESLint
