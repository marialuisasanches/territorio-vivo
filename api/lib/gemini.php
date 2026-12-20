<?php
require_once __DIR__ . '/http.php';

// Adaptador de IA: para trocar de provedor, basta reescrever esta função.
// $instrucoes vai como systemInstruction (canal do sistema); $dados vai como mensagem do usuário.
// Manter os dois canais separados é uma das camadas contra prompt injection.
// Modelos reserva: se o principal estiver sobrecarregado (503), sem cota (429) ou indisponível (404),
// tenta o próximo. O tempo total fica abaixo do limite de 60 s da hospedagem.
const MODELOS_RESERVA = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];

function ia_json(string $instrucoes, string $dados, array $schema): array {
  $r = ia_tentar($instrucoes, $dados, $schema);
  if ($r['ok']) return $r['json'];
  if (($r['http'] ?? 0) === 429) responder(['erro' => 'Limite gratuito da IA atingido. Tente de novo em instantes.'], 429);
  responder(['erro' => $r['erro'] ?? 'A IA não respondeu.'], 502);
}

// Igual a ia_json, mas não encerra a requisição se a IA falhar: devolve ['ok'=>false, ...]
// para quem chamou usar uma alternativa sem IA. $orcamento = segundos no total.
function ia_tentar(string $instrucoes, string $dados, array $schema, int $orcamento = 55): array {
  $c = config();
  $modelos = array_values(array_unique(array_merge([$c['gemini_model'] ?? 'gemini-flash-latest'], MODELOS_RESERVA)));
  $inicio = microtime(true);
  $ultimo = ['ok' => false, 'http' => 0, 'erro' => 'A IA não respondeu.'];
  foreach ($modelos as $modelo) {
    $restante = $orcamento - (microtime(true) - $inicio);
    if ($restante < 8) break;
    $r = chamar_gemini($c['gemini_key'], $modelo, $instrucoes, $dados, $schema, (int)min(20, $restante));
    if ($r['ok']) return $r;
    $ultimo = $r;
    if (!in_array($r['http'], [0, 404, 429, 500, 503, 504], true)) break; // erro que outro modelo não resolve
  }
  return $ultimo;
}

// Uma chamada a um modelo. Devolve ['ok'=>true,'json'=>...] ou ['ok'=>false,'http'=>..,'erro'=>..].
function chamar_gemini(string $chave, string $modelo, string $instrucoes, string $dados, array $schema, int $timeout): array {
  $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($modelo) . ':generateContent';
  $payload = [
    'systemInstruction' => ['parts' => [['text' => $instrucoes]]],
    'contents' => [['role' => 'user', 'parts' => [['text' => $dados]]]],
    'generationConfig' => [
      'responseMimeType' => 'application/json',
      'responseSchema' => $schema,
      'temperature' => 0.2,
    ],
  ];
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => $timeout,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . $chave],
    CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
  ]);
  $resp = curl_exec($ch);
  $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err = curl_error($ch);

  if ($resp === false) return ['ok' => false, 'http' => 0, 'erro' => 'Falha ao chamar a IA: ' . $err];
  if ($http >= 400) {
    $detalhe = json_decode($resp, true)['error']['message'] ?? '';
    error_log("[territorio-vivo] Gemini $modelo HTTP $http: $detalhe");
    return ['ok' => false, 'http' => $http, 'erro' => 'A IA recusou a requisição (HTTP ' . $http . ').'];
  }

  // Junta todas as partes de texto da resposta (alguns modelos dividem em mais de uma).
  $d = json_decode($resp, true);
  $texto = '';
  foreach ($d['candidates'][0]['content']['parts'] ?? [] as $p) {
    if (empty($p['thought'])) $texto .= $p['text'] ?? '';
  }
  // Remove cercas ```json caso o modelo as inclua.
  $texto = preg_replace('/^\s*```(?:json)?\s*|\s*```\s*$/', '', $texto);
  $json = json_decode($texto, true);
  if (!is_array($json)) return ['ok' => false, 'http' => 500, 'erro' => 'Resposta da IA fora do formato esperado.'];
  return ['ok' => true, 'json' => $json];
}
