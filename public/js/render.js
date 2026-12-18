/**
 * ============================================================
 * RENDERIZAÇÃO
 * ------------------------------------------------------------
 * Este arquivo desenha o estado na tela. E só isso.
 *
 * REGRA DE OURO: aqui não se DECIDE nada de regra de negócio.
 * Não há `fetch` aqui, e todo dado vindo do usuário é escapado.
 * ============================================================
 */

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** 1991-03-14  ->  14/03/1991 */
function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

/** 2026-08-24T09:30  ->  24/08/2026 09:30 (sem biblioteca de datas) */
function formatDateTime(isoDateTime) {
  const [datePart, timePart] = isoDateTime.split("T");
  if (!datePart || !timePart) {
    return escapeHtml(isoDateTime);
  }
  return `${formatDate(datePart)} ${timePart}`;
}

/** Rótulo pluralizado para contagem de atendimentos. */
function formatEncounterCount(count) {
  if (count === 1) {
    return "1 atendimento";
  }
  return `${count} atendimentos`;
}

/** Monta o HTML de UM cartão de paciente. */
function patientCardTemplate(patient) {
  const cardModifier = patient.active ? "" : " patient-card--inactive";
  const badgeModifier = patient.active ? "status-badge--active" : "status-badge--inactive";
  const badgeLabel = patient.active ? "Ativo" : "Inativo";
  const encounterCount = patient.derivedEncounterCount ?? 0;

  return `
    <li class="patient-card${cardModifier}">
      <div class="d-flex justify-content-between align-items-start gap-2">
        <h2 class="patient-card__name">${escapeHtml(patient.name)}</h2>
        <span class="status-badge ${badgeModifier}">${badgeLabel}</span>
      </div>
      <p class="patient-card__meta">
        Nascimento: ${formatDate(patient.birthDate)}
      </p>
      <p class="patient-card__meta patient-card__id">
        CNS ${escapeHtml(patient.nationalId)} · #${patient.id}
      </p>
      <div class="patient-card__footer">
        <span class="patient-card__count">
          ${formatEncounterCount(encounterCount)}
        </span>
        <button
          type="button"
          class="patient-card__action"
          data-open-patient-id="${patient.id}">
          Ver atendimentos →
        </button>
      </div>
    </li>
  `;
}

/** Tela de "nada encontrado" na lista de pacientes. */
function emptyStateTemplate(searchTerm) {
  const complement = searchTerm
    ? `Nenhum paciente corresponde a “${escapeHtml(searchTerm)}”.`
    : "Nenhum paciente cadastrado ainda.";

  return `
    <li>
      <div class="empty-state">
        <p class="empty-state__title">Nada por aqui</p>
        <p class="m-0">${complement}</p>
      </div>
    </li>
  `;
}

/** Desenha a lista de pacientes dentro do elemento `container`. */
export function renderPatientList(patients, searchTerm, container) {
  if (patients.length === 0) {
    container.innerHTML = emptyStateTemplate(searchTerm);
    return;
  }

  container.innerHTML = patients.map(patientCardTemplate).join("");
}

/** Atualiza o contador de resultados. */
export function renderCounter(visibleCount, totalCount, container) {
  container.textContent =
    visibleCount === totalCount
      ? `${totalCount} paciente(s) no prontuário`
      : `${visibleCount} de ${totalCount} paciente(s)`;
}

/** Mensagem enquanto os dados não chegaram. */
export function renderLoading(container, description = "Buscando os pacientes.") {
  container.innerHTML = `
    <li>
      <div class="empty-state">
        <p class="empty-state__title">Carregando…</p>
        <p class="m-0">${escapeHtml(description)}</p>
      </div>
    </li>
  `;
}

/** Mensagem quando a comunicação falhou. */
export function renderError(message, container) {
  container.innerHTML = `
    <li>
      <div class="empty-state empty-state--error">
        <p class="empty-state__title">Algo deu errado</p>
        <p class="m-0">${escapeHtml(message)}</p>
      </div>
    </li>
  `;
}

