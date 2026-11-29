"use client";

import { Bell, BellOff, BellRing, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgendaEvent } from "@/lib/events";
import { formatTimeRange } from "@/lib/events";
import type { AlarmPermission } from "@/lib/alarm";
import type { ActiveAlarm } from "@/hooks/use-event-alarms";

type AlarmControlsProps = {
  enabled: boolean;
  permission: AlarmPermission;
  audioReady: boolean;
  onEnable: () => void;
  onToggle: (enabled: boolean) => void;
  onTestSound: () => void;
};

export function AlarmControls({
  enabled,
  permission,
  audioReady,
  onEnable,
  onToggle,
  onTestSound,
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
            Som de alarme
          </p>
          <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
            Se o <span className="font-medium">banner aparece na Agenda do
            celular sem som</span>, o lembrete chegou — quem controla o áudio
            é o telefone, não o Agora. A API do Google não envia MP3/alarme.
          </p>
          <p className="mt-2 text-sm font-medium text-[color:var(--ink)]">
            Caminho mais fácil (quando o banner aparecer)
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-[color:var(--ink-soft)]">
            <li>Segure o banner da Agenda alguns segundos</li>
            <li>Toque em Configurações / Ajustes / Personalizar</li>
            <li>Ative Som (e desative Silencioso, se existir)</li>
          </ol>
          <p className="mt-2 text-sm font-medium text-[color:var(--ink)]">
            Pelo app Google Agenda
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-[color:var(--ink-soft)]">
            <li>Abra o app Google Agenda</li>
            <li>Foto do perfil (canto) → Configurações</li>
            <li>Geral → “Notificar neste dispositivo” (ligado)</li>
            <li>Ou abra um evento → Lembrete → aviso na hora</li>
          </ol>
          <p className="mt-2 text-sm font-medium text-[color:var(--ink)]">
            iPhone
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-[color:var(--ink-soft)]">
            <li>Ajustes → Notificações → Calendar ou Google Calendar</li>
            <li>Permitir notificações + Sons</li>
            <li>Tire o silencioso lateral e desative Foco para testar</li>
          </ol>
          <p className="mt-2 text-sm text-[color:var(--ink-muted)]">
            Compromissos criados no Agora (logado) vão com lembrete 30 min, 10
            min e na hora. Regrave o evento depois de atualizar o app se o
            antigo não tinha lembrete.
          </p>
          <p className="mt-2 text-sm text-[color:var(--ink-muted)]">
            Som <span className="font-medium">dentro do site</span> (aba
            aberta): use Ativar alertas + Testar som.
          </p>

          {blocked ? (
            <p className="mt-2 text-sm text-[color:var(--mark-deep)]">
              {permission === "unsupported"
                ? "Notificações indisponíveis. O som ainda pode tocar com o app aberto."
                : "Notificações bloqueadas. O som ainda pode tocar com o app aberto."}
            </p>
          ) : null}

          {enabled && !audioReady ? (
            <p className="mt-2 text-sm text-[color:var(--mark-deep)]">
              Som ainda não liberado neste aparelho. Toque em{" "}
              <span className="font-medium">Testar som</span>.
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            {!enabled ? (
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
            <Button type="button" variant="outline" onClick={onTestSound}>
              <Volume2 className="size-4" />
              Testar som
            </Button>
            {enabled && audioReady ? (
              <span className="self-center text-sm text-[color:var(--mark-deep)]">
                Som liberado neste celular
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
        <BellRing className="mt-0.5 size-5 shrink-0 animate-pulse text-[color:var(--mark)]" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
            Alarme tocando
          </p>
          <p className="truncate text-lg font-semibold">{event.title}</p>
          <p className="text-sm text-white/80">{formatTimeRange(event)}</p>
          <Button
            type="button"
            className="mt-3 w-full bg-[color:var(--mark)] text-[color:var(--ink)] hover:bg-[color:var(--mark)]/90"
            onClick={onDismiss}
          >
            Parar alarme
          </Button>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-white hover:bg-white/10 hover:text-white"
          aria-label="Parar alarme"
          onClick={onDismiss}
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
