import { z } from "zod";
import { initialSlots } from "./initial-slots";
import { technicalNotes, technicalSlots } from "./technical-seed";

export const ROLES = ["adm", "vendedor", "grade"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = { adm: "Adm", vendedor: "Vendedor", grade: "Grade" };
export const DAYS = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
export const TRACKS = ["interativo", "tecnico"] as const;
export type Track = (typeof TRACKS)[number];
export const TRACK_LABELS: Record<Track, string> = { interativo: "Profissionalizante / Interativo", tecnico: "Técnico" };
export function trackOf(slot: { track?: Track }): Track { return slot.track ?? "interativo"; }
const count = z.number().int().min(0).max(10000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe um horário válido.");
export const slotFields = z.object({
  track: z.enum(TRACKS).optional(), code: z.string().trim().min(1).max(30).optional(),
  shift: z.enum(["Manhã", "Tarde", "Noite", "Integral"]).optional(),
  inauguralDate: z.iso.date().optional(), openingDate: z.iso.date().optional(),
  day: z.number().int().min(0).max(6), start: time, end: time,
  capacity: count, available: count.nullable(), active: z.boolean()
}).strict().refine((s) => s.start < s.end, "O término deve ser depois do início.")
  .refine((s) => s.available === null || s.available <= s.capacity, "As vagas livres não podem superar a capacidade.")
  .refine((s) => s.track !== "tecnico" || Boolean(s.code && s.shift), "Informe a turma e o turno do curso técnico.");
export const slotSchema = slotFields.safeExtend({ id: z.string().min(1).max(100) });
export type Slot = z.infer<typeof slotSchema>;
export const boardSchema = z.object({
  schemaVersion: z.literal(2).optional(),
  notes: z.object({ interativo: z.string().max(12000), tecnico: z.string().max(12000) }).default(() => ({ interativo: "", tecnico: technicalNotes })),
  revision: z.number().int().nonnegative(), updatedAt: z.iso.datetime().nullable(), slots: z.array(slotSchema)
});
export type Board = z.infer<typeof boardSchema>;
export const mutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("availability"), revision: z.number().int().nonnegative(), id: z.string(), available: count }).strict(),
  z.object({ action: z.literal("save"), revision: z.number().int().nonnegative(), id: z.string().optional(), slot: slotFields }).strict(),
  z.object({ action: z.literal("delete"), revision: z.number().int().nonnegative(), id: z.string() }).strict(),
  z.object({ action: z.literal("notes"), revision: z.number().int().nonnegative(), track: z.enum(TRACKS), text: z.string().trim().max(12000) }).strict()
]);
export type Mutation = z.infer<typeof mutationSchema>;
export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Capacidade inteira livre no primeiro acesso. Horários novos podem usar null.
export function initialBoard(): Board {
  return { schemaVersion: 2, notes: { interativo: "", tecnico: technicalNotes }, revision: 0, updatedAt: null, slots: structuredClone([...initialSlots, ...technicalSlots]) };
}

// Atualiza arquivos antigos sem apagar matrículas, alterações ou exclusões existentes.
export function decodeBoard(value: unknown): Board {
  const board = boardSchema.parse(value);
  if (board.schemaVersion === 2) return board;
  const ids = new Set(board.slots.map((slot) => slot.id));
  return { ...board, schemaVersion: 2, slots: [...board.slots, ...structuredClone(technicalSlots.filter((slot) => !ids.has(slot.id)))] };
}
export function publicBoard(board: Board): Board { return { ...board, slots: board.slots.filter((slot) => slot.active) }; }

export function applyMutation(board: Board, role: Role, mutation: Mutation, newId: string): Board {
  if (board.revision !== mutation.revision) throw new AppError(409, "Outra pessoa alterou a grade. Confira os dados atualizados automaticamente antes de salvar novamente.");
  const next = structuredClone(board);
  if (mutation.action === "notes") {
    if (role !== "adm" && role !== "grade") throw new AppError(403, "Somente Adm ou Grade podem editar as observações.");
    next.notes[mutation.track] = mutation.text;
  } else if (mutation.action === "availability") {
    const slot = next.slots.find((s) => s.id === mutation.id);
    if (!slot || (!slot.active && role !== "grade")) throw new AppError(404, "Horário não encontrado.");
    if (mutation.available > slot.capacity) throw new AppError(400, "As vagas livres não podem superar a capacidade.");
    if (role === "vendedor" && slot.available === null) throw new AppError(403, "O Adm precisa preencher as vagas atuais primeiro.");
    if (slot.available !== null && role === "adm" && mutation.available < slot.available) throw new AppError(403, "O Adm só pode remover alunos, liberando vagas.");
    if (slot.available !== null && role === "vendedor" && mutation.available > slot.available) throw new AppError(403, "O Vendedor só pode adicionar alunos, consumindo vagas livres.");
    slot.available = mutation.available;
  } else {
    if (role !== "grade") throw new AppError(403, "Somente o Grade pode modificar a estrutura da grade.");
    const index = next.slots.findIndex((s) => s.id === mutation.id);
    if (mutation.id && index < 0) throw new AppError(404, "Horário não encontrado.");
    if (mutation.action === "delete") {
      next.slots.splice(index, 1);
    } else {
      if (next.slots.some((s) => s.id !== mutation.id && trackOf(s) === trackOf(mutation.slot) && (trackOf(s) === "tecnico" ? s.code?.toLocaleUpperCase() === mutation.slot.code?.toLocaleUpperCase() : s.day === mutation.slot.day && s.start === mutation.slot.start && s.end === mutation.slot.end))) {
        throw new AppError(400, "Essa turma ou esse dia e horário já estão cadastrados nesta grade.");
      }
      const slot = { ...mutation.slot, id: mutation.id ?? newId };
      if (index < 0) next.slots.push(slot); else next.slots[index] = slot;
    }
  }
  next.slots.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  next.revision++;
  next.updatedAt = new Date().toISOString();
  return next;
}
