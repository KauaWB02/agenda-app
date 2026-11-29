"use client";

import { useEffect, useRef } from "react";
import { CloudDownload, LogIn, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GoogleAccountStatus } from "@/hooks/use-google-account";

type GoogleSyncProps = {
  status: GoogleAccountStatus | null;
  busy: boolean;
  syncing: boolean;
  onSync: () => void;
  onDisconnect: () => void;
  onToast: (message: string) => void;
  onConnected: () => void;
  compact?: boolean;
};

export function GoogleLoginButton({
  status,
  className,
}: {
  status: GoogleAccountStatus | null;
  className?: string;
}) {
  if (!status) return null;

  if (!status.configured) {
    return (
      <p className="text-sm text-[color:var(--ink-muted)]">
        Login Google disponível após configurar a conta no app publicado.
      </p>
    );
  }

  if (status.connected) {
    return (
      <div className="flex items-center justify-center gap-2 text-sm text-[color:var(--ink-muted)]">
        {status.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={status.picture}
            alt=""
            className="size-7 rounded-full"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <span>
          Logado
          {status.name || status.email
            ? ` · ${status.name || status.email}`
            : ""}
        </span>
      </div>
    );
  }

  return (
    <Button
      type="button"
      asChild
      className={
        className ??
        "bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
      }
    >
      <a href="/api/google/auth">
        <LogIn className="size-4" />
        Entrar com Google
      </a>
    </Button>
  );
}

export function GoogleSync({
  status,
  busy,
  syncing,
  onSync,
  onDisconnect,
  onToast,
  onConnected,
  compact = false,
}: GoogleSyncProps) {
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const google = params.get("google");
    if (google === "connected") {
      handledRef.current = true;
      onToast("Login Google ok — sincronizando agenda e horários…");
      window.history.replaceState({}, "", "/");
      onConnected();
    } else if (google === "error") {
      handledRef.current = true;
      onToast(params.get("message") || "Falha no login Google");
      window.history.replaceState({}, "", "/");
    }
  }, [onConnected, onToast]);

  if (!status) {
    return (
      <div className="rounded-2xl bg-white/45 px-4 py-3 text-sm text-[color:var(--ink-muted)]">
        Verificando login Google…
      </div>
    );
  }

  if (!status.configured) {
    return (
      <div className="rounded-2xl border border-dashed border-[color:var(--ink-soft)]/30 bg-white/45 px-4 py-4 text-sm text-[color:var(--ink-muted)]">
        <p className="font-medium text-[color:var(--ink)]">
          Entrar com Google + vincular agenda
        </p>
        <p className="mt-1">
          No celular, o login Google liga sua Agenda e os horários que você
          criar no Agora. Configure os Secrets do app e publique para testar
          de verdade; até lá o relógio local e o .ics continuam funcionando.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white/55 px-4 py-4">
      <p className="font-medium text-[color:var(--ink)]">Conta Google</p>
      <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
        {status.connected
          ? "Agenda e horários sincronizam com o Google Agenda do celular (e aparecem no relógio/lembretes do aparelho)."
          : "Entre com Google para vincular a agenda e os horários do celular."}
      </p>

      {!compact ? (
        <div className="mt-3">
          <GoogleLoginButton status={status} />
        </div>
      ) : null}

      {status.connected ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
          >
            <CloudDownload className="size-4" />
            {syncing ? "Sincronizando…" : "Sincronizar agenda agora"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onDisconnect}
          >
            <Unplug className="size-4" />
            Sair
          </Button>
        </div>
      ) : null}
    </div>
  );
}
