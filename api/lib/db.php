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
