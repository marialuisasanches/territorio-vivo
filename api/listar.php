<?php
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/prioridade.php';

$linhas = db()->query(
  'SELECT *, DATEDIFF(CURDATE(), ultima_visita) AS dias_sem_visita FROM familias'
)->fetchAll();

$saida = [];
foreach ($linhas as $l) {
  $l['id'] = (int)$l['id'];
  $l['idade'] = $l['idade'] !== null ? (int)$l['idade'] : null;
  $l['dias_sem_visita'] = (int)$l['dias_sem_visita'];
  $l['bairro'] = $l['bairro'] ?? null; // null também antes da migracao_bairro.sql
  foreach (['mora_sozinho', 'sem_medicamento', 'vacina_atrasada'] as $b) $l[$b] = (bool)$l[$b];
  $saida[] = $l + calcular_prioridade($l);
}
usort($saida, fn($a, $b) => $b['prioridade'] <=> $a['prioridade'] ?: $b['dias_sem_visita'] <=> $a['dias_sem_visita']);
responder($saida);
