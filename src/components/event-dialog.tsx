"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AgendaEvent,
  createId,
  parseLocalInput,
  toLocalInput,
} from "@/lib/events";

type EventDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: AgendaEvent | null;
  defaultDay: Date;
  onSave: (event: AgendaEvent) => void;
};

function defaultStartEnd(day: Date) {
  const start = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    10,
    0,
    0,
    0,
  );
  const end = new Date(start.getTime() + 60 * 60_000);
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

export function EventDialog({
  open,
  onOpenChange,
  initial,
  defaultDay,
  onSave,
}: EventDialogProps) {
  const defaults = defaultStartEnd(defaultDay);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [start, setStart] = useState(defaults.start);
  const [end, setEnd] = useState(defaults.end);
  const [error, setError] = useState<string | null>(null);
  const wasOpen = useRef(false);

  // Reset fields only when the dialog opens — never while typing.
  // (defaultDay used to change every clock tick and wiped the form.)
  useEffect(() => {
    const justOpened = open && !wasOpen.current;
    wasOpen.current = open;
    if (!open || !justOpened) return;

    if (initial) {
      setTitle(initial.title);
      setNotes(initial.notes);
      setStart(initial.start);
      setEnd(initial.end);
    } else {
      const next = defaultStartEnd(defaultDay);
      setTitle("");
      setNotes("");
      setStart(next.start);
      setEnd(next.end);
    }
    setError(null);
    // intentionally ignore defaultDay/initial while open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function handleSave() {
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Dê um nome ao compromisso.");
      return;
    }
    if (parseLocalInput(end).getTime() < parseLocalInput(start).getTime()) {
      setError("O horário de término precisa ser depois do início.");
      return;
    }

    onSave({
      id: initial?.id ?? createId(),
      title: trimmed,
      notes: notes.trim(),
      start,
      end,
      allDay: false,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-[color:var(--ink-soft)]/15 bg-[color:var(--panel)] text-[color:var(--ink)] sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-[family-name:var(--font-display)] text-2xl">
            {initial ? "Editar compromisso" : "Novo compromisso"}
          </DialogTitle>
          <DialogDescription className="text-[color:var(--ink-muted)]">
            Os horários usam o relógio e o fuso deste dispositivo (PC ou
            celular).
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="title">Título</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Consulta, academia, call"
              className="bg-white/70"
              autoComplete="off"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="start">Início</Label>
              <Input
                id="start"
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="bg-white/70"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="end">Fim</Label>
              <Input
                id="end"
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="bg-white/70"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="notes">Notas</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes opcionais"
              className="min-h-20 bg-white/70"
            />
          </div>
          {error ? (
            <p className="text-sm text-[color:var(--mark-deep)]" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            className="bg-[color:var(--mark-deep)] text-white hover:bg-[color:var(--mark-deep)]/90"
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
