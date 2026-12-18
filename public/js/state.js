/**
 * ============================================================
 * ESTADO
 * ------------------------------------------------------------
 * Este arquivo guarda a resposta para: "o que a tela precisa
 * mostrar agora?"
 *
 * REGRA DE OURO: este arquivo NÃO conhece o DOM.
 * ============================================================
 */

const state = {
  // Lista de pacientes
  patients: [],
  searchTerm: "",
  onlyActive: false,
  isLoading: true,
  errorMessage: null,

  // Formulário de cadastro de paciente
  isPatientFormOpen: false,
  isSubmittingPatient: false,
  patientFormError: null,

  // Visão de detalhe e atendimentos (Encounter)
  selectedPatientId: null,
  selectedPatient: null,
  encountersByPatientId: {},
  isLoadingDetail: false,
  detailError: null,
  detailErrorStatus: null,

  // Formulário de novo atendimento
  isSubmittingEncounter: false,
  encounterFormError: null,
  encounterFormSuccess: null,
};

/** Quem quer ser avisado quando o estado mudar. */
const listeners = [];

/** Registra um interessado nas mudanças de estado. */
export function subscribe(listener) {
  listeners.push(listener);
}

/** Avisa todo mundo que o estado mudou. */
function notify() {
  const snapshot = getState();
  listeners.forEach((listener) => listener(snapshot));
}

/**
 * Devolve uma FOTOGRAFIA do estado, já com os dados derivados.
 */
export function getState() {
  const selectedEncounters =
    state.selectedPatientId !== null
      ? state.encountersByPatientId[state.selectedPatientId] ?? []
      : [];

  return {
    ...state,
    visiblePatients: getVisiblePatients(),
    selectedEncounters,
    selectedEncounterCount: selectedEncounters.length,
  };
}

/* ------------------------------------------------------------
   DADOS DERIVADOS (calculados, nunca guardados)
   ------------------------------------------------------------ */

/**
 * Calcula a contagem de atendimentos de um paciente de forma derivada:
 * se os atendimentos desse paciente já estão carregados no estado,
 * deriva direto do tamanho do array; caso contrário usa a contagem
 * agregada calculada pelo SQL na listagem.
 */
export function getDerivedEncounterCount(patient) {
  const loadedEncounters = state.encountersByPatientId[patient.id];
  if (Array.isArray(loadedEncounters)) {
    return loadedEncounters.length;
  }
  return typeof patient.encounterCount === "number" ? patient.encounterCount : 0;
}

/**
 * Calcula quais pacientes devem aparecer, combinando os filtros
 * e anexando a contagem derivada de atendimentos.
 */
export function getVisiblePatients() {
  const term = state.searchTerm.trim().toLowerCase();

  return state.patients
    .filter((patient) => {
      const matchesTerm = patient.name.toLowerCase().includes(term);
      const matchesStatus = state.onlyActive ? patient.active : true;
      return matchesTerm && matchesStatus;
    })
    .map((patient) => ({
      ...patient,
      derivedEncounterCount: getDerivedEncounterCount(patient),
    }));
}

/* ------------------------------------------------------------
   AÇÕES - as únicas autorizadas a mudar o estado
   ------------------------------------------------------------ */

/** Inicia o carregamento da lista de pacientes. */
export function setPatientsLoading() {
  state.isLoading = true;
  state.errorMessage = null;
  notify();
}

/** Guarda a lista recebida no estado e encerra o carregamento. */
export function setPatients(patients) {
  state.patients = patients;
  state.isLoading = false;
  state.errorMessage = null;
  notify();
}

/** Guarda o termo de busca e avisa os interessados. */
export function setSearchTerm(term) {
  state.searchTerm = term;
  notify();
}

/** Liga/desliga o filtro de pacientes ativos. */
export function setOnlyActive(onlyActive) {
  state.onlyActive = onlyActive;
  notify();
}

/** Registra uma falha na listagem de pacientes. */
export function setError(message) {
  state.errorMessage = message;
  state.isLoading = false;
  notify();
}

/* --- Ações do formulário de novo paciente --- */

export function setPatientFormOpen(isOpen) {
  state.isPatientFormOpen = isOpen;
  state.patientFormError = null;
  notify();
}

export function setPatientSubmitting(isSubmitting) {
  state.isSubmittingPatient = isSubmitting;
  if (isSubmitting) {
    state.patientFormError = null;
  }
  notify();
}

export function setPatientFormError(message) {
  state.patientFormError = message;
  state.isSubmittingPatient = false;
  notify();
}

export function addPatient(patient) {
  state.patients = [...state.patients, patient].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR")
  );
  state.isSubmittingPatient = false;
  state.patientFormError = null;
  state.isPatientFormOpen = false;
  notify();
}

/* --- Ações da visão de detalhe e atendimentos --- */

export function startLoadingPatientDetail(patientId) {
  state.selectedPatientId = patientId;
  state.selectedPatient = null;
  state.isLoadingDetail = true;
  state.detailError = null;
  state.detailErrorStatus = null;
  state.encounterFormError = null;
  state.encounterFormSuccess = null;
  notify();
}

export function setPatientDetail(patient, encounters) {
  state.selectedPatientId = patient.id;
  state.selectedPatient = patient;
  state.encountersByPatientId = {
    ...state.encountersByPatientId,
    [patient.id]: encounters,
  };
  state.isLoadingDetail = false;
  state.detailError = null;
  state.detailErrorStatus = null;
  notify();
}

export function setPatientDetailError(message, status = null) {
  state.selectedPatient = null;
  state.isLoadingDetail = false;
  state.detailError = message;
  state.detailErrorStatus = status;
  notify();
}

export function closePatientDetail() {
  state.selectedPatientId = null;
  state.selectedPatient = null;
  state.isLoadingDetail = false;
  state.detailError = null;
  state.detailErrorStatus = null;
  state.encounterFormError = null;
  state.encounterFormSuccess = null;
  notify();
}

/* --- Ações do formulário de novo atendimento --- */

export function setEncounterSubmitting(isSubmitting) {
  state.isSubmittingEncounter = isSubmitting;
  if (isSubmitting) {
    state.encounterFormError = null;
    state.encounterFormSuccess = null;
  }
  notify();
}

export function setEncounterFormError(message) {
  state.encounterFormError = message;
  state.encounterFormSuccess = null;
  state.isSubmittingEncounter = false;
  notify();
}

export function addEncounter(patientId, encounter) {
  const existing = state.encountersByPatientId[patientId] ?? [];
  // Mantém a mesma ordenação cronológica decrescente (startedAt DESC, id DESC)
  const updated = [encounter, ...existing].sort((a, b) => {
    const byDate = b.startedAt.localeCompare(a.startedAt);
    return byDate !== 0 ? byDate : b.id - a.id;
  });

  state.encountersByPatientId = {
    ...state.encountersByPatientId,
    [patientId]: updated,
  };
  state.isSubmittingEncounter = false;
  state.encounterFormError = null;
  state.encounterFormSuccess = "Atendimento registrado com sucesso.";
  notify();
}
