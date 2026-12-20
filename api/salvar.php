<?php
require_once __DIR__ . '/lib/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(['erro' => 'Use POST'], 405);
$f = corpo_json();

$st = db()->prepare(
  'INSERT INTO familias (nome_ficticio, idade, rua, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo, ultima_visita)
   VALUES (?,?,?,?,?,?,?,?, CURDATE())'
);
$st->execute([
  mb_substr((string)($f['nome_ficticio'] ?? 'Não informado'), 0, 120),
  isset($f['idade']) && $f['idade'] !== '' ? (int)$f['idade'] : null,
  mb_substr((string)($f['rua'] ?? ''), 0, 160),
  !empty($f['mora_sozinho']) ? 1 : 0,
  !empty($f['sem_medicamento']) ? 1 : 0,
  mb_substr((string)($f['sintoma'] ?? ''), 0, 200),
  !empty($f['vacina_atrasada']) ? 1 : 0,
  mb_substr((string)($f['resumo'] ?? ''), 0, 400),
]);
responder(['id' => (int)db()->lastInsertId()], 201);
