<?php
// GET -> diagnóstico rápido da hospedagem: PHP, extensões, config, banco e chave da IA.
// Abra https://SEUDOMINIO/api/saude.php no navegador. Não mostra segredos.
require_once __DIR__ . '/lib/db.php';

$r = ['php' => PHP_VERSION];
foreach (['curl', 'pdo_mysql', 'mbstring', 'openssl'] as $ext) $r['ext_' . $ext] = extension_loaded($ext);

$r['config'] = file_exists(__DIR__ . '/config.php');
if ($r['config']) {
  $c = config();
  $chave = (string)($c['gemini_key'] ?? '');
  $r['gemini_chave_preenchida'] = $chave !== '' && !str_contains($chave, 'COLE_SUA');
  $r['gemini_modelo'] = $c['gemini_model'] ?? null;
  try {
    $r['banco'] = 'ok';
    $r['familias'] = (int)db()->query('SELECT COUNT(*) FROM familias')->fetchColumn();
    $r['coluna_bairro'] = tem_coluna_bairro(); // false = falta rodar migracao_bairro.sql
    $r['historico'] = tem_tabela('visitas') && tem_tabela('checklist'); // false = falta rodar migracao_historico.sql
    if ($r['historico']) $r['visitas'] = (int)db()->query('SELECT COUNT(*) FROM visitas')->fetchColumn();
  } catch (PDOException $e) {
    $r['banco'] = 'erro: ' . $e->getMessage(); // a mensagem do PDO não inclui a senha
  }
}
responder($r);