/** Desenha o feedback (erro) do formulário de novo paciente. */
export function renderPatientFormFeedback(errorMessage, container) {
  if (!errorMessage) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <div class="alert-box alert-box--error" role="alert">
      ${escapeHtml(errorMessage)}
    </div>
  `;
}

/** Monta o HTML de UM item de atendimento (.encounter-item em BEM). */
function encounterItemTemplate(encounter) {
  const notesHtml = encounter.notes
    ? `<p class="encounter-item__notes"><strong>Conduta:</strong> ${escapeHtml(encounter.notes)}</p>`
    : `<p class="encounter-item__notes encounter-item__notes--empty">Sem conduta registrada.</p>`;

  return `
    <li class="encounter-item">
      <div class="encounter-item__header">
        <span class="encounter-item__date">${formatDateTime(encounter.startedAt)}</span>
        <span class="encounter-item__id">Atendimento #${encounter.id}</span>
      </div>
      <p class="encounter-item__complaint">${escapeHtml(encounter.chiefComplaint)}</p>
      ${notesHtml}
    </li>
  `;
}

/** Retorna a data/hora local atual no formato AAAA-MM-DDTHH:MM para valor inicial do input. */
function getDefaultStartedAt() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}

/**
 * Desenha a visão de detalhe do paciente, tratando separadamente:
 *   1. Estado de carregamento
 *   2. Estado de erro (incluindo 404 amigável)
 *   3. Detalhe + formulário de novo atendimento + lista de atendimentos
 */
export function renderPatientDetail(state, container) {
  // 1. Estado de carregamento separado
  if (state.isLoadingDetail) {
    container.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__title">Carregando prontuário…</p>
        <p class="m-0">Buscando dados do paciente e histórico de atendimentos.</p>
      </div>
    `;
    return;
  }

  // 2. Estado de erro separado (com tratamento amigável para 404)
  if (state.detailError) {
    const isNotFound = state.detailErrorStatus === 404;
    const title = isNotFound ? "Paciente não encontrado (404)" : "Não foi possível carregar o prontuário";
    const hint = isNotFound
      ? "O identificador informado não corresponde a nenhum paciente cadastrado."
      : "Verifique se o servidor está em execução e tente novamente.";

    container.innerHTML = `
      <div class="empty-state empty-state--error" role="alert">
        <p class="empty-state__title">${title}</p>
        <p class="mb-2">${escapeHtml(state.detailError)}</p>
        <p class="mb-3">${hint}</p>
        <button type="button" class="btn btn-dark btn-sm" data-back-to-list>
          Voltar para a lista de pacientes
        </button>
      </div>
    `;
    return;
  }

  const patient = state.selectedPatient;
  if (!patient) {
    container.innerHTML = "";
    return;
  }

  const badgeModifier = patient.active ? "status-badge--active" : "status-badge--inactive";
  const badgeLabel = patient.active ? "Ativo" : "Inativo";

  const encountersHtml =
    state.selectedEncounters.length === 0
      ? `
        <div class="empty-state">
          <p class="empty-state__title">Nenhum atendimento registrado</p>
          <p class="m-0">Use o formulário ao lado para registrar o primeiro atendimento deste paciente.</p>
        </div>
      `
      : `
        <ul class="encounter-list">
          ${state.selectedEncounters.map(encounterItemTemplate).join("")}
        </ul>
      `;

  const errorBanner = state.encounterFormError
    ? `<div class="alert-box alert-box--error" role="alert">${escapeHtml(state.encounterFormError)}</div>`
    : "";

  const successBanner = state.encounterFormSuccess
    ? `<div class="alert-box alert-box--success" role="status">${escapeHtml(state.encounterFormSuccess)}</div>`
    : "";

  // Preserva os valores digitados se houver erro de validação no formulário
  const existingForm = container.querySelector("#encounter-form");
  const keepValues = Boolean(state.encounterFormError && existingForm);
  const startedAtValue = keepValues
    ? existingForm.querySelector("[name='startedAt']")?.value ?? getDefaultStartedAt()
    : getDefaultStartedAt();
  const complaintValue = keepValues
    ? existingForm.querySelector("[name='chiefComplaint']")?.value ?? ""
    : "";
  const notesValue = keepValues
    ? existingForm.querySelector("[name='notes']")?.value ?? ""
    : "";

  container.innerHTML = `
    <header class="patient-detail__header">
      <div>
        <h2 class="patient-detail__name">${escapeHtml(patient.name)}</h2>
        <p class="patient-detail__meta">
          Nascimento: ${formatDate(patient.birthDate)} · CNS ${escapeHtml(patient.nationalId)} · #${patient.id}
        </p>
      </div>
      <div class="patient-detail__badges">
        <span class="patient-card__count">${formatEncounterCount(state.selectedEncounterCount)}</span>
        <span class="status-badge ${badgeModifier}">${badgeLabel}</span>
      </div>
    </header>

    <div class="patient-detail__grid">
      <section class="panel-card" aria-label="Registrar novo atendimento">
        <h3 class="panel-card__title">Novo atendimento</h3>
        ${errorBanner}
        ${successBanner}

        <form id="encounter-form" novalidate>
          <div class="mb-3">
            <label class="form-label" for="encounter-started-at">Data e hora</label>
            <input
              id="encounter-started-at"
              name="startedAt"
              type="datetime-local"
              class="form-control"
              value="${escapeHtml(startedAtValue)}" />
            <div class="form-text">Formato esperado pela API: AAAA-MM-DDTHH:MM</div>
          </div>

          <div class="mb-3">
            <label class="form-label" for="encounter-complaint">Queixa principal</label>
            <input
              id="encounter-complaint"
              name="chiefComplaint"
              type="text"
              class="form-control"
              placeholder="Ex.: Cefaleia há três dias"
              value="${escapeHtml(complaintValue)}" />
          </div>

          <div class="mb-3">
            <label class="form-label" for="encounter-notes">Conduta / Observações (opcional)</label>
            <textarea
              id="encounter-notes"
              name="notes"
              rows="3"
              class="form-control"
              placeholder="Ex.: Orientada hidratação e retorno em 7 dias.">${escapeHtml(notesValue)}</textarea>
          </div>

          <button
            type="submit"
            class="btn btn-success w-100"
            ${state.isSubmittingEncounter ? "disabled" : ""}>
            ${state.isSubmittingEncounter ? "Registrando…" : "Registrar atendimento"}
          </button>
        </form>
      </section>

      <section aria-label="Histórico de atendimentos">
        <h3 class="patient-detail__section-title">
          Histórico de atendimentos (${state.selectedEncounterCount})
        </h3>
        ${encountersHtml}
      </section>
    </div>
  `;
}
