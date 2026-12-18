/**
 * ============================================================
 * Mini-Prontuario - Servidor HTTP
 * ============================================================
 * Esta semana o servidor e PROPOSITALMENTE simples:
 * um unico arquivo, sem camadas, sem arquitetura.
 * O objetivo e enxergar o HTTP acontecendo.
 *
 * A separacao em camadas chega na Semana 03. Ate la, o que
 * queremos e que voce saiba exatamente o que cada linha faz.
 */
import express from "express";
import { db } from "./database";

const app = express();
const PORT = 3000;

// ------------------------------------------------------------
// TIPOS DO DOMINIO E LINHAS DO BANCO
// ------------------------------------------------------------

interface PatientRow {
  id: number;
  name: string;
  birth_date: string;
  national_id: string;
  active: number;
  encounter_count?: number;
}

interface Patient {
  id: number;
  name: string;
  birthDate: string;
  nationalId: string;
  active: boolean;
  encounterCount?: number;
}

interface EncounterRow {
  id: number;
  patient_id: number;
  started_at: string;
  chief_complaint: string;
  notes: string | null;
}

interface Encounter {
  id: number;
  patientId: number;
  startedAt: string;
  chiefComplaint: string;
  notes: string | null;
}

// ------------------------------------------------------------
// CONVERSORES E VALIDACOES
// ------------------------------------------------------------

function toPatient(row: PatientRow): Patient {
  const patient: Patient = {
    id: row.id,
    name: row.name,
    birthDate: row.birth_date,
    nationalId: row.national_id,
    active: Boolean(row.active),
  };

  if (row.encounter_count !== undefined) {
    patient.encounterCount = Number(row.encounter_count);
  }

  return patient;
}

function toEncounter(row: EncounterRow): Encounter {
  return {
    id: row.id,
    patientId: row.patient_id,
    startedAt: row.started_at,
    chiefComplaint: row.chief_complaint,
    notes: row.notes,
  };
}

/** Converte parametro de rota para inteiro positivo ou null. */
function parsePositiveId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Valida data no formato AAAA-MM-DD verificando calendario real. */
function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** Valida data e hora no formato AAAA-MM-DDTHH:MM. */
function isValidIsoDateTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return false;
  }
  const [datePart, timePart] = value.split("T");
  if (!isValidIsoDate(datePart) || !timePart) {
    return false;
  }
  const [hourStr, minuteStr] = timePart.split(":");
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

/** Verifica se o paciente existe no banco. */
function findPatientRowById(id: number): PatientRow | undefined {
  return db
    .prepare(
      `SELECT p.id, p.name, p.birth_date, p.national_id, p.active,
              COUNT(e.id) AS encounter_count
         FROM patients p
         LEFT JOIN encounters e ON e.patient_id = p.id
        WHERE p.id = ?
        GROUP BY p.id`
    )
    .get(id) as PatientRow | undefined;
}

// ------------------------------------------------------------
// MIDDLEWARES - executam ANTES das rotas, em ordem
// ------------------------------------------------------------

// Le o corpo da requisicao quando o Content-Type e application/json
// e coloca o resultado em req.body.
app.use(express.json());

// Serve os arquivos de public/ como conteudo estatico.
app.use(express.static("public"));

// ------------------------------------------------------------
// ROTAS
// ------------------------------------------------------------

/** Rota de saude: serve para saber se o servidor esta de pe. */
app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

/**
 * GET /api/patients -> 200 [ Patient ]
 * A contagem de atendimentos e calculada (derivada) na consulta SQL,
 * nunca armazenada como coluna na tabela patients.
 */
app.get("/api/patients", (_request, response) => {
  const rows = db
    .prepare(
      `SELECT p.id, p.name, p.birth_date, p.national_id, p.active,
              COUNT(e.id) AS encounter_count
         FROM patients p
         LEFT JOIN encounters e ON e.patient_id = p.id
        GROUP BY p.id
        ORDER BY p.name`
    )
    .all() as PatientRow[];

  response.json(rows.map(toPatient));
});

/**
 * GET /api/patients/:id -> 200 Patient | 400 | 404
 */
