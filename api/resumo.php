<?php
// GET -> resumo do território a partir de indicadores agregados do banco.
// Privacidade: a IA recebe só contagens e nomes de bairros oficiais com 5+ famílias.
//   Nunca nomes de pessoas, ruas, idades ou relatos.
// Sem invenção: se o texto da IA citar um número que não está nos indicadores, o texto
//   é descartado e vale o resumo feito por regras. Se a IA falhar, também vale o resumo por regras.
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/prioridade.php';
require_once __DIR__ . '/lib/identidade.php';
require_once __DIR__ . '/lib/gemini.php';

const LIMITE_SILENCIO = 30; // mesmo limite das Zonas de Silêncio
const LIMITE_LONGO = 60;
const MINIMO_BAIRRO = 5;    // mesmo mínimo do mapa (privacidade)

$linhas = db()->query('SELECT *, DATEDIFF(CURDATE(), ultima_visita) AS dias_sem_visita FROM familias')->fetchAll();

$ind = [
  'familias' => 0, 'sem_visita_30_dias' => 0, 'sem_visita_60_dias' => 0,
  'prioridade_alta' => 0, 'prioridade_media' => 0, 'prioridade_baixa' => 0,
  'prioridade_alta_e_sem_visita' => 0, 'maior_tempo_sem_visita_dias' => 0,
  'sem_medicamento' => 0, 'vacina_atrasada' => 0, 'idosos_morando_sozinhos' => 0, 'familias_com_sintoma_relatado' => 0,
  'ruas_com_concentracao' => 0, 'familias_sem_bairro' => 0,
];
$ruas = [];
$bairros = [];
foreach ($linhas as $l) {
  $dias = (int)$l['dias_sem_visita'];
  $l['dias_sem_visita'] = $dias;
  $p = calcular_prioridade($l);
  $silencio = $dias >= LIMITE_SILENCIO;
  $alta = $p['nivel'] === 'alto';

  $ind['familias']++;
  if ($silencio) $ind['sem_visita_30_dias']++;
  if ($dias >= LIMITE_LONGO) $ind['sem_visita_60_dias']++;
  $ind['prioridade_' . ['alto' => 'alta', 'medio' => 'media', 'baixo' => 'baixa'][$p['nivel']]]++;
  if ($alta && $silencio) $ind['prioridade_alta_e_sem_visita']++;
  $ind['maior_tempo_sem_visita_dias'] = max($ind['maior_tempo_sem_visita_dias'], $dias);
  if (!empty($l['sem_medicamento'])) $ind['sem_medicamento']++;
  if (!empty($l['vacina_atrasada'])) $ind['vacina_atrasada']++;
  if (!empty($l['mora_sozinho']) && (int)($l['idade'] ?? 0) >= 60) $ind['idosos_morando_sozinhos']++;
  if (trim((string)($l['sintoma'] ?? '')) !== '') $ind['familias_com_sintoma_relatado']++;

  // Rua "em concentração": 2+ famílias em atenção (sem visita recente ou prioridade alta).
  $kr = chave_rua((string)$l['rua']);
  if ($kr !== '' && ($silencio || $alta)) $ruas[$kr] = ($ruas[$kr] ?? 0) + 1;

  $b = trim((string)($l['bairro'] ?? ''));
  if ($b === '') { $ind['familias_sem_bairro']++; continue; }
  $bairros[$b]['total'] = ($bairros[$b]['total'] ?? 0) + 1;
  $bairros[$b]['sem_visita_30_dias'] = ($bairros[$b]['sem_visita_30_dias'] ?? 0) + ($silencio ? 1 : 0);
}
$ind['ruas_com_concentracao'] = count(array_filter($ruas, fn($n) => $n >= 2));
$ind['percentual_sem_visita_30_dias'] = $ind['familias'] ? (int)round(100 * $ind['sem_visita_30_dias'] / $ind['familias']) : 0;

$ind['bairros'] = [];
foreach ($bairros as $nome => $b) {
  if ($b['total'] < MINIMO_BAIRRO) continue; // privacidade: bairro com poucas famílias não aparece
  $ind['bairros'][] = $b + ['bairro' => $nome, 'percentual_sem_visita' => (int)round(100 * $b['sem_visita_30_dias'] / $b['total'])];
}
usort($ind['bairros'], fn($a, $b) => $b['percentual_sem_visita'] <=> $a['percentual_sem_visita']);
$ind['limite_dias'] = LIMITE_SILENCIO;
$ind['limite_longo_dias'] = LIMITE_LONGO;
$ind['minimo_familias_por_bairro'] = MINIMO_BAIRRO;

// ---------------------------------------------------------------------------
// Resumo por regras (sempre disponível, sem IA).
function qtd(int $n, string $um, string $varios): string { return $n . ' ' . ($n === 1 ? $um : $varios); }

