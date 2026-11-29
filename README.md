# Agora — Relógio e Agenda

App web mobile-first que usa o **relógio do seu aparelho** e organiza a **agenda do dia**, com sincronização via arquivo `.ics` (Google Agenda, Apple Calendário e outros).

## O que faz

- Relógio analógico + digital ao vivo, no fuso do celular
- Agenda da semana com criar, editar e apagar compromissos
- Importar `.ics` exportado da agenda do celular
- Exportar `.ics` para abrir de volta no app de calendário
- Dados salvos localmente no navegador (`localStorage`)

## Como rodar

```bash
npm install
npm run dev -- --port 3847
```

Abra [http://localhost:3847](http://localhost:3847).

## Como conectar a agenda do celular

1. No celular, exporte ou compartilhe um calendário como arquivo `.ics`
2. No Agora, toque em **Importar .ics da agenda**
3. Para devolver eventos ao celular, use **Exportar para o celular** e abra o arquivo no app de calendário

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui.
