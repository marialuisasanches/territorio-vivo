<?php
// POST ficha revisada pelo ACS -> grava a visita de hoje.
//   { ...ficha, familia_id: 12 }        atualiza a família 12 (escolhida pelo ACS) e marca a visita de hoje
//   { ...ficha, nova_familia: true }    cria uma família nova (o ACS confirmou que não é nenhuma das existentes)
//   { ...ficha }                        cria uma família nova, mas recusa (409) se houver provável duplicata
// A data da última visita só muda aqui, ou seja, só depois da confirmação do ACS.
// Prioridade e Zona de Silêncio são recalculadas no listar.php a partir de ultima_visita.
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/identidade.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(['erro' => 'Use POST'], 405);
$f = corpo_json();

$dados = [
  mb_substr(trim((string)($f['nome_ficticio'] ?? '')) ?: 'Não informado', 0, 120),
  isset($f['idade']) && $f['idade'] !== '' && $f['idade'] !== null ? (int)$f['idade'] : null,
  mb_substr(trim((string)($f['rua'] ?? '')), 0, 160),
  !empty($f['mora_sozinho']) ? 1 : 0,
  !empty($f['sem_medicamento']) ? 1 : 0,
  mb_substr(trim((string)($f['sintoma'] ?? '')), 0, 200),
  !empty($f['vacina_atrasada']) ? 1 : 0,
  mb_substr(trim((string)($f['resumo'] ?? '')), 0, 400),
];

// Histórico: cada visita confirmada vira uma linha nova em visitas (nunca sobrescrita).
// Só depois da migracao_historico.sql; antes dela, o comportamento é o de sempre.
function registrar_visita(int $familia_id, array $dados): void {
  if (!tem_tabela('visitas')) return;
  db()->prepare(
    'INSERT INTO visitas (familia_id, data, idade, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo)
     VALUES (?, CURDATE(), ?, ?, ?, ?, ?, ?)'
  )->execute([$familia_id, $dados[1], $dados[3], $dados[4], $dados[5], $dados[6], $dados[7]]);
}

// Bairro oficial (opcional). Só entra no SQL se a coluna já existir no banco.
$com_bairro = tem_coluna_bairro();
$bairro = bairro_valido($f['bairro'] ?? null);

// Visita a uma família já cadastrada: atualiza o registro existente.
if (!empty($f['familia_id'])) {
  $id = (int)$f['familia_id'];
  // Sem bairro escolhido na ficha, mantém o que já estava gravado.
  if ($com_bairro) {
    db()->prepare('UPDATE familias SET bairro = COALESCE(?, bairro) WHERE id = ?')->execute([$bairro, $id]);
  }
  $st = db()->prepare(
    'UPDATE familias SET nome_ficticio = ?, idade = ?, rua = ?, mora_sozinho = ?, sem_medicamento = ?,
       sintoma = ?, vacina_atrasada = ?, resumo = ?, ultima_visita = CURDATE()
     WHERE id = ?'
  );
  $st->execute([...$dados, $id]);
  // rowCount pode ser 0 se nada mudou; por isso a existência é conferida à parte.
  $existe = db()->prepare('SELECT COUNT(*) FROM familias WHERE id = ?');
  $existe->execute([$id]);
  if (!(int)$existe->fetchColumn()) responder(['erro' => 'Família não encontrada. Atualize a página e escolha de novo.'], 404);
  registrar_visita($id, $dados);
  responder(['id' => $id, 'acao' => 'atualizada']);
}

// Família nova: antes, confere se não é uma duplicata (mesmo nome e mesma rua).
if (empty($f['nova_familia'])) {
  $candidatas = possiveis_duplicatas(db(), $dados[0], $dados[2]);
  if ($candidatas) {
    responder([
      'erro' => 'Já existe família com esse nome nessa rua. Escolha se é a mesma família ou confirme que é uma família nova.',
      'candidatas' => $candidatas,
    ], 409);
  }
}

if ($com_bairro) {
  $st = db()->prepare(
    'INSERT INTO familias (nome_ficticio, idade, rua, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo, bairro, ultima_visita)
     VALUES (?,?,?,?,?,?,?,?,?, CURDATE())'
  );
  $st->execute([...$dados, $bairro]);
} else {
  $st = db()->prepare(
    'INSERT INTO familias (nome_ficticio, idade, rua, mora_sozinho, sem_medicamento, sintoma, vacina_atrasada, resumo, ultima_visita)
     VALUES (?,?,?,?,?,?,?,?, CURDATE())'
  );
  $st->execute($dados);
}
$novo = (int)db()->lastInsertId();
registrar_visita($novo, $dados);
responder(['id' => $novo, 'acao' => 'criada'], 201);
