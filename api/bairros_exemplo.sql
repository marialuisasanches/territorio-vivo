SET NAMES utf8mb4;
-- Bairros de exemplo para as famílias fictícias (rodar depois de migracao_bairro.sql).
-- Só preenche a coluna bairro, por rua; não altera nenhum outro dado.
-- Cada bairro precisa de pelo menos 5 famílias para aparecer colorido no mapa.
UPDATE familias SET bairro = 'Campo Grande' WHERE rua IN ('Alameda do Sol', 'Rua Nova');
UPDATE familias SET bairro = 'Bangu' WHERE rua IN ('Beco do Valão', 'Travessa do Mercado');
UPDATE familias SET bairro = 'Realengo' WHERE rua = 'Rua das Flores';
SELECT bairro, COUNT(*) AS familias, SUM(DATEDIFF(CURDATE(), ultima_visita) >= 30) AS sem_visita_30_dias
FROM familias GROUP BY bairro;
