# Mini-Prontuário — Atividade 01 (Registrando o Atendimento)

Projeto da **Semana 01** de Programação para Internet II (TEC.1052 — IFPI, ADS IV, Prof. Rogério Silva).

O Mini-Prontuário gerencia **pacientes** (`Patient`) e **atendimentos** (`Encounter`) de ponta a ponta — do banco SQLite à interface web reativa, seguindo estritamente o escopo fechado da semana (`express`, `better-sqlite3`, `tsx`, `typescript`, Bootstrap 5.3 por CDN e JavaScript ES Modules puro).

---

## Nível alcançado

**Nível 3 — Avançado** (com todos os critérios dos Níveis 1, 2 e 3 implementados e validados):

- **Nível 1 (Essencial):**
  - Tabela `encounters` criada em `database/schema.sql` com `FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE`.
  - `GET /api/patients/:id/encounters` (`200` / `400` / `404`).
  - `POST /api/patients/:id/encounters` (`201` / `400` / `404`), validando `chiefComplaint` (obrigatório, sem aceitar apenas espaços), `startedAt` (`AAAA-MM-DDTHH:MM` com data/hora real) e salvando `notes` vazio/omitido como `NULL`.
  - Todo SQL 100% parametrizado (`?`), sem concatenação de strings.
  - `requests.http` completo com casos de sucesso e erro para todas as rotas.
- **Nível 2 (Proficiente):**
  - Tela de detalhe do paciente com histórico de atendimentos usando `estado + render`, sem nenhum `fetch` fora de `public/js/api.js`.
  - Formulário de novo atendimento exibindo mensagens de erro vindas diretamente do backend.
  - Tratamento amigável de erro `404` no frontend (inclusive acessando diretamente `#patient/9999`).
  - Componente `.encounter-item` em BEM, usando exclusivamente design tokens (`tokens.css`), mobile-first (`min-width`) e testado em `375px`.
- **Nível 3 (Avançado):**
  - Estados de carregamento (`isLoading`, `isLoadingDetail`) e erro (`errorMessage`, `detailError`) tratados separadamente na interface.
  - Atendimentos ordenados por data no SQL (justificativa abaixo).
  - Contador de atendimentos no cartão do paciente **derivado** (calculado via `LEFT JOIN` / `COUNT(e.id)` no SQL e derivado do array carregado em `state.js`, nunca armazenado como coluna ou contador redundante).
  - Diagrama completo do fluxo `evento → ação → estado → render → API`.

---

## Como rodar o projeto

```bash
node -v            # Node 22 ou superior
npm install        # instala express, better-sqlite3, tsx e typescript
npm run db:reset   # recria database/prontuario.db com schema e dados fictícios
npm run check      # valida tipagem TypeScript (tsc --noEmit)
npm run dev        # inicia o servidor em http://localhost:3000
```

Rotas disponíveis na API:

| Método | Rota | Retornos |
|---|---|---|
| `GET` | `/api/health` | `200` |
| `GET` | `/api/patients` | `200` |
| `GET` | `/api/patients/:id` | `200`, `400`, `404` |
| `POST` | `/api/patients` | `201`, `400`, `409` |
| `GET` | `/api/patients/:id/encounters` | `200`, `400`, `404` |
| `POST` | `/api/patients/:id/encounters` | `201`, `400`, `404` |

Para testar pela extensão **REST Client**, abra `requests.http` e clique em **Send Request**.

---

## Por que ordenamos os atendimentos no SQL?

A ordenação dos atendimentos foi feita no banco de dados (`ORDER BY started_at DESC, id DESC`) pelos seguintes motivos:

1. **ISO 8601 ordena corretamente como texto:** o formato obrigatório `AAAA-MM-DDTHH:MM` preserva a ordem cronológica na comparação lexicográfica do SQLite, sem precisar de funções de data externas.
2. **Contrato consistente da API:** qualquer cliente que consuma `GET /api/patients/:id/encounters` (frontend web, `requests.http` ou futuros clientes) já recebe os atendimentos mais recentes primeiro, evitando duplicar lógica de ordenação.
3. **Melhor escalabilidade:** o motor SQLite é otimizado para ordenar conjuntos de registros antes de serializar o JSON, e no futuro basta criar um índice em `(patient_id, started_at)` sem alterar o frontend.

No frontend, apenas quando um novo atendimento é criado via `POST`, o `state.js` insere o item preservando a mesma ordenação (`startedAt DESC, id DESC`) para manter consistência imediata sem precisar recarregar a página.

---

## Diagrama do fluxo: evento → ação → estado → render → API

```text
                       ┌─────────────────────────────────────────────┐
                       │                 USUÁRIO / DOM               │
                       │  (clique em paciente, busca, envio de form) │
                       └──────────────────────┬──────────────────────┘
                                              │ 1. evento (click / input / submit)
                                              ▼
                       ┌─────────────────────────────────────────────┐
                       │                  app.js                     │
                       │   Orquestrador: escuta eventos e coordena   │
                       └──────┬───────────────────────────────┬──────┘
                              │ 2a. ação síncrona             │ 2b. chamada HTTP
                              │     (ex.: loading/filtro)     │     (somente via api.js)
                              ▼                               ▼
                       ┌─────────────────┐           ┌──────────────────────┐
                       │    state.js     │           │        api.js        │
                       │ Fonte única da  │◄──────────┤  fetch() -> Express  │
                       │ verdade + dados │ 4. ação   │  -> better-sqlite3   │
                       │    derivados    │ com dados │  (200/201/400/404)   │
                       └────────┬────────┘  ou erro  └──────────────────────┘
                                │ 5. notify(snapshot)
                                ▼
                       ┌─────────────────────────────────────────────┐
                       │                 render.js                   │
                       │  Função pura de apresentação (HTML + BEM)   │
                       └──────────────────────┬──────────────────────┘
                                              │ 6. atualiza o DOM
                                              ▼
                       ┌─────────────────────────────────────────────┐
                       │            TELA ATUALIZADA                  │
                       │  (O estado muda. A tela é consequência.)    │
                       └─────────────────────────────────────────────┘
```

---

## Autoavaliação (5 linhas)

1. No início, o principal ponto de atenção foi manter o fluxo unidirecional sem misturar chamadas `fetch` nem manipulação de DOM dentro de `state.js` ou `render.js`.
2. Destravamos o controle de contagem de atendimentos evitando salvar um contador fixo no banco e derivando o valor via `LEFT JOIN` no SQL e pelo array carregado no estado.
3. Também ajustamos o tratamento de `notes` vazio para salvar `NULL` no SQLite e desativamos a validação nativa do HTML (`novalidate`) nos formulários para exibir os erros reais retornados pela API.
4. No CSS, garantimos nomenclatura BEM no componente `.encounter-item`, uso exclusivo de design tokens e layout mobile-first (`min-width`) funcionando bem em `375px`.
5. Ao final, validamos todas as rotas de sucesso e erro com `requests.http` e confirmamos os três níveis funcionando de ponta a ponta.
