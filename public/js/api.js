/**
 * ============================================================
 * CAMADA DE COMUNICAÇÃO
 * ------------------------------------------------------------
 * Este é o ÚNICO arquivo do frontend autorizado a chamar `fetch`.
 *
 * Ninguém aqui fora precisa saber que existe HTTP. Quem chama
 * `listPatients()` ou `listEncounters(id)` recebe os dados prontos
 * ou um Error com mensagem amigável vinda do backend.
 * ============================================================
 */

const PATIENTS_URL = "/api/patients";

/** Extrai a mensagem de erro enviada pelo backend em JSON, se houver. */
async function readErrorMessage(response, fallbackMessage) {
  try {
    const data = await response.json();
    if (data && typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Corpo não era JSON válido; usa a mensagem padrão.
  }
  return fallbackMessage;
}

/** Cria um Error enriquecido com o status HTTP. */
function createHttpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Busca a lista de pacientes (com encounterCount derivado no SQL).
 * @returns {Promise<Array<{id:number,name:string,birthDate:string,nationalId:string,active:boolean,encounterCount:number}>>}
 */
export async function listPatients() {
  const response = await fetch(PATIENTS_URL);

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Não foi possível carregar os pacientes (HTTP ${response.status})`
    );
    throw createHttpError(message, response.status);
  }

  return response.json();
}

/**
 * Busca um paciente específico.
 * @param {number} id
 */
export async function getPatient(id) {
  const response = await fetch(`${PATIENTS_URL}/${id}`);

  if (response.status === 404) {
    const message = await readErrorMessage(response, "Paciente não encontrado.");
    throw createHttpError(message, 404);
  }
  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Falha ao buscar o paciente (HTTP ${response.status})`
    );
    throw createHttpError(message, response.status);
  }

  return response.json();
}

/**
 * Cadastra um novo paciente.
 * @param {{ name: string, birthDate: string, nationalId: string }} patient
 */
export async function createPatient(patient) {
  const response = await fetch(PATIENTS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patient),
  });

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Não foi possível cadastrar o paciente (HTTP ${response.status})`
    );
    throw createHttpError(message, response.status);
  }

  return response.json();
}

/**
 * Lista os atendimentos (Encounters) de um paciente específico.
 * @param {number} patientId
 */
export async function listEncounters(patientId) {
  const response = await fetch(`${PATIENTS_URL}/${patientId}/encounters`);

  if (response.status === 404) {
    const message = await readErrorMessage(response, "Paciente não encontrado.");
    throw createHttpError(message, 404);
  }
  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Não foi possível carregar os atendimentos (HTTP ${response.status})`
    );
    throw createHttpError(message, response.status);
  }

  return response.json();
}

/**
 * Registra um novo atendimento (Encounter) para um paciente.
 * @param {number} patientId
 * @param {{ startedAt: string, chiefComplaint: string, notes?: string | null }} encounter
 */
export async function createEncounter(patientId, encounter) {
  const response = await fetch(`${PATIENTS_URL}/${patientId}/encounters`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(encounter),
  });

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Não foi possível registrar o atendimento (HTTP ${response.status})`
    );
    throw createHttpError(message, response.status);
  }

  return response.json();
}
