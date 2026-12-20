-- Visitas ANTERIORES 100% FICTÍCIAS, para demonstrar o histórico e a comparação entre visitas.
-- Rodar DEPOIS de migracao_historico.sql. Só insere na tabela visitas; não altera as famílias.
-- Pode ser rodado mais de uma vez: cada bloco só insere se a família ainda não tem visita anterior.
SET NAMES utf8mb4;

-- Modelo de cada bloco: copia a família, muda o que era diferente na visita anterior
-- e data a visita N dias antes da última visita.

-- Maria das Dores: antes tinha o remédio e não relatava sintoma (duas visitas anteriores).
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 62 DAY), idade, 1, 0, '', 0, 'Idosa que mora sozinha, com o remédio de pressão em dia. Sem queixas.'
FROM familias f WHERE nome_ficticio = 'Maria das Dores'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 28 DAY), idade, 1, 0, '', 0, 'Idosa que mora sozinha. Remédio de pressão acabando; orientada a renovar a receita.'
FROM familias f WHERE nome_ficticio = 'Maria das Dores'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data = DATE_SUB(f.ultima_visita, INTERVAL 28 DAY));

-- Antônia Ribeiro: já estava sem medicamento; a falta de ar é nova.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 30 DAY), idade, 1, 1, '', 0, 'Idosa sozinha, sem o medicamento de uso contínuo. Sem outras queixas.'
FROM familias f WHERE nome_ficticio = 'Antônia Ribeiro'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Carlos Eduardo: falta de medicamento persistente.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 31 DAY), idade, 0, 1, '', 0, 'Relatou que a farmácia da UBS estava sem o medicamento de diabetes.'
FROM familias f WHERE nome_ficticio = 'Carlos Eduardo'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Luzia Pereira: dor de cabeça já relatada antes (persistência).
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 29 DAY), idade, 1, 0, 'dor de cabeça', 0, 'Idosa sozinha, relatou dor de cabeça há alguns dias.'
FROM familias f WHERE nome_ficticio = 'Luzia Pereira'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Ana Clara: vacina já estava atrasada (persistência).
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 33 DAY), idade, 0, 0, '', 1, 'Criança com vacina pendente; responsável orientada sobre a sala de vacina.'
FROM familias f WHERE nome_ficticio = 'Ana Clara (criança)'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Família Souza: a diarreia é nova.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 27 DAY), idade, 0, 0, '', 0, 'Moradores relataram vazamento de esgoto na rua, sem sintomas na família.'
FROM familias f WHERE nome_ficticio = 'Família Souza'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Sebastião Rocha: antes tinha o remédio.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 30 DAY), idade, 0, 0, '', 0, 'Em uso do remédio de colesterol, sem queixas.'
FROM familias f WHERE nome_ficticio = 'Sebastião Rocha'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Helena Martins: intervalo entre visitas aumentou e a dor nas costas é nova.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 21 DAY), idade, 1, 0, '', 0, 'Idosa sozinha, caminhando bem, sem queixas.'
FROM familias f WHERE nome_ficticio = 'Helena Martins'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- José Wellington: tinha febre antes; deixou de relatar.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 30 DAY), idade, 0, 0, 'febre', 0, 'Relatou febre há dois dias; orientado a procurar a UBS.'
FROM familias f WHERE nome_ficticio = 'José Wellington'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Rita Alves: acompanhamento estável.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 28 DAY), idade, 0, 0, '', 0, 'Gestante em acompanhamento regular, pré-natal em dia.'
FROM familias f WHERE nome_ficticio = 'Rita Alves'
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Demais famílias dos bairros de exemplo: uma visita anterior por regra simples,
-- para que a comparação apareça em todo o território.
-- a) Sem medicamento hoje e id par: antes tinha o medicamento.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 30 + MOD(id, 15) DAY), idade, mora_sozinho, 0, '', vacina_atrasada, 'Medicamento de uso contínuo em dia na visita anterior.'
FROM familias f WHERE sem_medicamento = 1 AND MOD(id, 2) = 0 AND id > 19
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);
-- b) Com sintoma hoje e id múltiplo de 3: o mesmo sintoma já tinha sido relatado.
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 28 + MOD(id, 10) DAY), idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, 'Mesmo sintoma já relatado na visita anterior.'
FROM familias f WHERE sintoma <> '' AND MOD(id, 3) = 0 AND id > 19
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);
-- c) Parte das demais: visita anterior igual à atual (situação estável).
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT id, DATE_SUB(ultima_visita, INTERVAL 30 + MOD(id, 12) DAY), idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, 'Acompanhamento de rotina, sem mudanças em relação à visita atual.'
FROM familias f WHERE MOD(id, 4) = 1 AND id > 19
  AND NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data < f.ultima_visita);

-- Conferência
SELECT SUM(cnt) AS visitas, COUNT(*) AS familias_com_visita, SUM(cnt > 1) AS familias_com_mais_de_uma_visita
FROM (SELECT familia_id, COUNT(*) AS cnt FROM visitas GROUP BY familia_id) t;
