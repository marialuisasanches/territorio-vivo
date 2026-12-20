<?php
// POST {pergunta} -> resposta do Assistente Territorial, montada com dados do banco.
//
// Fluxo: pergunta -> intenção (lista fechada, lib/assistente.php) -> consulta pré-definida e
// parametrizada no MySQL -> resposta montada por regras, com os números da consulta.
// - A IA só ajuda a entender a pergunta. Ela não vê dados das famílias, não escreve SQL e não
//   escreve a resposta: todo número e todo nome da resposta saem da consulta.
// - Somente leitura: este endpoint não altera nem apaga nada.
// - Relatos guardados nunca são enviados à IA, então não podem virar instrução para ela.
// - Totais por bairro só aparecem para bairros com 5+ famílias (mesmo critério do mapa).
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/prioridade.php';
require_once __DIR__ . '/lib/assistente.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(['erro' => 'Use POST'], 405);

$pergunta = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string)(corpo_json()['pergunta'] ?? '')));
if ($pergunta === '') responder(['erro' => 'Escreva uma pergunta sobre o território.'], 400);
if (mb_strlen($pergunta) > 300) responder(['erro' => 'Pergunta muito longa (máximo de 300 caracteres).'], 400);

const SILENCIO = 30;     // mesmo limite das Zonas de Silêncio
const MIN_BAIRRO = 5;    // privacidade: totais por bairro só com 5+ famílias
const MAX_ITENS = 10;    // famílias mostradas na resposta (a rota pode levar todas)
const MAX_ROTA = 40;

// ---------------------------------------------------------------- interpretação
$regras = interpretar_regras($pergunta);
$ia = interpretar_ia($pergunta);
$p = $ia ?? $regras;
$fonte = $ia ? 'ia' : 'regras';
// O que está escrito com todas as letras na pergunta vale mais que a leitura da IA.
// A IA só completa o que as regras não acharam (ex.: bairro escrito com erro), e o bairro dela
// já foi conferido contra a lista oficial. O "entendi" da resposta mostra o que foi usado.
$p['bairro'] = $regras['bairro'] ?? $p['bairro'];
$p['dias_min'] = $regras['dias_min'] ?? $p['dias_min'];

// ---------------------------------------------------------------- dados (consulta parametrizada)
$hoje = db()->query('SELECT CURDATE()')->fetchColumn();
$sql = 'SELECT id, nome_ficticio, idade, rua, ' . (tem_coluna_bairro() ? 'bairro' : 'NULL AS bairro')
  . ', mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, ultima_visita, DATEDIFF(CURDATE(), ultima_visita) AS dias_sem_visita FROM familias';
$todas = db()->query($sql)->fetchAll();
foreach ($todas as &$l) {
  $l['id'] = (int)$l['id'];
  $l['idade'] = $l['idade'] !== null ? (int)$l['idade'] : null;
  $l['dias_sem_visita'] = (int)$l['dias_sem_visita'];
  $l['sintoma'] = trim((string)$l['sintoma']);
  $l += calcular_prioridade($l);
}
unset($l);
$doBairro = fn(array $fs) => $p['bairro'] ? array_values(array_filter($fs, fn($f) => $f['bairro'] === $p['bairro'])) : $fs;
$universo = $doBairro($todas);
$onde = $p['bairro'] ? " em {$p['bairro']}" : ' no território';

// ---------------------------------------------------------------- utilidades da resposta
function qtd(int $n, string $um, string $varios): string { return $n . ' ' . ($n === 1 ? $um : $varios); }
function item(array $f, string $motivo): array {
  return ['id' => $f['id'], 'nome' => $f['nome_ficticio'], 'rua' => $f['rua'], 'bairro' => $f['bairro'],
    'dias' => $f['dias_sem_visita'], 'nivel' => $f['nivel'], 'motivo' => $motivo];
}
$peso = ['alto' => 2, 'medio' => 1, 'baixo' => 0];
$porUrgencia = fn($a, $b) => $peso[$b['nivel']] <=> $peso[$a['nivel']] ?: $b['prioridade'] <=> $a['prioridade'] ?: $b['dias_sem_visita'] <=> $a['dias_sem_visita'];
$porTempo = fn($a, $b) => $b['dias_sem_visita'] <=> $a['dias_sem_visita'] ?: $b['prioridade'] <=> $a['prioridade'];
$nivelTxt = ['alto' => 'alta', 'medio' => 'média', 'baixo' => 'baixa'];
$diasTxt = fn(int $d) => $d === 1 ? '1 dia sem visita' : "$d dias sem visita";

