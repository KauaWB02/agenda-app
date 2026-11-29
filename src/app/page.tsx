import { Suspense } from "react";
import { AgendaApp } from "@/components/agenda-app";

function LoadingShell() {
  return (
    <div className="relative flex min-h-full items-center justify-center px-5">
      <div className="atmosphere" aria-hidden />
      <p className="relative font-[family-name:var(--font-display)] text-4xl text-[color:var(--ink)]">
        Agora
      </p>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <AgendaApp />
    </Suspense>
  );
}
