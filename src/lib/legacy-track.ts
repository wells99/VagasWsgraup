// O nome anterior só permanece na fronteira de compatibilidade de dados salvos.
const previousTrack = "tecnico";
export function canonicalTrack(value: unknown): unknown {
  return value === previousTrack ? "presencial" : value;
}
export function storedTrackKeys(track: string) {
  return track === "presencial" ? [track, previousTrack] : [track];
}
export function canonicalNotes(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const notes = { ...value } as Record<string, unknown>;
  if (previousTrack in notes) {
    if ("presencial" in notes && notes.presencial !== notes[previousTrack]) {
      throw new Error("Há duas observações diferentes para a grade presencial. Confira os registros antes de unificá-los.");
    }
    notes.presencial ??= notes[previousTrack];
    delete notes[previousTrack];
  }
  return notes;
}
