# Agora — Relógio e Agenda

App web que usa o **relógio do dispositivo** (PC ou celular) e organiza a **agenda**, com sincronização por **Google Agenda** (quando configurado) ou arquivo `.ics`.

## O que faz

- Relógio analógico + digital ao vivo (horário do PC/celular)
- Agenda da semana com criar, editar e apagar compromissos
- **Entrar com Google** (login) e sincronizar agenda nos dois sentidos
- Horários criados no Agora vão para o Google Agenda do celular
- Importar / exportar `.ics` (Google, Outlook, Apple)
- Dados locais no navegador (`localStorage`)

## Limite importante no desktop

O navegador **não lê** o app nativo “Calendário” do Windows ou do Mac.  
No PC, a sincronização real é pela **conta** por trás desse app (normalmente Google ou Outlook).

O relógio **já sincroniza sozinho** com o sistema onde o app está aberto.

## Como rodar

```bash
npm install
npm run dev
```

Abra [http://localhost:3847](http://localhost:3847).

## Google Agenda (sync automático)

Secrets do app:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Opcional:

- `GOOGLE_REDIRECT_URI` — se precisar fixar a URL de callback
- `GOOGLE_REDIRECT_ORIGIN` — origem pública do app

No Google Cloud Console, crie um OAuth Client (tipo Web) e adicione o redirect:

`https://SEU-APP/api/google/callback`

(e `http://localhost:3847/api/google/callback` para desenvolvimento)

Sem esses secrets, o app continua funcionando com `.ics` e eventos locais.

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui.
