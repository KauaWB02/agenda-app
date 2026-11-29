# agenda-app (Agora)

App Next.js com **relógio do aparelho**, **agenda** e **API Google** (login + sync da Google Agenda).

A API já está neste projeto, nas rotas:

- `GET /api/google/auth` — inicia login Google
- `GET /api/google/callback` — retorno do OAuth
- `GET /api/google/status` — status da conexão
- `POST /api/google/sync` — puxa eventos da agenda
- `POST /api/google/events` — cria/atualiza evento no Google
- `DELETE /api/google/events?id=` — apaga no Google
- `POST /api/google/disconnect` — sai da conta

## Rodar local

```bash
npm install
cp .env.example .env.local
# preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET
npm run dev
```

Abra [http://localhost:3847](http://localhost:3847).

## Subir no Render

1. No [Render](https://render.com): **New → Web Service**
2. Conecte o repo `KauaWB02/agenda-app`
3. Render detecta o `render.yaml`, ou use:
   - **Build:** `npm install && npm run build`
   - **Start:** `npm run start`
4. Em **Environment**, adicione:

| Variável | Valor |
|---|---|
| `GOOGLE_CLIENT_ID` | do Google Cloud |
| `GOOGLE_CLIENT_SECRET` | do Google Cloud |
| `GOOGLE_REDIRECT_ORIGIN` | `https://SEU-SERVICO.onrender.com` |

5. No [Google Cloud Console](https://console.cloud.google.com/):
   - Ative **Google Calendar API**
   - Crie OAuth Client (tipo **Web**)
   - Authorized redirect URI:  
     `https://SEU-SERVICO.onrender.com/api/google/callback`

**Importante:** não coloque Client ID/Secret no código nem no Git — só nas variáveis do Render.

## Stack

Next.js, TypeScript, Tailwind CSS, shadcn/ui.
