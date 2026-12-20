-- Migração aditiva: acrescenta o bairro (oficial, do IPP) à tabela familias.
-- Não altera nem apaga nenhum dado: as famílias existentes ficam com bairro vazio (NULL)
-- até o ACS atribuir um bairro manualmente no Painel.
--
-- ANTES de rodar no banco publicado: phpMyAdmin > selecione o banco > aba Exportar > Executar
-- (guarde o .sql baixado como backup).
-- Depois: aba SQL (ou Importar) com este arquivo. Se aparecer "Duplicate column name 'bairro'",
-- a migração já tinha sido feita e não há nada a fazer.
ALTER TABLE familias ADD COLUMN bairro VARCHAR(60) NULL DEFAULT NULL AFTER rua;
