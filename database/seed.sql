-- Dados ficticios. Nenhum dado real de paciente pode entrar aqui.
INSERT INTO patients (name, birth_date, national_id, active) VALUES
  ('Ana Beatriz Nogueira',   '1991-03-14', '700012345678901', 1),
  ('Carlos Eduardo Matias',  '1978-11-02', '700012345678902', 1),
  ('Dulcineia Rocha Lima',   '1955-07-23', '700012345678903', 1),
  ('Eduardo Vasconcelos',    '2003-01-09', '700012345678904', 0),
  ('Fernanda Passos Alves',  '1986-09-30', '700012345678905', 1),
  ('Gustavo Rios Camelo',    '1999-05-17', '700012345678906', 1),
  ('Helena Marques Sa',      '1968-12-05', '700012345678907', 0),
  ('Igor Bastos Teixeira',   '1994-08-21', '700012345678908', 1);

-- Atendimentos ficticios iniciais para demonstracao do prontuario.
INSERT INTO encounters (patient_id, started_at, chief_complaint, notes) VALUES
  (1, '2026-08-15T14:20', 'Cefaleia persistente ha dois dias', 'Orientada hidratacao, repouso e retorno em 7 dias.'),
  (1, '2026-08-22T09:10', 'Retorno para reavaliacao de cefaleia', 'Melhora completa do quadro. Sem novas queixas.'),
  (2, '2026-08-18T11:00', 'Afericao de pressao arterial e renovacao de receita', 'PA 120x80 mmHg. Receita renovada por 90 dias.'),
  (5, '2026-08-20T16:45', 'Tosse seca leve sem febre', NULL);
