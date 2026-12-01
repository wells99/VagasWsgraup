import type { Schedule } from "@/generated/prisma/client";
import { boardSchema, trackOf, type Board, type Slot } from "./domain";

export function scheduleRecord(slot: Slot) {
  const track = trackOf(slot);
  return {
    ...slot, track,
    identityKey: track === "tecnico" ? `tecnico:${slot.code!.toUpperCase()}` : `interativo:${slot.day}:${slot.start}:${slot.end}`,
    code: slot.code ?? null, shift: slot.shift ?? null,
    inauguralDate: slot.inauguralDate ?? null, openingDate: slot.openingDate ?? null
  };
}

export function databaseBoard(
  version: { schemaVersion: number; revision: number; updatedAt: Date | null },
  slots: Schedule[], notes: { track: string; content: string }[]
): Board {
  const byTrack = Object.fromEntries(notes.map((note) => [note.track, note.content]));
  // Não substitui observações ausentes por dados iniciais: um banco incompleto deve ser corrigido.
  return boardSchema.parse({
    schemaVersion: version.schemaVersion, revision: version.revision, updatedAt: version.updatedAt?.toISOString() ?? null,
    notes: { interativo: byTrack.interativo, tecnico: byTrack.tecnico },
    slots: slots.map(({ id, track, code, shift, inauguralDate, openingDate, day, start, end, capacity, available, active }) => ({
      id, track, day, start, end, capacity, available, active,
      ...(code !== null ? { code } : {}), ...(shift !== null ? { shift } : {}),
      ...(inauguralDate !== null ? { inauguralDate } : {}), ...(openingDate !== null ? { openingDate } : {})
    }))
  });
}
