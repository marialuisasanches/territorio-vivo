<?php
// Regras transparentes de prioridade. Nada de caixa-preta: cada ponto tem um motivo explicado.
function calcular_prioridade(array $f): array {
  $pontos = 0;
  $motivos = [];
  if (!empty($f['mora_sozinho'])) {
    $pontos += 2;
    $motivos[] = 'Mora sozinho(a)';
    if (($f['idade'] ?? 0) >= 60) { $pontos += 1; $motivos[] = 'Pessoa idosa vivendo sem companhia'; }
  }
  if (!empty($f['sem_medicamento'])) { $pontos += 3; $motivos[] = 'Sem acesso a medicamento de uso contínuo'; }
  if (!empty($f['sintoma'])) { $pontos += 2; $motivos[] = 'Sintoma recente relatado: ' . $f['sintoma']; }
  if (!empty($f['vacina_atrasada'])) { $pontos += 2; $motivos[] = 'Vacinação atrasada'; }
  if (($f['dias_sem_visita'] ?? 0) >= 30) { $pontos += 1; $motivos[] = 'Sem visita há ' . $f['dias_sem_visita'] . ' dias'; }

  $nivel = $pontos >= 5 ? 'alto' : ($pontos >= 3 ? 'medio' : 'baixo');
  if (!$motivos) $motivos[] = 'Nenhum fator de atenção identificado';
  return ['prioridade' => $pontos, 'nivel' => $nivel, 'motivos' => $motivos];
}
