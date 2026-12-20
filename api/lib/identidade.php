<?php
// Identificação de famílias já cadastradas, para evitar duplicação.
// As mesmas regras existem no front (web/src/territorio.ts) para sugerir candidatas ao ACS;
// aqui elas servem de proteção final no servidor. Quem decide é sempre o ACS.

// Palavras que não ajudam a identificar a rua ("Rua das Flores" e "Flores" são a mesma rua).
const PALAVRAS_RUA = ['rua', 'r', 'avenida', 'av', 'travessa', 'tv', 'trav', 'beco', 'alameda', 'al',
  'estrada', 'est', 'praca', 'largo', 'vila', 'viela', 'rodovia', 'da', 'das', 'do', 'dos', 'de', 'e'];

// Palavras que não ajudam a identificar a pessoa ("Dona Teresa" e "Teresa" são a mesma pessoa).
const PALAVRAS_NOME = ['dona', 'seu', 'sr', 'sra', 'senhor', 'senhora', 'familia', 'da', 'das', 'do', 'dos', 'de'];

// Minúsculas e sem acentos.
function sem_acentos(string $s): string {
  return strtr(mb_strtolower($s, 'UTF-8'), [
    'á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a',
    'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
    'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i',
    'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o',
    'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
    'ç' => 'c', 'ñ' => 'n',
  ]);
}

function palavras(string $s, string $permitidos, array $ignorar): array {
  $s = preg_replace("/[^$permitidos ]+/", ' ', sem_acentos($s));
  return array_values(array_filter(explode(' ', $s), fn($p) => $p !== '' && !in_array($p, $ignorar, true)));
}

// "Rua Das Flores" -> "flores"
function chave_rua(string $rua): string {
  return implode(' ', palavras($rua, 'a-z0-9', PALAVRAS_RUA));
}

// Primeiro nome com normalização fonética simples: "Tereza Cristina" -> "teresa".
// Devolve "" quando não há nome ("Não informado"), e então não há comparação por nome.
function chave_nome(string $nome): string {
  $p = palavras($nome, 'a-z', PALAVRAS_NOME);
  if (!$p || $p[0] === 'nao') return '';
  $n = str_replace(['ph', 'y', 'w', 'z'], ['f', 'i', 'v', 's'], $p[0]);
  $n = preg_replace('/(?<![cln])h/', '', $n); // h mudo
  return preg_replace('/(.)\1+/', '$1', $n);  // letras dobradas: "ss" -> "s"
}

// Famílias com o mesmo nome (chave) na mesma rua (chave): prováveis duplicatas.
function possiveis_duplicatas(PDO $db, string $nome, string $rua): array {
  $kn = chave_nome($nome);
  $kr = chave_rua($rua);
  if ($kn === '' || $kr === '') return [];
  $saida = [];
  $linhas = $db->query('SELECT id, nome_ficticio, idade, rua, ultima_visita FROM familias')->fetchAll();
  foreach ($linhas as $l) {
    if (chave_nome($l['nome_ficticio']) === $kn && chave_rua($l['rua']) === $kr) {
      $l['id'] = (int)$l['id'];
      $l['idade'] = $l['idade'] !== null ? (int)$l['idade'] : null;
      $saida[] = $l;
    }
  }
  return $saida;
}
