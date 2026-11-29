"use client";

import { Bell, BellOff, BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgendaEvent } from "@/lib/events";
import { formatTimeRange } from "@/lib/events";
import type { AlarmPermission } from "@/lib/alarm";
import type { ActiveAlarm } from "@/hooks/use-event-alarms";

type AlarmControlsProps = {
  enabled: boolean;
  permission: AlarmPermission;
  onEnable: () => void;
  onToggle: (enabled: boolean) => void;
};

export function AlarmControls({
  enabled,
  permission,
  onEnable,
  onToggle,
}: AlarmControlsProps) {
  const blocked = permission === "denied" || permission === "unsupported";

  return (
    <div className="rounded-2xl bg-white/55 px-4 py-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-[color:var(--mark)]/15 p-2 text-[color:var(--mark-deep)]">
          <BellRing className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-[color:var(--ink)]">
            Alerta no horário
          </p>
          <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
            Quando chegar a hora do compromisso, o app apita e mostra alerta.
            Com Google conectado, o celular também recebe lembrete da Agenda
            (na hora e 10 min antes).
          </p>

          {blocked ? (
            <p className="mt-2 text-sm text-[color:var(--mark-deep)]">
              {permission === "unsupported"
                ? "Este navegador não permite notificações. O som ainda pode tocar com o app aberto."
                : "Notificações bloqueadas. Libere nas configurações do navegador/celular para alertas na tela."}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            {!enabled || permission !== "granted" ? (
              <Button
                type="button"
                onClick={onEnable}
                className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
              >
                <Bell className="size-4" />
                Ativar alertas
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => onToggle(false)}
              >
                <BellOff className="size-4" />
                Pausar alertas
              </Button>
            )}
            {enabled && permission === "granted" ? (
              <span className="self-center text-sm text-[color:var(--mark-deep)]">
                Alertas ativos
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

type AlarmBannerProps = {
  alarm: ActiveAlarm | null;
  onDismiss: () => void;
};

export function AlarmBanner({ alarm, onDismiss }: AlarmBannerProps) {
  if (!alarm) return null;
  const event: AgendaEvent = alarm.event;

  return (
    <div
      className="fixed inset-x-3 top-3 z-[60] mx-auto max-w-lg animate-fade-up rounded-2xl border border-[color:var(--mark)]/30 bg-[color:var(--ink)] px-4 py-3 text-white shadow-xl sm:inset-x-auto"
      role="alertdialog"
      aria-live="assertive"
    >
      <div className="flex items-start gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-[color:var(--mark)]" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
            Horário do compromisso
          </p>
          <p className="truncate text-lg font-semibold">{event.title}</p>
          <p className="text-sm text-white/80">{formatTimeRange(event)}</p>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-white hover:bg-white/10 hover:text-white"
          aria-label="Dispensar alerta"
          onClick={onDismiss}
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
