/**
 * ============================================================
 * ORQUESTRAÇÃO
 * ------------------------------------------------------------
 * Este arquivo é o maestro. Ele não guarda estado e não desenha
 * nada sozinho. Ele apenas:
 *
 *   1. liga eventos do usuário às AÇÕES do estado
 *   2. manda a tela ser redesenhada quando o estado muda
 *   3. coordena as chamadas da camada `api.js`
 *
 * O fluxo é sempre o mesmo, e sempre em um sentido só:
 *
 *   evento  ->  ação  ->  estado  ->  render  ->  tela
 * ============================================================
 */
import {
  listPatients,
  getPatient,
  createPatient,
  listEncounters,
  createEncounter,
} from "./api.js";
import {
  subscribe,
  getState,
  setPatientsLoading,
  setPatients,
  setSearchTerm,
  setOnlyActive,
  setError,
  setPatientFormOpen,
  setPatientSubmitting,
  setPatientFormError,
  addPatient,
  startLoadingPatientDetail,
  setPatientDetail,
  setPatientDetailError,
  closePatientDetail,
  setEncounterSubmitting,
  setEncounterFormError,
  addEncounter,
} from "./state.js";
import {
  renderPatientList,
  renderCounter,
  renderLoading,
  renderError,
  renderPatientFormFeedback,
  renderPatientDetail,
} from "./render.js";

/* --- Os elementos fixos da página. Buscamos UMA vez. --- */
const listViewElement = document.querySelector("#list-view");
const detailViewElement = document.querySelector("#detail-view");
const detailContentElement = document.querySelector("#detail-content");

const searchInput = document.querySelector("#search-input");
const onlyActiveInput = document.querySelector("#only-active-input");
const patientListElement = document.querySelector("#patient-list");
const resultCounterElement = document.querySelector("#result-counter");

const togglePatientFormBtn = document.querySelector("#toggle-patient-form-btn");
const cancelPatientFormBtn = document.querySelector("#cancel-patient-form-btn");
const patientFormSection = document.querySelector("#patient-form-section");
const patientForm = document.querySelector("#patient-form");
const patientFormFeedback = document.querySelector("#patient-form-feedback");
const patientSubmitBtn = document.querySelector("#patient-submit-btn");

const backToListBtn = document.querySelector("#back-to-list-btn");

/**
 * A ÚNICA função que desenha a tela inteira a partir do estado.
 */
function renderApp(state) {
  const isDetailOpen = state.selectedPatientId !== null;
  listViewElement.hidden = isDetailOpen;
  detailViewElement.hidden = !isDetailOpen;

  if (isDetailOpen) {
    renderPatientDetail(state, detailContentElement);
    return;
  }

  patientFormSection.hidden = !state.isPatientFormOpen;
  patientSubmitBtn.disabled = state.isSubmittingPatient;
  patientSubmitBtn.textContent = state.isSubmittingPatient ? "Salvando…" : "Salvar paciente";
  renderPatientFormFeedback(state.patientFormError, patientFormFeedback);

  if (state.errorMessage) {
    renderError(state.errorMessage, patientListElement);
    resultCounterElement.textContent = "";
    return;
  }

  if (state.isLoading) {
    renderLoading(patientListElement);
    resultCounterElement.textContent = "";
    return;
  }

  renderPatientList(state.visiblePatients, state.searchTerm, patientListElement);
  renderCounter(state.visiblePatients.length, state.patients.length, resultCounterElement);
}

/* --- Ações assíncronas ligadas à API --- */

async function loadPatients() {
  setPatientsLoading();
  try {
    const patients = await listPatients();
    setPatients(patients);
  } catch (error) {
    setError(error.message);
  }
}

async function openPatientDetail(patientId) {
  startLoadingPatientDetail(patientId);

  try {
    const [patient, encounters] = await Promise.all([
      getPatient(patientId),
      listEncounters(patientId),
    ]);
    setPatientDetail(patient, encounters);
  } catch (error) {
    setPatientDetailError(error.message, error.status ?? null);
  }
}

function navigateToList() {
  if (window.location.hash) {
    history.pushState(null, "", window.location.pathname);
  }
  closePatientDetail();
}

function navigateToPatient(patientId) {
  const targetHash = `#patient/${patientId}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  } else {
    openPatientDetail(patientId);
  }
}

/** Lê a hash da URL (ex.: #patient/1 ou #patient/9999) para abrir o detalhe. */
function syncRouteFromHash() {
  const match = window.location.hash.match(/^#patient\/(\d+)$/);
  if (match) {
    const patientId = Number(match[1]);
    openPatientDetail(patientId);
    return;
  }

  if (getState().selectedPatientId !== null) {
    closePatientDetail();
  }
}

/* --- Eventos do usuário viram AÇÕES, nunca alterações diretas de DOM --- */

searchInput.addEventListener("input", (event) => {
  setSearchTerm(event.target.value);
});

onlyActiveInput.addEventListener("change", (event) => {
  setOnlyActive(event.target.checked);
});

togglePatientFormBtn.addEventListener("click", () => {
  setPatientFormOpen(!getState().isPatientFormOpen);
});

cancelPatientFormBtn.addEventListener("click", () => {
  patientForm.reset();
  setPatientFormOpen(false);
});

patientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(patientForm);
  const payload = {
    name: String(formData.get("name") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    nationalId: String(formData.get("nationalId") ?? ""),
  };

  setPatientSubmitting(true);
  try {
    const created = await createPatient(payload);
    patientForm.reset();
    addPatient(created);
  } catch (error) {
    setPatientFormError(error.message);
  }
});

patientListElement.addEventListener("click", (event) => {
  const button = event.target.closest("[data-open-patient-id]");
  if (!button) {
    return;
  }
  const patientId = Number(button.dataset.openPatientId);
  navigateToPatient(patientId);
});

backToListBtn.addEventListener("click", () => {
  navigateToList();
});

detailContentElement.addEventListener("click", (event) => {
  if (event.target.closest("[data-back-to-list]")) {
    navigateToList();
  }
});

detailContentElement.addEventListener("submit", async (event) => {
  const form = event.target.closest("#encounter-form");
  if (!form) {
    return;
  }
  event.preventDefault();

  const { selectedPatientId } = getState();
  if (selectedPatientId === null) {
    return;
  }

  const formData = new FormData(form);
  const rawNotes = String(formData.get("notes") ?? "");
  const payload = {
    startedAt: String(formData.get("startedAt") ?? ""),
    chiefComplaint: String(formData.get("chiefComplaint") ?? ""),
    notes: rawNotes.trim() ? rawNotes : null,
  };

  setEncounterSubmitting(true);
  try {
    const created = await createEncounter(selectedPatientId, payload);
    addEncounter(selectedPatientId, created);
  } catch (error) {
    setEncounterFormError(error.message);
  }
});

window.addEventListener("hashchange", syncRouteFromHash);

/* --- Sempre que o estado mudar, a tela é redesenhada --- */
subscribe(renderApp);

/* --- Carga inicial --- */
async function start() {
  renderApp(getState());
  await loadPatients();
  syncRouteFromHash();
}

start();
