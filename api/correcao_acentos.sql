-- Corrige a acentuação dos dados fictícios já gravados no banco publicado.
-- Só altera textos; não muda estrutura, ids, datas nem marcações. Pode ser rodado mais de uma vez.
-- phpMyAdmin: selecione o banco, aba Importar, escolha este arquivo (conjunto de caracteres: utf-8).
SET NAMES utf8mb4;

UPDATE familias SET nome_ficticio = 'João Batista' WHERE nome_ficticio = 'Joao Batista';
UPDATE familias SET nome_ficticio = 'Ana Clara (criança)' WHERE nome_ficticio = 'Ana Clara (crianca)';
UPDATE familias SET nome_ficticio = 'Família Souza' WHERE nome_ficticio = 'Familia Souza';
UPDATE familias SET nome_ficticio = 'Antônia Ribeiro' WHERE nome_ficticio = 'Antonia Ribeiro';
UPDATE familias SET nome_ficticio = 'José Wellington' WHERE nome_ficticio = 'Jose Wellington';
UPDATE familias SET nome_ficticio = 'Família Lima' WHERE nome_ficticio = 'Familia Lima';
UPDATE familias SET nome_ficticio = 'Sebastião Rocha' WHERE nome_ficticio = 'Sebastiao Rocha';
UPDATE familias SET rua = 'Beco do Valão' WHERE rua = 'Beco do Valao';
UPDATE familias SET sintoma = 'dor de cabeça' WHERE sintoma = 'dor de cabeca';
UPDATE familias SET resumo = 'Idosa que mora sozinha, sem o remédio de pressão há uma semana, relatou tontura.' WHERE resumo = 'Idosa que mora sozinha, sem o remedio de pressao ha uma semana, relatou tontura.';
UPDATE familias SET resumo = 'Criança com vacinas em atraso.' WHERE resumo = 'Crianca com vacinas em atraso.';
UPDATE familias SET resumo = 'Dificuldade para buscar medicamento de diabetes na farmácia.' WHERE resumo = 'Dificuldade para buscar medicamento de diabetes na farmacia.';
UPDATE familias SET resumo = 'Idosa sozinha com dor de cabeça frequente.' WHERE resumo = 'Idosa sozinha com dor de cabeca frequente.';
UPDATE familias SET resumo = 'Moradores relatam esgoto exposto e diarreia entre as crianças.' WHERE resumo = 'Moradores relatam esgoto exposto e diarreia entre as criancas.';
UPDATE familias SET resumo = 'Criança com reforço de vacina pendente.' WHERE resumo = 'Crianca com reforco de vacina pendente.';
UPDATE familias SET resumo = 'Moradores relatam água parada no terreno ao lado e febre em um adolescente.' WHERE resumo = 'Moradores relatam agua parada no terreno ao lado e febre em um adolescente.';
UPDATE familias SET resumo = 'Sem acesso ao remédio de colesterol há duas semanas.' WHERE resumo = 'Sem acesso ao remedio de colesterol ha duas semanas.';
UPDATE familias SET resumo = 'Bebê com vacinas atrasadas.' WHERE resumo = 'Bebe com vacinas atrasadas.';
