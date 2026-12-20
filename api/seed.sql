-- 15 familias 100% FICTICIAS para a demonstracao
INSERT INTO familias (nome_ficticio, idade, rua, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo, ultima_visita) VALUES
('Maria das Dores', 78, 'Rua das Flores', 1, 1, 'tontura', 0, 'Idosa que mora sozinha, sem o remedio de pressao ha uma semana, relatou tontura.', DATE_SUB(CURDATE(), INTERVAL 5 DAY)),
('Joao Batista', 71, 'Rua das Flores', 1, 0, '', 0, 'Idoso que mora sozinho, sem queixas no momento.', DATE_SUB(CURDATE(), INTERVAL 41 DAY)),
('Ana Clara (crianca)', 3, 'Rua das Flores', 0, 0, '', 1, 'Crianca com vacinas em atraso.', DATE_SUB(CURDATE(), INTERVAL 12 DAY)),
('Carlos Eduardo', 54, 'Beco do Valao', 0, 1, '', 0, 'Dificuldade para buscar medicamento de diabetes na farmacia.', DATE_SUB(CURDATE(), INTERVAL 20 DAY)),
('Luzia Pereira', 66, 'Beco do Valao', 1, 0, 'dor de cabeca', 0, 'Idosa sozinha com dor de cabeca frequente.', DATE_SUB(CURDATE(), INTERVAL 35 DAY)),
('Familia Souza', 38, 'Beco do Valao', 0, 0, 'diarreia', 0, 'Moradores relatam esgoto exposto e diarreia entre as criancas.', DATE_SUB(CURDATE(), INTERVAL 8 DAY)),
('Rita Alves', 29, 'Travessa do Mercado', 0, 0, '', 0, 'Gestante em acompanhamento regular, sem queixas.', DATE_SUB(CURDATE(), INTERVAL 10 DAY)),
('Pedro Henrique', 8, 'Travessa do Mercado', 0, 0, '', 1, 'Crianca com reforco de vacina pendente.', DATE_SUB(CURDATE(), INTERVAL 15 DAY)),
('Antonia Ribeiro', 83, 'Travessa do Mercado', 1, 1, 'falta de ar', 0, 'Idosa sozinha, sem medicamento e com falta de ar.', DATE_SUB(CURDATE(), INTERVAL 52 DAY)),
('Jose Wellington', 47, 'Rua Nova', 0, 0, '', 0, 'Sem necessidades identificadas na visita.', DATE_SUB(CURDATE(), INTERVAL 7 DAY)),
('Marlene Costa', 69, 'Rua Nova', 1, 0, '', 0, 'Idosa que mora sozinha, bem disposta.', DATE_SUB(CURDATE(), INTERVAL 60 DAY)),
('Familia Lima', 34, 'Rua Nova', 0, 0, 'febre', 0, 'Moradores relatam agua parada no terreno ao lado e febre em um adolescente.', DATE_SUB(CURDATE(), INTERVAL 6 DAY)),
('Sebastiao Rocha', 62, 'Alameda do Sol', 0, 1, '', 0, 'Sem acesso ao remedio de colesterol ha duas semanas.', DATE_SUB(CURDATE(), INTERVAL 33 DAY)),
('Beatriz Nunes', 2, 'Alameda do Sol', 0, 0, '', 1, 'Bebe com vacinas atrasadas.', DATE_SUB(CURDATE(), INTERVAL 45 DAY)),
('Helena Martins', 74, 'Alameda do Sol', 1, 0, 'dores nas costas', 0, 'Idosa sozinha com dores nas costas ao caminhar.', DATE_SUB(CURDATE(), INTERVAL 70 DAY));