$r = [
  'intencao' => $p['intencao'], 'interpretacao' => $fonte, 'entendi' => '', 'texto' => '',
  'itens' => [], 'total' => null, 'indicadores' => [], 'acoes' => [], 'notas' => [],
  'data_referencia' => $hoje, 'parametros' => $p,
];

// Lista de famílias + ações comuns (rota, painel, mapa).
function lista(array &$r, array $fs, callable $motivo, string $titulo, ?string $bairro): void {
  $r['total'] = count($fs);
  $r['itens'] = array_map(fn($f) => item($f, $motivo($f)), array_slice($fs, 0, MAX_ITENS));
  if ($fs) {
    $ids = array_map(fn($f) => $f['id'], array_slice($fs, 0, MAX_ROTA));
    $r['acoes'][] = ['tipo' => 'rota', 'rotulo' => count($fs) > MAX_ROTA ? 'Criar rota com as ' . MAX_ROTA . ' primeiras' : 'Criar rota com essas famílias', 'ids' => $ids, 'origem' => $titulo];
  }
  if ($bairro && $fs) {
    $r['acoes'][] = ['tipo' => 'painel', 'rotulo' => "Ver $bairro no Painel", 'bairro' => $bairro];
    $r['acoes'][] = ['tipo' => 'mapa', 'rotulo' => "Abrir $bairro no mapa", 'bairro' => $bairro];
  }
}

// Frase "Encontrei N ...; as 3 primeiras são ..." (o detalhe vai na lista).
function frase_lista(int $n, string $criterio, string $onde, string $ordem): string {
  if ($n === 0) return "Não encontrei nenhuma família $criterio$onde nos registros.";
  return 'Encontrei ' . qtd($n, 'família', 'famílias') . " $criterio$onde." . ($n > 1 ? " Elas estão $ordem." : '')
    . ($n > MAX_ITENS ? ' Mostro as ' . MAX_ITENS . ' primeiras.' : '');
}

