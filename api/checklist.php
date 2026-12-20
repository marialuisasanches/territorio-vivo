<?php
// POST { visita_id, chave, concluido } -> o ACS marca (ou desmarca) um item do checklist da próxima visita.
// Os itens são gerados no front a partir do histórico; aqui só fica guardado o que o ACS confirmou.
// Nada é marcado como resolvido automaticamente.
require_once __DIR__ . '/lib/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(['erro' => 'Use POST'], 405);
if (!tem_tabela('checklist')) {
  responder(['erro' => 'O banco ainda não tem o checklist. Rode a migracao_historico.sql no phpMyAdmin.'], 503);
}
$f = corpo_json();
$visita = (int)($f['visita_id'] ?? 0);
$chave = (string)($f['chave'] ?? '');
$concluido = !empty($f['concluido']) ? 1 : 0;
if (!preg_match('/^[a-z0-9_:-]{1,60}$/', $chave)) responder(['erro' => 'Item do checklist inválido.'], 400);

$existe = db()->prepare('SELECT COUNT(*) FROM visitas WHERE id = ?');
$existe->execute([$visita]);
if (!(int)$existe->fetchColumn()) responder(['erro' => 'Visita não encontrada. Atualize a página.'], 404);

db()->prepare(
  'INSERT INTO checklist (visita_id, chave, concluido) VALUES (?, ?, ?)
   ON DUPLICATE KEY UPDATE concluido = VALUES(concluido)'
)->execute([$visita, $chave, $concluido]);
responder(['visita_id' => $visita, 'chave' => $chave, 'concluido' => (bool)$concluido]);
