<?php
// POST { id, bairro } -> atribui (ou remove, com bairro vazio) o bairro oficial de uma família.
// Serve para o ACS atribuir manualmente o bairro das famílias já cadastradas.
// Não mexe na data da última visita nem em nenhum outro campo.
require_once __DIR__ . '/lib/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(['erro' => 'Use POST'], 405);
if (!tem_coluna_bairro()) {
  responder(['erro' => 'O banco ainda não tem o campo bairro. Rode a migracao_bairro.sql no phpMyAdmin.'], 503);
}
$f = corpo_json();
$id = (int)($f['id'] ?? 0);
$texto = trim((string)($f['bairro'] ?? ''));
$bairro = bairro_valido($texto);
if ($texto !== '' && $bairro === null) responder(['erro' => 'Bairro fora da lista oficial do Rio de Janeiro.'], 400);

$existe = db()->prepare('SELECT COUNT(*) FROM familias WHERE id = ?');
$existe->execute([$id]);
if (!(int)$existe->fetchColumn()) responder(['erro' => 'Família não encontrada. Atualize a página.'], 404);

db()->prepare('UPDATE familias SET bairro = ? WHERE id = ?')->execute([$bairro, $id]);
responder(['id' => $id, 'bairro' => $bairro]);
