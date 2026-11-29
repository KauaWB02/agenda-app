"use client";

import { useEffect, useState } from "react";
import { CloudDownload, Link2, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgendaEvent } from "@/lib/events";

type Status = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  mode: string;
};

type GoogleSyncProps = {
  onImport: (events: AgendaEvent[], source: string) => void;
  onToast: (message: string) => void;
};

export function GoogleSync({ onImport, onToast }: GoogleSyncProps) {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  async function refreshStatus() {
    try {
      const res = await fetch("/api/google/status");
      const data = (await res.json()) as Status;
      setStatus(data);
    } catch {
      setStatus({
        configured: false,
        connected: false,
        email: null,
        mode: "ics-only",
      });
    }
  }

  useEffect(() => {
    void refreshStatus();

    const params = new URLSearchParams(window.location.search);
    const google = params.get("google");
    if (google === "connected") {
      onToast("Google Agenda conectado");
      window.history.replaceState({}, "", "/");
      void refreshStatus();
    } else if (google === "error") {
      onToast(params.get("message") || "Falha ao conectar Google Agenda");
      window.history.replaceState({}, "", "/");
    }
  }, [onToast]);

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/google/sync", { method: "POST" });
      const data = (await res.json()) as {
        error?: string;
        events?: AgendaEvent[];
      };
      if (!res.ok) {
        onToast(data.error || "Não foi possível sincronizar");
        return;
      }
      onImport(data.events ?? [], "Google Agenda");
      await refreshStatus();
    } catch {
      onToast("Falha de rede ao sincronizar");
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    setLoading(true);
    try {
      await fetch("/api/google/disconnect", { method: "POST" });
      onToast("Google Agenda desconectado");
      await refreshStatus();
    } finally {
      setLoading(false);
    }
  }

  if (!status) {
    return (
      <div className="rounded-2xl bg-white/45 px-4 py-3 text-sm text-[color:var(--ink-muted)]">
        Verificando conexão com Google Agenda…
      </div>
    );
  }

  if (!status.configured) {
    return (
      <div className="rounded-2xl border border-dashed border-[color:var(--ink-soft)]/30 bg-white/45 px-4 py-4 text-sm text-[color:var(--ink-muted)]">
        <p className="font-medium text-[color:var(--ink)]">
          Sync automático com Google Agenda
        </p>
        <p className="mt-1">
          Para ligar no desktop, adicione os Secrets{" "}
          <span className="font-medium">GOOGLE_CLIENT_ID</span> e{" "}
          <span className="font-medium">GOOGLE_CLIENT_SECRET</span> no app
          publicado (Google Cloud → OAuth). Enquanto isso, use o arquivo
          .ics.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white/55 px-4 py-4">
      <p className="font-medium text-[color:var(--ink)]">Google Agenda</p>
      <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
        {status.connected
          ? `Conectado${status.email ? ` como ${status.email}` : ""}. Puxe os
            próximos dias para o Agora.`
          : "Conecte a mesma conta Google usada no calendário do seu PC."}
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {status.connected ? (
          <>
            <Button
              type="button"
              onClick={() => void handleSync()}
              disabled={syncing}
              className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
            >
              <CloudDownload className="size-4" />
              {syncing ? "Sincronizando…" : "Sincronizar agora"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => void handleDisconnect()}
            >
              <Unplug className="size-4" />
              Desconectar
            </Button>
          </>
        ) : (
          <Button
            type="button"
            asChild
            className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
          >
            <a href="/api/google/auth">
              <Link2 className="size-4" />
              Conectar Google Agenda
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
