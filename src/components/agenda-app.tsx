"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarPlus,
  Download,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { AlarmBanner, AlarmControls } from "@/components/alarm-banner";
import { LiveClock } from "@/components/live-clock";
import { EventDialog } from "@/components/event-dialog";
import { GoogleLoginButton, GoogleSync } from "@/components/google-sync";
import { Button } from "@/components/ui/button";
import { useAgenda } from "@/hooks/use-agenda";
import { useDeviceClock } from "@/hooks/use-device-clock";
import { useEventAlarms } from "@/hooks/use-event-alarms";
import { useGoogleAccount } from "@/hooks/use-google-account";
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
  const google = useGoogleAccount(agenda.setToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AgendaEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alarmsEnabled, setAlarmsEnabled] = useState(false);

  useEffect(() => {
    try {
      setAlarmsEnabled(window.localStorage.getItem("agora-alarms-on") === "1");
    } catch {
      setAlarmsEnabled(false);
    }
  }, []);

  function setAlarmsOn(next: boolean) {
    setAlarmsEnabled(next);
    try {
      window.localStorage.setItem("agora-alarms-on", next ? "1" : "0");
    } catch {
      // ignore
    }
  }

  const alarms = useEventAlarms({
    events: agenda.events,
    now: clock.now,
    ready: clock.ready && agenda.ready,
    enabled: alarmsEnabled,
  });

  const today = clock.now;
  // Calendar day must stay stable while the clock ticks every 250ms
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const todayDate = useMemo(() => {
    const [y, m, d] = todayKey.split("-").map(Number);
    return new Date(y, m, d, 12, 0, 0, 0);
  }, [todayKey]);
  const activeDay = selectedDay ?? todayDate;
  const connected = Boolean(google.status?.connected);

  const weekDays = useMemo(() => {
    const start = new Date(todayDate);
    start.setHours(12, 0, 0, 0);
    const weekday = (start.getDay() + 6) % 7; // Monday-first
    start.setDate(start.getDate() - weekday);
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [todayDate]);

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

  const syncFromGoogle = useCallback(async () => {
    setSyncing(true);
    try {
      await google.refresh();
      const events = await google.pullEvents();
      agenda.importEvents(events, "Google Agenda");
    } catch (error) {
      agenda.setToast(
        error instanceof Error ? error.message : "Falha ao sincronizar",
      );
    } finally {
      setSyncing(false);
    }
  }, [agenda, google]);

  const handleConnected = useCallback(() => {
    void (async () => {
      await google.refresh();
      await syncFromGoogle();
    })();
  }, [google, syncFromGoogle]);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(event: AgendaEvent) {
    setEditing(event);
    setDialogOpen(true);
  }

  async function handleSave(event: AgendaEvent) {
    if (!connected) {
      agenda.upsert(event);
      return;
    }

    setSaving(true);
    try {
      const saved = await google.pushEvent(event, clock.timeZone || "UTC");
      if (event.id !== saved.id) {
        agenda.replaceId(event.id, saved);
      } else {
        agenda.upsert(saved, { silent: true });
      }
      agenda.setToast("Salvo no Agora e no Google Agenda");
    } catch (error) {
      agenda.upsert(event, { silent: true });
      agenda.setToast(
        error instanceof Error
          ? `${error.message} — salvo só neste aparelho`
          : "Salvo só neste aparelho",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(id: string) {
    if (connected) {
      try {
        await google.deleteRemote(id);
        agenda.remove(id, { message: "Removido do Agora e do Google" });
        return;
      } catch (error) {
        agenda.remove(id, {
          message:
            error instanceof Error
              ? `${error.message} — removido só aqui`
              : "Não apagou no Google; removido só aqui",
        });
        return;
      }
    }
    agenda.remove(id);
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

      <AlarmBanner alarm={alarms.active} onDismiss={alarms.dismiss} />

      <main className="relative mx-auto flex w-full max-w-5xl flex-col px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <header className="hero-enter mb-10 flex flex-col items-center text-center sm:mb-14">
          <p className="mb-3 font-[family-name:var(--font-display)] text-5xl leading-none tracking-tight text-[color:var(--ink)] sm:text-6xl md:text-7xl">
            Agora
          </p>
          <h1 className="max-w-md text-balance text-lg text-[color:var(--ink-muted)] sm:text-xl">
            Login Google, agenda e relógio do celular — vinculados.
          </h1>
          <div className="mt-8 w-full">
            <LiveClock now={clock.now} ready={clock.ready} />
          </div>
          <p className="mt-4 text-sm text-[color:var(--ink-soft)]">
            {clock.ready
              ? `${clock.timeZone} · ${clock.offsetLabel}`
              : "Sincronizando com o relógio deste dispositivo…"}
          </p>

          <div className="mt-5 flex flex-col items-center gap-2">
            <GoogleLoginButton status={google.status} />
            {connected ? (
              <p className="max-w-sm text-sm text-[color:var(--ink-muted)]">
                Compromissos que você criar aqui vão para o Google Agenda e
                aparecem nos lembretes/relógio do celular.
              </p>
            ) : null}
          </div>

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
                {saving ? " · salvando…" : ""}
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
                      isToday && !isSelected
                        ? "ring-1 ring-[color:var(--mark)]"
                        : "",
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
                  {connected
                    ? "Crie um compromisso — ele vai para o Google Agenda do celular."
                    : "Entre com Google ou adicione um compromisso local."}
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
                        {event.id.startsWith("google-") ? (
                          <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[0.65rem] font-medium text-[color:var(--ink-soft)]">
                            Google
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
                        onClick={() => void handleRemove(event.id)}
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

        <section className="sync-enter mx-auto mt-12 w-full max-w-2xl space-y-5">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[color:var(--ink)]">
              Conta, agenda e relógio
            </h2>
            <p className="mt-1 max-w-xl text-sm text-[color:var(--ink-muted)]">
              O relógio já segue este aparelho. Com login Google, a agenda e os
              horários que você marcar no Agora sincronizam com o Google Agenda
              — e o celular mostra nos lembretes/calendário.
            </p>
          </div>

          <GoogleSync
            status={google.status}
            busy={google.busy}
            syncing={syncing}
            onSync={() => void syncFromGoogle()}
            onDisconnect={() => void google.disconnect()}
            onToast={agenda.setToast}
            onConnected={handleConnected}
            compact
          />

          <AlarmControls
            enabled={alarmsEnabled}
            permission={alarms.permission}
            onEnable={() => {
              void (async () => {
                const perm = await alarms.enableAlarms();
                setAlarmsOn(true);
                agenda.setToast(
                  perm === "granted"
                    ? "Alertas ativados — alarme vai tocar na hora"
                    : perm === "denied"
                      ? "Som de alarme ativo com o app aberto"
                      : "Som de alarme ativado",
                );
              })();
            }}
            onToggle={setAlarmsOn}
            onTestSound={() => {
              void alarms.testSound();
              agenda.setToast("Tocando alarme de teste…");
            }}
          />

          <div>
            <p className="font-medium text-[color:var(--ink)]">
              Ou sincronize por arquivo .ics
            </p>
            <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
              Alternativa sem login, para Google, Outlook ou Apple.
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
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
          </div>
        </section>
      </main>

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        defaultDay={activeDay}
        onSave={(event) => {
          void handleSave(event);
        }}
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
