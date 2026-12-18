# Registro de Uso de IA — Atividade 01 (Mini-Prontuário)

Registro das interações relevantes com assistente de IA seguindo o protocolo **V.E.R.M.** (Verifica, Explica, Reduz, Marca) do *Guia de Bolso — Programar com IA*.

---

## Interação 1
- **Ferramenta:** Antigravity (Gemini)
- **Objetivo:** Definir a tabela `encounters` em `database/schema.sql` e popular atendimentos fictícios em `database/seed.sql`.
- **Decisão:** aceita — mantido apenas SQL explícito com `FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE`, sem ORM.
- **Validei:** rodei `npm run db:reset` e conferi a criação das tabelas e inserção dos registros.

## Interação 2
- **Ferramenta:** Antigravity (Gemini)
- **Objetivo:** Implementar as rotas `GET/POST /api/patients` e `GET/POST /api/patients/:id/encounters` em `src/server.ts` com validações, SQL parametrizado e status HTTP (`200`, `201`, `400`, `404`, `409`).
- **Decisão:** aceita com revisão — conferi que não foi adicionada nenhuma biblioteca extra (sem Zod, sem ORM, sem `body-parser`), que todo SQL usa `?` e que `notes` vazio vira `null`.
- **Validei:** rodei `npm run check` (`tsc --noEmit`) e testei todos os cenários de sucesso e erro em `requests.http` e via requisições HTTP reais.

## Interação 3
- **Ferramenta:** Antigravity (Gemini)
- **Objetivo:** Completar a arquitetura reativa do frontend (`api.js`, `state.js`, `render.js`, `app.js`) com visão de detalhe do paciente, formulário de novo atendimento, tratamento de erro `404` e contagem derivada de atendimentos.
- **Decisão:** aceita após revisão — confirmei que `fetch` só existe em `api.js`, que `state.js` não toca no DOM, que datas são formatadas com `split` sem lib externa e que a contagem é sempre derivada.
- **Validei:** subi o servidor com `npm run dev` e testei navegação, criação de paciente/atendimento, erros `400`/`404` e atualização automática da contagem no cartão.

## Interação 4
- **Ferramenta:** Antigravity (Gemini)
- **Objetivo:** Estilizar `.patient-list`, `.patient-card--inactive` e o componente `.encounter-item` em BEM com tokens e mobile-first (`min-width`).
- **Decisão:** aceita — conferi ausência de valores mágicos de cor/espaçamento e ausência de `max-width`.
- **Validei:** conferi o layout em largura `375px` e desktop (`>= 768px` e `>= 1200px`).
