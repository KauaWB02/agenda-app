# Agora — Relógio e Agenda

App web mobile-first que usa o **relógio do dispositivo** (PC ou celular) e organiza a **agenda do dia**, com sincronização via arquivo `.ics` (Google Agenda, Outlook, Apple Calendário e outros).

## O que faz

- Relógio analógico + digital ao vivo, no fuso do PC ou do celular
- Agenda da semana com criar, editar e apagar compromissos
- Importar `.ics` exportado da agenda do PC ou do celular
- Exportar `.ics` para abrir de volta no calendário do dispositivo
- Dados salvos localmente no navegador (`localStorage`)

## Como rodar

```bash
npm install
npm run dev -- --port 3847
```

Abra [http://localhost:3847](http://localhost:3847).

## Como conectar a agenda (PC ou celular)

1. Exporte o calendário como `.ics` (Google Agenda, Outlook, Apple Calendário, etc.)
2. No Agora, use **Importar .ics**
3. Para devolver eventos, use **Exportar .ics** e abra o arquivo no calendário do PC ou do celular

O relógio não precisa de configuração: ele lê o horário do sistema onde o navegador está aberto.

## Stack

Next.js, TypeScript, Tailwind CSS e shadcn/ui.