app.get("/api/patients/:id", (request, response) => {
  const id = parsePositiveId(request.params.id);
  if (id === null) {
    response.status(400).json({ error: "ID de paciente inválido." });
    return;
  }

  const row = findPatientRowById(id);
  if (!row) {
    response.status(404).json({ error: "Paciente não encontrado." });
    return;
  }

  response.json(toPatient(row));
});

/**
 * POST /api/patients -> 201 Patient | 400 | 409
 */
app.post("/api/patients", (request, response) => {
  const body = (request.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const birthDate = body.birthDate;
  const nationalId = typeof body.nationalId === "string" ? body.nationalId.trim() : "";

  if (!name) {
    response.status(400).json({ error: "O campo 'name' é obrigatório e não pode estar vazio." });
    return;
  }

  if (!isValidIsoDate(birthDate)) {
    response.status(400).json({
      error: "O campo 'birthDate' é obrigatório e deve estar no formato AAAA-MM-DD.",
    });
    return;
  }

  if (!nationalId) {
    response.status(400).json({ error: "O campo 'nationalId' (CNS) é obrigatório." });
    return;
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO patients (name, birth_date, national_id, active)
         VALUES (?, ?, ?, 1)`
      )
      .run(name, birthDate, nationalId);

    const created = findPatientRowById(Number(result.lastInsertRowid));
    response.status(201).json(toPatient(created!));
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      response.status(409).json({
        error: "Já existe um paciente cadastrado com este número de CNS.",
      });
      return;
    }
    throw error;
  }
});

/**
 * GET /api/patients/:id/encounters -> 200 [ Encounter ] | 400 | 404
 * Ordenacao feita no SQL por started_at DESC (ISO 8601 preserva ordem cronologica).
 */
app.get("/api/patients/:id/encounters", (request, response) => {
  const patientId = parsePositiveId(request.params.id);
  if (patientId === null) {
    response.status(400).json({ error: "ID de paciente inválido." });
    return;
  }

  const patient = findPatientRowById(patientId);
  if (!patient) {
    response.status(404).json({ error: "Paciente não encontrado." });
    return;
  }

  const rows = db
    .prepare(
      `SELECT id, patient_id, started_at, chief_complaint, notes
         FROM encounters
        WHERE patient_id = ?
        ORDER BY started_at DESC, id DESC`
    )
    .all(patientId) as EncounterRow[];

  response.json(rows.map(toEncounter));
});

/**
 * POST /api/patients/:id/encounters -> 201 Encounter | 400 | 404
 */
app.post("/api/patients/:id/encounters", (request, response) => {
  const patientId = parsePositiveId(request.params.id);
  if (patientId === null) {
    response.status(400).json({ error: "ID de paciente inválido." });
    return;
  }

  const patient = findPatientRowById(patientId);
  if (!patient) {
    response.status(404).json({ error: "Paciente não encontrado." });
    return;
  }

  const body = (request.body ?? {}) as Record<string, unknown>;
  const chiefComplaint =
    typeof body.chiefComplaint === "string" ? body.chiefComplaint.trim() : "";
  const startedAt = body.startedAt;

  if (!chiefComplaint) {
    response.status(400).json({
      error: "A queixa principal (chiefComplaint) é obrigatória e não pode ser apenas espaços.",
    });
    return;
  }

  if (!isValidIsoDateTime(startedAt)) {
    response.status(400).json({
      error: "A data/hora do atendimento (startedAt) é obrigatória no formato AAAA-MM-DDTHH:MM.",
    });
    return;
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== "string") {
    response.status(400).json({ error: "O campo 'notes' deve ser texto." });
    return;
  }

  // notes vazio ou omitido deve ser salvo como NULL (nao como string vazia)
  const trimmedNotes = typeof body.notes === "string" ? body.notes.trim() : "";
  const notes: string | null = trimmedNotes.length > 0 ? trimmedNotes : null;

  const result = db
    .prepare(
      `INSERT INTO encounters (patient_id, started_at, chief_complaint, notes)
       VALUES (?, ?, ?, ?)`
    )
    .run(patientId, startedAt, chiefComplaint, notes);

  const created = db
    .prepare(
      `SELECT id, patient_id, started_at, chief_complaint, notes
         FROM encounters
        WHERE id = ?`
    )
    .get(Number(result.lastInsertRowid)) as EncounterRow;

  response.status(201).json(toEncounter(created));
});

// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Mini-Prontuario no ar em http://localhost:${PORT}`);
});
