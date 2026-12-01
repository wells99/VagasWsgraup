"use client";

import { TRACK_LABELS, TRACKS, type Track } from "@/lib/domain";

export function TrackChoices({ value, onChange, disabled = false }: { value: Track; onChange: (track: Track) => void; disabled?: boolean }) {
  return <fieldset className="mb-4">
    <legend className="mb-2 text-sm font-semibold text-muted">Escolha a grade</legend>
    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">{TRACKS.map((track) => <label key={track} className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm ${value === track ? "border-green bg-[#e0efcf] text-green" : "border-line bg-white text-muted"}`}>
      <input type="radio" name="shortcut-track" value={track} checked={value === track} onChange={() => onChange(track)} disabled={disabled} className="size-4 shrink-0 accent-green" />
      <span className="min-w-0 break-words">{TRACK_LABELS[track]}</span>
    </label>)}</div>
  </fieldset>;
}
