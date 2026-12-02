import type { Slot } from "./domain";

// Transcrição de analise/01-12.jpeg (quadro de 01/12/2026).
// Mantém matrículas/saldos; não consulta serviços externos.
export const presencialSlots: Slot[] = [
  { id: "presencial-bcv03", track: "presencial", code: "BCV03-I", shift: "Integral", day: 5, start: "08:00", end: "14:00", capacity: 55, available: 26, active: true, inauguralDate: "2026-11-14", openingDate: "2026-04-24" },
  { id: "presencial-cec03", track: "presencial", code: "CEC03-M", shift: "Manhã", day: 5, start: "08:30", end: "12:30", capacity: 16, available: 2, active: true, inauguralDate: "2026-12-05", openingDate: "2026-03-24" },
  { id: "presencial-cec04", track: "presencial", code: "CEC04-T", shift: "Tarde", day: 5, start: "13:00", end: "17:00", capacity: 16, available: 9, active: true, inauguralDate: "2027-02-06" },
  { id: "presencial-cec05", track: "presencial", code: "CEC05-N", shift: "Noite", day: 2, start: "18:00", end: "22:00", capacity: 16, available: 5, active: true, inauguralDate: "2026-10-21", openingDate: "2026-08-12" },
  { id: "presencial-cdi17", track: "presencial", code: "CDI17-I", shift: "Integral", day: 5, start: "08:00", end: "14:00", capacity: 55, available: 44, active: true, inauguralDate: "2026-11-21", openingDate: "2026-09-17" },
  { id: "presencial-cdi18", track: "presencial", code: "CDI18-I", shift: "Integral", day: 5, start: "08:00", end: "14:00", capacity: 55, available: 55, active: true, inauguralDate: "2027-01-23", openingDate: "2026-11-24" },
  { id: "presencial-col01", track: "presencial", code: "COL01-I", shift: "Integral", day: 5, start: "08:00", end: "17:00", capacity: 55, available: 41, active: true, inauguralDate: "2027-01-09", openingDate: "2026-10-26" },
  { id: "presencial-aph01", track: "presencial", code: "APH01-I", shift: "Integral", day: 5, start: "08:00", end: "15:00", capacity: 55, available: 50, active: true, inauguralDate: "2027-01-09", openingDate: "2026-10-26" }
];

export const presencialNotes = `BCV03-I — Alunos ativos no módulo I; início em 21/11/2026.

CEC03-M — Manhã. Aula inaugural em 05/12/2026. Alunos ativos no módulo I; início em 12/12/2026.
Módulo 01: 12/12/2026 a 13/03/2027.
Módulo 02: 20/03/2027 a 17/07/2027.
Módulo 03: 24/07/2027 a 13/11/2027.

CEC04-T — Tarde. Alunos ativos no módulo I; início em 20/02/2027.
Atenção: a tabela da imagem informa aula inaugural em 06/02/2027, mas a observação lateral informa 13/02/2027. Confirmar a data com a administração.
Módulo 01: 20/02/2027 a 08/05/2027.
Módulo 02: 15/05/2027 a 28/08/2027.
Módulo 03: 04/09/2027 a 22/01/2028.

CEC05-N — Noite, quarta-feira. Aula inaugural em 21/10/2026. Alunos ativos no módulo II; início em 27/01/2027.
Módulo 01: 28/10/2026 a 20/01/2027.
Módulo 02: 27/01/2027 a 26/05/2027.
Módulo 03: 02/06/2027 a 22/09/2027.

COL01-I — Aula inaugural em 09/01/2027; sábados, das 08h às 17h.
APH01-I — Aula inaugural em 09/01/2027; sábados, das 08h às 15h.`;
