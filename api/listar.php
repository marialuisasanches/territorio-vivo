<?php
// GET -> famílias com prioridade, nível, motivos e dias sem visita.
// Com a migracao_historico.sql: cada família traz também o histórico de visitas
// (da mais recente para a mais antiga) e o checklist marcado pelo ACS na visita mais recente.
// São só 3 consultas, qualquer que seja o número de famílias.
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/prioridade.php';

$linhas = db()->query(
  'SELECT *, DATEDIFF(CURDATE(), ultima_visita) AS dias_sem_visita FROM familias'
)->fetchAll();

$com_historico = tem_tabela('visitas');
$visitas = [];
$marcados = [];
if ($com_historico) {
  foreach (db()->query('SELECT * FROM visitas ORDER BY data DESC, id DESC') as $v) {
    $visitas[(int)$v['familia_id']][] = [
      'id' => (int)$v['id'],
      'data' => $v['data'],
      'idade' => $v['idade'] !== null ? (int)$v['idade'] : null,
      'mora_sozinho' => (bool)$v['mora_sozinho'],
      'sem_medicamento' => (bool)$v['sem_medicamento'],
      'sintoma' => $v['sintoma'],
      'vacina_atrasada' => (bool)$v['vacina_atrasada'],
      'resumo' => $v['resumo'],
    ];
  }
  if (tem_tabela('checklist')) {
    foreach (db()->query('SELECT visita_id, chave FROM checklist WHERE concluido = 1') as $c) {
      $marcados[(int)$c['visita_id']][] = $c['chave'];
    }
  }
}

$saida = [];
foreach ($linhas as $l) {
  $l['id'] = (int)$l['id'];
  $l['idade'] = $l['idade'] !== null ? (int)$l['idade'] : null;
  $l['dias_sem_visita'] = (int)$l['dias_sem_visita'];
  $l['bairro'] = $l['bairro'] ?? null; // null também antes da migracao_bairro.sql
  foreach (['mora_sozinho', 'sem_medicamento', 'vacina_atrasada'] as $b) $l[$b] = (bool)$l[$b];
  unset($l['criado_em']);
  $hist = $visitas[$l['id']] ?? [];
  $l['visitas'] = $com_historico ? $hist : null; // null = histórico ainda não disponível no banco
  $l['checklist'] = $hist ? ($marcados[$hist[0]['id']] ?? []) : [];
  $saida[] = $l + calcular_prioridade($l);
}
usort($saida, fn($a, $b) => $b['prioridade'] <=> $a['prioridade'] ?: $b['dias_sem_visita'] <=> $a['dias_sem_visita']);
responder($saida);
