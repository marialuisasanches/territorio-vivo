-- Migração aditiva: histórico de visitas e checklist da próxima visita.
-- Não altera nem apaga nada da tabela familias (ela continua guardando a ficha mais recente).
--
-- ANTES de rodar no banco publicado: phpMyAdmin > selecione o banco > Exportar > Executar (backup).
-- Depois: aba Importar com este arquivo (conjunto de caracteres utf-8). Pode ser rodado mais de uma vez.
SET NAMES utf8mb4;

-- Uma linha por visita confirmada pelo ACS. Nunca é sobrescrita.
CREATE TABLE IF NOT EXISTS visitas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  familia_id INT NOT NULL,
  data DATE NOT NULL,
  idade INT NULL,
  mora_sozinho TINYINT(1) NOT NULL DEFAULT 0,
  sem_medicamento TINYINT(1) NOT NULL DEFAULT 0,
  sintoma VARCHAR(200) NOT NULL DEFAULT '',
  vacina_atrasada TINYINT(1) NOT NULL DEFAULT 0,
  resumo VARCHAR(400) NOT NULL DEFAULT '',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_familia_data (familia_id, data),
  CONSTRAINT fk_visitas_familia FOREIGN KEY (familia_id) REFERENCES familias(id) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4;

-- Itens do checklist marcados pelo ACS, sempre ligados à visita que os originou.
-- Uma nova visita gera um checklist novo; os itens antigos ficam guardados.
CREATE TABLE IF NOT EXISTS checklist (
  visita_id INT NOT NULL,
  chave VARCHAR(60) NOT NULL,
  concluido TINYINT(1) NOT NULL DEFAULT 0,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (visita_id, chave),
  CONSTRAINT fk_checklist_visita FOREIGN KEY (visita_id) REFERENCES visitas(id) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4;

-- 1) A ficha atual de cada família vira a primeira visita do histórico (sem duplicar).
INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
SELECT f.id, f.ultima_visita, f.idade, f.mora_sozinho, f.sem_medicamento, f.sintoma, f.vacina_atrasada, f.resumo
FROM familias f
WHERE NOT EXISTS (SELECT 1 FROM visitas v WHERE v.familia_id = f.id AND v.data = f.ultima_visita);

-- Conferência
SELECT (SELECT COUNT(*) FROM familias) AS familias, (SELECT COUNT(*) FROM visitas) AS visitas;