// ---------------------------------------------------------------- intenções
switch ($p['intencao']) {
  case 'sem_visita': {
    $min = $p['dias_min'] ?? SILENCIO;
    $fs = array_values(array_filter($universo, fn($f) => $f['dias_sem_visita'] >= $min));
    usort($fs, $porTempo);
    $crit = "sem visita há $min dias ou mais";
    $r['entendi'] = "Famílias $crit$onde, das que estão há mais tempo para as outras.";
    $r['texto'] = frase_lista(count($fs), $crit, $onde, 'da que está há mais tempo sem acompanhamento para a que está há menos');
    if ($fs) $r['texto'] .= ' O maior intervalo é de ' . qtd($fs[0]['dias_sem_visita'], 'dia', 'dias') . '.';
    lista($r, $fs, fn($f) => $diasTxt($f['dias_sem_visita']) . ($f['nivel'] === 'alto' ? ', prioridade alta' : ''), "Pergunta: famílias $crit$onde", $p['bairro']);
    break;
  }

  case 'rota':
  case 'prioritarias': {
    $nivel = $p['nivel'];
    $fs = array_values(array_filter($universo, fn($f) => $nivel
      ? $f['nivel'] === $nivel
      : ($f['nivel'] === 'alto' || $f['dias_sem_visita'] >= SILENCIO)));
    if ($p['dias_min'] !== null) $fs = array_values(array_filter($fs, fn($f) => $f['dias_sem_visita'] >= $p['dias_min']));
    usort($fs, $porUrgencia);
    $crit = $nivel ? "com prioridade {$nivelTxt[$nivel]}" : 'com prioridade alta ou sem visita há ' . SILENCIO . '+ dias';
    if ($p['dias_min'] !== null) $crit .= " e sem visita há {$p['dias_min']}+ dias";
    $r['entendi'] = "Famílias $crit$onde, da mais para a menos urgente.";
    $r['texto'] = frase_lista(count($fs), $crit, $onde, 'da mais para a menos urgente (nível, pontos de prioridade e tempo sem visita)');
    lista($r, $fs, fn($f) => implode('; ', array_slice($f['motivos'], 0, 3)), "Pergunta: famílias $crit$onde", $p['bairro']);
    if ($p['intencao'] === 'rota' && $fs) {
      $r['texto'] .= ' Use "Criar rota com essas famílias" para ver a ordem sugerida das visitas.';
    }
    break;
  }

  case 'retorno':
  case 'medicamento':
  case 'vacina':
  case 'sintoma': {
    $teste = [
      'retorno' => fn($f) => $f['sem_medicamento'] || $f['vacina_atrasada'] || $f['sintoma'] !== '',
      'medicamento' => fn($f) => (bool)$f['sem_medicamento'],
      'vacina' => fn($f) => (bool)$f['vacina_atrasada'],
      'sintoma' => fn($f) => $f['sintoma'] !== '',
    ][$p['intencao']];
    $crit = [
      'retorno' => 'com algo relatado a conferir no retorno (medicamento, sintoma ou vacina)',
      'medicamento' => 'sem acesso a medicamento de uso contínuo',
      'vacina' => 'com vacinação atrasada',
      'sintoma' => 'com sintoma relatado',
    ][$p['intencao']];
    $fs = array_values(array_filter($universo, $teste));
    if ($p['dias_min'] !== null) $fs = array_values(array_filter($fs, fn($f) => $f['dias_sem_visita'] >= $p['dias_min']));
    usort($fs, $porUrgencia);
    $r['entendi'] = "Famílias $crit na última visita$onde.";
    $r['texto'] = frase_lista(count($fs), $crit, $onde, 'da mais para a menos urgente');
    $motivo = function ($f) use ($diasTxt) {
      $m = array_filter([
        $f['sem_medicamento'] ? 'sem medicamento' : null,
        $f['sintoma'] !== '' ? 'sintoma: ' . $f['sintoma'] : null,
        $f['vacina_atrasada'] ? 'vacina atrasada' : null,
      ]);
      return ucfirst(implode(', ', $m)) . ' · ' . $diasTxt($f['dias_sem_visita']);
    };
    lista($r, $fs, $motivo, "Pergunta: famílias $crit$onde", $p['bairro']);
    $r['notas'][] = 'Conta só o que foi relatado na última visita de cada família. Se não há registro, não quer dizer que a situação não exista: pode não ter sido perguntada ou relatada.';
    break;
  }

  case 'contar_prioridade': {
    $n = ['alto' => 0, 'medio' => 0, 'baixo' => 0];
    foreach ($universo as $f) $n[$f['nivel']]++;
    $total = count($universo);
    $r['entendi'] = "Quantas famílias há em cada nível de prioridade$onde.";
    if ($p['bairro'] && $total < MIN_BAIRRO) {
      $r['texto'] = "$p[bairro] tem menos de " . MIN_BAIRRO . ' famílias cadastradas. Por privacidade, não mostro totais de grupos tão pequenos.';
      break;
    }
    $r['total'] = $total;
    $r['indicadores'] = [
      ['rotulo' => 'Prioridade alta', 'valor' => $n['alto'], 'tom' => 'alerta'],
      ['rotulo' => 'Prioridade média', 'valor' => $n['medio'], 'tom' => 'atencao'],
      ['rotulo' => 'Prioridade baixa', 'valor' => $n['baixo'], 'tom' => 'neutro'],
    ];
    $r['texto'] = $total
      ? qtd($n['alto'], 'família tem', 'famílias têm') . " prioridade alta$onde, de $total cadastradas (" . round(100 * $n['alto'] / $total) . '%).'
      : "Não há famílias cadastradas$onde.";
    $altas = array_values(array_filter($universo, fn($f) => $f['nivel'] === 'alto'));
    usort($altas, $porUrgencia);
    if ($altas) lista($r, $altas, fn($f) => implode('; ', array_slice($f['motivos'], 0, 3)), "Pergunta: famílias com prioridade alta$onde", $p['bairro']);
    $r['total'] = count($altas);
    $r['acoes'][] = ['tipo' => 'prioridade', 'rotulo' => 'Como a prioridade é calculada'];
    break;
  }

  case 'bairro_pendencias': {
    $grupos = [];
    foreach ($todas as $f) {
      if (!$f['bairro']) continue;
      $g = &$grupos[$f['bairro']];
      $g['total'] = ($g['total'] ?? 0) + 1;
      $g['pend'] = ($g['pend'] ?? 0) + (($f['dias_sem_visita'] >= SILENCIO || $f['nivel'] === 'alto') ? 1 : 0);
      unset($g);
    }
    $ok = array_filter($grupos, fn($g) => $g['total'] >= MIN_BAIRRO);
    uksort($ok, fn($a, $b) => ($ok[$b]['pend'] / $ok[$b]['total']) <=> ($ok[$a]['pend'] / $ok[$a]['total']) ?: $ok[$b]['pend'] <=> $ok[$a]['pend']);
    $r['entendi'] = 'Bairros com mais famílias pendentes (sem visita há ' . SILENCIO . '+ dias ou com prioridade alta), em proporção.';
    if (!$ok) { $r['texto'] = 'Nenhum bairro tem ' . MIN_BAIRRO . ' ou mais famílias cadastradas, então não há como comparar bairros sem expor famílias.'; break; }
    $top = array_key_first($ok);
    $prop = fn($g) => $g['pend'] / $g['total'];
    $empate = array_keys(array_filter($ok, fn($g) => abs($prop($g) - $prop($ok[$top])) < 1e-9));
    $pctTop = round(100 * $prop($ok[$top]));
    $r['texto'] = count($empate) > 1
      ? implode(', ', array_slice($empate, 0, -1)) . ' e ' . end($empate) . " empatam com a maior proporção de pendências: $pctTop% das famílias de cada bairro."
      : "$top concentra a maior proporção de pendências: {$ok[$top]['pend']} de {$ok[$top]['total']} famílias ($pctTop%).";
    foreach (array_slice($ok, 0, 6, true) as $b => $g) {
      $r['indicadores'][] = ['rotulo' => $b, 'valor' => round(100 * $g['pend'] / $g['total']) . '%', 'detalhe' => "{$g['pend']} de {$g['total']}", 'bairro' => $b];
    }
    $r['total'] = count($ok);
    $r['acoes'][] = ['tipo' => 'painel', 'rotulo' => "Ver $top no Painel", 'bairro' => $top];
    $r['acoes'][] = ['tipo' => 'mapa', 'rotulo' => "Abrir $top no mapa", 'bairro' => $top];
    $pend = array_values(array_filter($todas, fn($f) => $f['bairro'] === $top && ($f['dias_sem_visita'] >= SILENCIO || $f['nivel'] === 'alto')));
    usort($pend, $porUrgencia);
    if ($pend) $r['acoes'][] = ['tipo' => 'rota', 'rotulo' => "Criar rota com as pendentes de $top", 'ids' => array_map(fn($f) => $f['id'], array_slice($pend, 0, MAX_ROTA)), 'origem' => "Pergunta: famílias pendentes em $top"];
    $menores = count($grupos) - count($ok);
    if ($menores) $r['notas'][] = qtd($menores, 'bairro com', 'bairros com') . ' menos de ' . MIN_BAIRRO . ' famílias ficaram de fora, por privacidade.';
    break;
  }

  case 'ruas_pendencias': {
    $ruas = [];
    foreach ($universo as $f) {
      $k = chave_rua((string)$f['rua']);
      if ($k === '') continue;
      $id = $k . '|' . ($f['bairro'] ?? '');
      $ruas[$id]['rotulo'] = trim($f['rua']) . ($f['bairro'] ? " ({$f['bairro']})" : '');
      $ruas[$id]['total'] = ($ruas[$id]['total'] ?? 0) + 1;
      if ($f['dias_sem_visita'] >= SILENCIO) $ruas[$id]['fam'][] = $f;
    }
    $ruas = array_filter($ruas, fn($x) => count($x['fam'] ?? []) >= 2);
    uasort($ruas, fn($a, $b) => count($b['fam']) <=> count($a['fam']) ?: count($b['fam']) / $b['total'] <=> count($a['fam']) / $a['total']);
    $r['entendi'] = 'Ruas' . ($p['bairro'] ? " de {$p['bairro']}" : '') . ' com 2 ou mais famílias sem visita há ' . SILENCIO . '+ dias.';
    if (!$ruas) { $r['texto'] = 'Nenhuma rua' . ($p['bairro'] ? " de {$p['bairro']}" : '') . ' tem 2 ou mais famílias sem visita há ' . SILENCIO . ' dias ou mais.'; break; }
    $r['texto'] = qtd(count($ruas), 'rua concentra', 'ruas concentram') . ' 2 ou mais famílias sem acompanhamento' . ($p['bairro'] ? " em {$p['bairro']}" : '') . '.';
    $fs = [];
    foreach (array_slice($ruas, 0, 6) as $x) {
      $r['indicadores'][] = ['rotulo' => $x['rotulo'], 'valor' => count($x['fam']), 'detalhe' => 'de ' . $x['total'] . ' sem visita recente'];
      array_push($fs, ...$x['fam']);
    }
    $r['total'] = count($ruas);
    $ids = array_map(fn($f) => $f['id'], array_slice($fs, 0, MAX_ROTA));
    $r['acoes'][] = ['tipo' => 'rota', 'rotulo' => 'Criar rota com as famílias dessas ruas', 'ids' => $ids, 'origem' => 'Pergunta: ruas com famílias sem acompanhamento'];
    $r['acoes'][] = ['tipo' => 'silencio', 'rotulo' => 'Ver as Zonas de Silêncio'];
    break;
  }

  case 'necessidades': {
    $total = count($universo);
    $r['entendi'] = "Os fatores de atenção mais frequentes$onde, em número de famílias.";
    if ($p['bairro'] && $total < MIN_BAIRRO) { $r['texto'] = "{$p['bairro']} tem menos de " . MIN_BAIRRO . ' famílias cadastradas. Por privacidade, não mostro totais de grupos tão pequenos.'; break; }
    $c = [
      'Sem visita há ' . SILENCIO . '+ dias' => count(array_filter($universo, fn($f) => $f['dias_sem_visita'] >= SILENCIO)),
      'Sem medicamento de uso contínuo' => count(array_filter($universo, fn($f) => $f['sem_medicamento'])),
      'Sintoma relatado' => count(array_filter($universo, fn($f) => $f['sintoma'] !== '')),
      'Vacinação atrasada' => count(array_filter($universo, fn($f) => $f['vacina_atrasada'])),
      'Pessoa idosa morando sozinha' => count(array_filter($universo, fn($f) => $f['mora_sozinho'] && ($f['idade'] ?? 0) >= 60)),
    ];
    arsort($c);
    foreach ($c as $k => $v) $r['indicadores'][] = ['rotulo' => $k, 'valor' => $v, 'detalhe' => $total ? round(100 * $v / $total) . '% das famílias' : ''];
    $k1 = array_key_first($c);
    $r['total'] = $total;
    $r['texto'] = $total
      ? "Entre as $total famílias$onde, o fator mais frequente é \"" . mb_strtolower($k1) . "\": {$c[$k1]} famílias."
      : "Não há famílias cadastradas$onde.";
    $r['notas'][] = 'Uma família pode ter mais de um fator. Os números contam o que foi relatado na última visita.';
    $r['acoes'][] = ['tipo' => 'relatorio', 'rotulo' => 'Abrir o relatório do território'];
    if ($p['bairro']) $r['acoes'][] = ['tipo' => 'painel', 'rotulo' => "Ver {$p['bairro']} no Painel", 'bairro' => $p['bairro']];
    break;
  }

  case 'acompanhadas': {
    $periodo = $p['periodo'] ?? 'mes';
    [$cond, $nome] = match ($periodo) {
      '7dias' => ['data > DATE_SUB(CURDATE(), INTERVAL 7 DAY)', 'nos últimos 7 dias'],
      '30dias' => ['data > DATE_SUB(CURDATE(), INTERVAL 30 DAY)', 'nos últimos 30 dias'],
      default => ["data >= DATE_FORMAT(CURDATE(), '%Y-%m-01')", 'neste mês'],
    };
    $r['entendi'] = "Famílias com visita registrada $nome$onde.";
    $params = [];
    if (tem_tabela('visitas')) {
      $sqlv = "SELECT COUNT(*) AS visitas, COUNT(DISTINCT v.familia_id) AS familias FROM visitas v JOIN familias f ON f.id = v.familia_id WHERE v.$cond";
      if ($p['bairro']) { $sqlv .= ' AND f.bairro = ?'; $params[] = $p['bairro']; }
      $st = db()->prepare($sqlv);
      $st->execute($params);
      $v = $st->fetch();
      $fam = (int)$v['familias'];
      $vis = (int)$v['visitas'];
      $r['texto'] = qtd($fam, 'família foi acompanhada', 'famílias foram acompanhadas') . " $nome$onde, em " . qtd($vis, 'visita registrada', 'visitas registradas') . '.';
      $r['indicadores'] = [
        ['rotulo' => 'Famílias acompanhadas', 'valor' => $fam, 'detalhe' => 'de ' . count($universo) . ' cadastradas'],
        ['rotulo' => 'Visitas registradas', 'valor' => $vis],
      ];
    } else {
      $dt = ['7dias' => 7, '30dias' => 30, 'mes' => null][$periodo];
      $diaMes = (int)substr($hoje, 8, 2);
      $fam = count(array_filter($universo, fn($f) => $f['dias_sem_visita'] < ($dt ?? $diaMes)));
      $r['texto'] = qtd($fam, 'família teve', 'famílias tiveram') . " a última visita $nome$onde.";
      $r['notas'][] = 'O histórico de visitas ainda não está ativado no banco: conto só a última visita de cada família.';
    }
    $r['total'] = $fam;
    $r['acoes'][] = ['tipo' => 'relatorio', 'rotulo' => 'Abrir o relatório do território'];
    break;
  }

  case 'cobertura': {
    $total = count($universo);
    $r['entendi'] = "Cobertura$onde: famílias com visita nos últimos " . SILENCIO . ' dias.';
    if ($p['bairro'] && $total < MIN_BAIRRO) { $r['texto'] = "{$p['bairro']} tem menos de " . MIN_BAIRRO . ' famílias cadastradas. Por privacidade, não mostro totais de grupos tão pequenos.'; break; }
    $cob = count(array_filter($universo, fn($f) => $f['dias_sem_visita'] < SILENCIO));
    $r['total'] = $total;
    $r['texto'] = $total
      ? "$cob de $total famílias$onde tiveram visita nos últimos " . SILENCIO . ' dias: cobertura de ' . round(100 * $cob / $total) . '%. '
        . qtd($total - $cob, 'família está', 'famílias estão') . ' sem visita há ' . SILENCIO . ' dias ou mais.'
      : "Não há famílias cadastradas$onde.";
    $r['indicadores'] = [
      ['rotulo' => 'Cobertura (30 dias)', 'valor' => $total ? round(100 * $cob / $total) . '%' : '—', 'detalhe' => "$cob de $total famílias"],
      ['rotulo' => 'Sem visita há ' . SILENCIO . '+ dias', 'valor' => $total - $cob, 'tom' => 'alerta'],
    ];
    $sem = array_values(array_filter($universo, fn($f) => $f['dias_sem_visita'] >= SILENCIO));
    usort($sem, $porUrgencia);
    if ($sem) $r['acoes'][] = ['tipo' => 'rota', 'rotulo' => 'Criar rota com as famílias sem visita', 'ids' => array_map(fn($f) => $f['id'], array_slice($sem, 0, MAX_ROTA)), 'origem' => "Pergunta: famílias sem visita há 30+ dias$onde"];
    $r['acoes'][] = ['tipo' => 'relatorio', 'rotulo' => 'Abrir o relatório do território'];
    break;
  }

  case 'fora_do_escopo':
    $r['entendi'] = 'Pergunta fora do que o assistente responde.';
    $r['texto'] = 'Respondo só sobre os dados do território (visitas, prioridades, bairros, ruas e pendências). Não faço diagnóstico nem indico remédio, dose ou tratamento: isso é com a equipe de saúde.';
    break;

  default:
    $r['entendi'] = 'Não identifiquei uma consulta específica.';
    $r['texto'] = 'Posso consultar os dados do território: famílias há mais tempo sem visita, prioridades, quem precisa de retorno, medicamentos em falta, vacinas atrasadas, bairros e ruas com mais pendências, cobertura e visitas do mês. Experimente uma das sugestões.';
}

if (($r['total'] ?? null) === 0 && in_array($p['intencao'], ['sem_visita', 'prioritarias', 'rota', 'retorno', 'medicamento', 'vacina', 'sintoma'], true)) {
  $r['notas'][] = 'Nenhum resultado quer dizer que não há registro com esse critério, não que a situação não exista.';
}
if ($p['bairro'] && !$universo && !in_array($p['intencao'], ['bairro_pendencias', 'ajuda', 'fora_do_escopo'], true)) {
  $r['notas'][] = "Não há famílias cadastradas em {$p['bairro']}.";
}
responder($r);
