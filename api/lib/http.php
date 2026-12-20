<?php
// Utilidades HTTP compartilhadas por todos os endpoints.

// Nunca mostrar erros do PHP na resposta (podem vazar caminhos e detalhes do servidor).
ini_set('display_errors', '0');

// Qualquer exceção não tratada (ex.: banco fora do ar) vira JSON, para o front exibir a mensagem.
set_exception_handler(function (Throwable $e) {
  error_log('[territorio-vivo] ' . $e->getMessage());
  $msg = $e instanceof PDOException
    ? 'Falha ao acessar o banco de dados.'
    : 'Erro interno no servidor.';
  responder(['erro' => $msg], 500);
});

// Lê o config.php (uma vez só) e devolve o array de configuração.
function config(): array {
  static $c = null;
  if ($c === null) {
    $arq = __DIR__ . '/../config.php';
    if (!file_exists($arq)) responder(['erro' => 'config.php não encontrado no servidor.'], 500);
    $c = require $arq;
  }
  return $c;
}

// Envia JSON com o código HTTP e encerra o script.
function responder($dados, int $codigo = 200): never {
  http_response_code($codigo);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
  exit;
}

// Lê o corpo da requisição como JSON (array vazio se inválido).
function corpo_json(): array {
  $d = json_decode(file_get_contents('php://input') ?: '', true);
  return is_array($d) ? $d : [];
}
