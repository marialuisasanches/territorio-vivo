<?php
require_once __DIR__ . '/http.php';

function db(): PDO {
  static $pdo = null;
  if ($pdo === null) {
    $c = config()['db'];
    $pdo = new PDO(
      "mysql:host={$c['host']};dbname={$c['name']};charset=utf8mb4",
      $c['user'], $c['pass'],
      [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
    );
  }
  return $pdo;
}

// A coluna bairro chega por migração (migracao_bairro.sql). Enquanto ela não existir
// no banco, os endpoints continuam funcionando como antes, só sem o bairro.
function tem_coluna_bairro(): bool {
  static $tem = null;
  if ($tem === null) $tem = (bool)db()->query("SHOW COLUMNS FROM familias LIKE 'bairro'")->fetch();
  return $tem;
}

// As tabelas visitas e checklist chegam por migração (migracao_historico.sql).
// Sem elas, tudo continua funcionando como antes, só sem histórico e sem checklist.
function tem_tabela(string $nome): bool {
  static $cache = [];
  if (!array_key_exists($nome, $cache)) {
    $st = db()->prepare('SHOW TABLES LIKE ?');
    $st->execute([$nome]);
    $cache[$nome] = (bool)$st->fetch();
  }
  return $cache[$nome];
}

// Só aceita nomes da lista oficial de bairros; qualquer outro valor vira NULL.
function bairro_valido($b): ?string {
  require_once __DIR__ . '/bairros.php';
  $b = trim((string)($b ?? ''));
  return in_array($b, BAIRROS_RIO, true) ? $b : null;
}
