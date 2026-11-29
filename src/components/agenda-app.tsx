"use client";

import { useMemo, useRef, useState } from "react";
import {
  CalendarPlus,
  Download,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { LiveClock } from "@/components/live-clock";
import { EventDialog } from "@/components/event-dialog";
import { Button } from "@/components/ui/button";
import { useAgenda } from "@/hooks/use-agenda";
import { useDeviceClock } from "@/hooks/use-device-clock";
import {
  AgendaEvent,
  eventsForDay,
  eventsToIcs,
  formatTimeRange,
  parseLocalInput,
  sameDay,
} from "@/lib/events";

function dayLabel(date: Date): string {
  return date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function AgendaApp() {
  const clock = useDeviceClock();
  const agenda = useAgenda();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AgendaEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const today = clock.now;
  const activeDay = selectedDay ?? today;

  const weekDays = useMemo(() => {
    const start = new Date(today);
    start.setHours(12, 0, 0, 0);
    const weekday = (start.getDay() + 6) % 7; // Monday-first
    start.setDate(start.getDate() - weekday);
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [today]);

  const dayEvents = useMemo(
    () => eventsForDay(agenda.events, activeDay),
    [agenda.events, activeDay],
  );

  const nextUp = useMemo(() => {
    const upcoming = eventsForDay(agenda.events, today).find(
      (event) => parseLocalInput(event.end).getTime() >= today.getTime(),
    );
    return upcoming ?? null;
  }, [agenda.events, today]);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(event: AgendaEvent) {
    setEditing(event);
    setDialogOpen(true);
  }

  function handleExport() {
    const ics = eventsToIcs(agenda.events);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agora-agenda-${today.toISOString().slice(0, 10)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(file: File) {
    const text = await file.text();
    agenda.importIcs(text);
  }

  return (
    <div className="relative min-h-full overflow-x-hidden">
      <div className="atmosphere" aria-hidden />
      <div className="atmosphere-orb atmosphere-orb-a" aria-hidden />
      <div className="atmosphere-orb atmosphere-orb-b" aria-hidden />

      <main className="relative mx-auto flex w-full max-w-5xl flex-col px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <header className="hero-enter mb-10 flex flex-col items-center text-center sm:mb-14">
          <p className="mb-3 font-[family-name:var(--font-display)] text-5xl leading-none tracking-tight text-[color:var(--ink)] sm:text-6xl md:text-7xl">
            Agora
          </p>
          <h1 className="max-w-md text-balance text-lg text-[color:var(--ink-muted)] sm:text-xl">
            Relógio e agenda do celular ou do PC, juntos.
          </h1>
          <div className="mt-8 w-full">
            <LiveClock now={clock.now} ready={clock.ready} />
          </div>
          <p className="mt-4 text-sm text-[color:var(--ink-soft)]">
            {clock.ready
              ? `${clock.timeZone} · ${clock.offsetLabel}`
              : "Sincronizando com o relógio deste dispositivo…"}
          </p>
          {nextUp ? (
            <p className="mt-3 max-w-sm text-sm text-[color:var(--ink-muted)] animate-fade-up">
              Próximo:{" "}
              <span className="font-medium text-[color:var(--ink)]">
                {nextUp.title}
              </span>{" "}
              às{" "}
              {parseLocalInput(nextUp.start).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          ) : (
            <p className="mt-3 text-sm text-[color:var(--ink-soft)] animate-fade-up">
              Nenhum compromisso restante hoje.
            </p>
          )}
        </header>

        <section className="agenda-enter mx-auto w-full max-w-2xl">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-3xl text-[color:var(--ink)]">
                Agenda
              </h2>
              <p className="text-sm text-[color:var(--ink-muted)]">
                {capitalize(dayLabel(activeDay))}
              </p>
            </div>
            <Button
              type="button"
              onClick={openCreate}
              className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
            >
              <CalendarPlus className="size-4" />
              Novo
            </Button>
          </div>

          <div className="mb-6 grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekDays.map((day) => {
              const isSelected = sameDay(day, activeDay);
              const isToday = sameDay(day, today);
              const count = eventsForDay(agenda.events, day).length;
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={[
                    "flex flex-col items-center rounded-2xl px-1 py-2 text-center transition duration-200",
                    isSelected
                      ? "bg-[color:var(--mark-deep)] text-white shadow-md"
                      : "bg-white/45 text-[color:var(--ink)] hover:bg-white/70",
                  ].join(" ")}
                >
                  <span className="text-[0.65rem] uppercase tracking-wide opacity-80">
                    {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                  </span>
                  <span className="text-base font-semibold tabular-nums">
                    {day.getDate()}
                  </span>
                  <span
                    className={[
                      "mt-1 h-1.5 w-1.5 rounded-full",
                      count > 0
                        ? isSelected
                          ? "bg-white"
                          : "bg-[color:var(--mark)]"
                        : "bg-transparent",
                      isToday && !isSelected ? "ring-1 ring-[color:var(--mark)]" : "",
                    ].join(" ")}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>

          <div className="min-h-40 space-y-3">
            {!agenda.ready ? (
              <div className="rounded-2xl bg-white/50 px-4 py-8 text-center text-[color:var(--ink-muted)]">
                Carregando sua agenda…
              </div>
            ) : dayEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[color:var(--ink-soft)]/30 bg-white/40 px-4 py-10 text-center">
                <p className="font-medium text-[color:var(--ink)]">
                  Dia livre
                </p>
                <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
                  Adicione um compromisso ou importe a agenda do PC ou celular.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={openCreate}
                >
                  Criar compromisso
                </Button>
              </div>
            ) : (
              dayEvents.map((event, index) => {
                const ongoing =
                  sameDay(activeDay, today) &&
                  parseLocalInput(event.start).getTime() <= today.getTime() &&
                  parseLocalInput(event.end).getTime() >= today.getTime();

                return (
                  <article
                    key={event.id}
                    className="event-row group flex items-start justify-between gap-3 rounded-2xl bg-white/55 px-4 py-3 backdrop-blur-sm transition hover:bg-white/80"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium text-[color:var(--ink)]">
                          {event.title}
                        </p>
                        {ongoing ? (
                          <span className="rounded-md bg-[color:var(--mark)]/15 px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-[color:var(--mark-deep)]">
                            Agora
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-sm text-[color:var(--ink-muted)]">
                        {formatTimeRange(event)}
                      </p>
                      {event.notes ? (
                        <p className="mt-1 line-clamp-2 text-sm text-[color:var(--ink-soft)]">
                          {event.notes}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Editar"
                        onClick={() => openEdit(event)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Apagar"
                        onClick={() => agenda.remove(event.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        <section className="sync-enter mx-auto mt-12 w-full max-w-2xl">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[color:var(--ink)]">
            Celular e PC
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[color:var(--ink-muted)]">
            O relógio já segue o horário deste dispositivo (PC ou celular). A
            agenda sincroniza por arquivo{" "}
            <span className="font-medium">.ics</span> com Google Agenda,
            Outlook, Apple Calendário e outros.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="justify-start bg-white/50"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-4" />
              Importar .ics
            </Button>
            <Button
              type="button"
              variant="outline"
              className="justify-start bg-white/50"
              onClick={handleExport}
              disabled={agenda.events.length === 0}
            >
              <Download className="size-4" />
              Exportar .ics
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".ics,text/calendar"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = "";
              }}
            />
          </div>

          <div className="mt-5 grid gap-4 text-sm text-[color:var(--ink-soft)] sm:grid-cols-2">
            <div>
              <p className="font-medium text-[color:var(--ink-muted)]">
                No PC
              </p>
              <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">
                <li>
                  Google Agenda / Outlook / Calendário: exportar ou baixar
                  .ics
                </li>
                <li>Aqui: Importar .ics</li>
                <li>
                  Para devolver: Exportar .ics e abrir o arquivo no calendário
                  do PC
                </li>
              </ol>
            </div>
            <div>
              <p className="font-medium text-[color:var(--ink-muted)]">
                No celular
              </p>
              <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">
                <li>Agenda do aparelho → compartilhar / exportar .ics</li>
                <li>Aqui: Importar .ics</li>
                <li>
                  Para devolver: Exportar .ics e abrir no app de calendário
                </li>
              </ol>
            </div>
          </div>
        </section>
      </main>

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        defaultDay={activeDay}
        onSave={agenda.upsert}
      />

      {agenda.toast ? (
        <div
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[color:var(--ink)] px-4 py-2 text-sm text-white shadow-lg animate-fade-up"
          role="status"
        >
          {agenda.toast}
        </div>
      ) : null}
    </div>
  );
}
