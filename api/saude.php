<?php
// GET -> diagnostico rapido da hospedagem: PHP, extensoes, config, banco e chave da IA.
// Abra https://SEUDOMINIO/api/saude.php no navegador. Nao mostra segredos.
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
  } catch (PDOException $e) {
    $r['banco'] = 'erro: ' . $e->getMessage(); // a mensagem do PDO nao inclui a senha
  }
}
responder($r);