function resumo_regras(array $i): string {
  if (!$i['familias']) return 'Ainda não há famílias registradas no território.';
  $t = [];
  $t[] = 'O território tem ' . qtd($i['familias'], 'família acompanhada', 'famílias acompanhadas') . '.';
  $t[] = qtd($i['sem_visita_30_dias'], 'está', 'estão') . " sem visita há {$i['limite_dias']} dias ou mais ({$i['percentual_sem_visita_30_dias']}%)"
    . ($i['sem_visita_60_dias'] ? ', ' . qtd($i['sem_visita_60_dias'], 'delas', 'delas') . " há {$i['limite_longo_dias']} dias ou mais" : '')
    . '. O maior intervalo sem visita é de ' . qtd($i['maior_tempo_sem_visita_dias'], 'dia', 'dias') . '.';
  $t[] = qtd($i['prioridade_alta'], 'família tem', 'famílias têm') . ' prioridade alta'
    . ($i['prioridade_alta'] ? ', e ' . $i['prioridade_alta_e_sem_visita'] . ' ' . ($i['prioridade_alta_e_sem_visita'] === 1 ? 'delas também está' : 'delas também estão') . ' sem visita recente' : '') . '.';
  $fatores = array_filter([
    'sem acesso a medicamento de uso contínuo' => $i['sem_medicamento'],
    'com vacinação atrasada' => $i['vacina_atrasada'],
    'com sintoma relatado' => $i['familias_com_sintoma_relatado'],
    'com pessoa idosa morando sozinha' => $i['idosos_morando_sozinhos'],
  ]);
  arsort($fatores);
  if ($fatores) {
    $t[] = 'Fatores de atenção mais frequentes, em número de famílias: ' . implode('; ', array_map(fn($k, $n) => "$n $k", array_keys($fatores), $fatores)) . '.';
  }
  if ($i['ruas_com_concentracao']) {
    $t[] = qtd($i['ruas_com_concentracao'], 'rua concentra', 'ruas concentram') . ' 2 ou mais famílias em atenção.';
  }
  if ($i['bairros']) {
    $t[] = 'Por bairro (com pelo menos ' . $i['minimo_familias_por_bairro'] . ' famílias): ' . implode('; ', array_map(
      fn($b) => "{$b['bairro']}, {$b['sem_visita_30_dias']} de {$b['total']} sem visita recente ({$b['percentual_sem_visita']}%)",
      $i['bairros'])) . '.';
  }
  if ($i['familias_sem_bairro']) $t[] = qtd($i['familias_sem_bairro'], 'família ainda não tem', 'famílias ainda não têm') . ' bairro atribuído.';
  if ($i['prioridade_alta_e_sem_visita']) {
    $t[] = 'Sugestão para a equipe avaliar: começar a busca ativa pelas famílias com prioridade alta e sem visita recente.';
  }
  return implode(' ', $t);
}

// Todos os números que o texto da IA pode citar (os indicadores e seus percentuais).
function numeros_permitidos(array $i): array {
  $ok = [];
  array_walk_recursive($i, function ($v) use (&$ok) { if (is_int($v)) $ok[(string)$v] = true; });
  $ok['2'] = true; // "2 ou mais famílias" (critério de concentração por rua)
  return $ok;
}

$regras = resumo_regras($ind);
$saida = ['fonte' => 'regras', 'texto' => $regras, 'indicadores' => $ind, 'aviso' => ''];

if ($ind['familias'] > 0) {
  $instrucoes = <<<TXT
Você escreve um resumo curto para uma equipe de Saúde da Família, em português do Brasil, com acentuação correta.
Use SOMENTE os indicadores agregados em JSON enviados na mensagem. Eles não contêm nomes de pessoas nem endereços.
Regras:
- 3 a 5 frases, tom neutro e objetivo, números escritos em algarismos.
- Não invente números, causas, nomes, diagnósticos ou tendências que não estejam nos indicadores.
- Não faça recomendação clínica nem prescrição. No máximo, termine com uma sugestão operacional para a equipe avaliar
  (por exemplo, priorizar a busca ativa de famílias com prioridade alta e sem visita recente).
- "sem visita recente" significa sem visita há limite_dias dias ou mais.
TXT;
  $schema = ['type' => 'OBJECT', 'properties' => ['resumo' => ['type' => 'STRING']], 'required' => ['resumo']];
  $r = ia_tentar($instrucoes, json_encode($ind, JSON_UNESCAPED_UNICODE), $schema, 25);

  $texto = trim((string)($r['json']['resumo'] ?? ''));
  if (!$r['ok'] || $texto === '') {
    $saida['aviso'] = 'A IA não respondeu agora. Este é o resumo feito por regras, com os mesmos dados.';
  } else {
    preg_match_all('/\d+(?:[.,]\d+)?/', $texto, $m);
    $permitidos = numeros_permitidos($ind);
    $estranhos = array_filter($m[0], fn($n) => !isset($permitidos[$n]));
    if ($estranhos) {
      error_log('[territorio-vivo] resumo da IA descartado, números fora dos indicadores: ' . implode(', ', $estranhos));
      $saida['aviso'] = 'O texto da IA citou um número que não está nos dados e foi descartado. Este é o resumo feito por regras.';
    } else {
      $saida['fonte'] = 'ia';
      $saida['texto'] = mb_substr($texto, 0, 1200);
    }
  }
}

responder($saida);
