<?php
declare(strict_types=1);

/**
 * Elvaris Global server-side Supabase gateway.
 * Auth tokens stay in the PHP session; browser requests never receive them.
 * Database access is read-only here and uses the signed-in user's JWT (RLS).
 */
const EG_ALLOWED_TABLES = ['eg_profiles', 'eg_requests', 'eg_ledger', 'eg_notifications', 'eg_plans', 'eg_wallets'];

function eg_json(array $payload, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function eg_input(): array {
    $raw = file_get_contents('php://input', false, null, 0, 65537);
    if ($raw === false || strlen($raw) > 65536) eg_json(['error'=>'Request too large'], 413);
    $v = json_decode($raw, true);
    if (!is_array($v)) eg_json(['error'=>'Invalid JSON'], 400);
    return $v;
}
function eg_config(): array {
    $url = rtrim((string)getenv('SUPABASE_URL'), '/');
    $key = (string)(getenv('SUPABASE_PUBLISHABLE_KEY') ?: getenv('SUPABASE_ANON_KEY'));
    if (!$url || !$key) eg_json(['error'=>'Server authentication is not configured'], 503);
    return [$url, $key];
}
function eg_http(string $url, string $method, string $key, ?string $token = null, ?array $body = null): array {
    $headers = ['apikey: '.$key, 'Accept: application/json', 'Content-Type: application/json'];
    if ($token) $headers[] = 'Authorization: Bearer '.$token;
    $opts = ['http'=>[
        'method'=>$method,
        'header'=>implode("\r\n", $headers),
        'ignore_errors'=>true,
        'timeout'=>15,
        'content'=>$body === null ? '' : json_encode($body, JSON_UNESCAPED_SLASHES)
    ]];
    $ctx = stream_context_create($opts);
    $raw = @file_get_contents($url, false, $ctx);
    $status = 0;
    foreach (($http_response_header ?? []) as $line) if (preg_match('/^HTTP\/\S+\s+(\d+)/', $line, $m)) $status = (int)$m[1];
    $data = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($data)) $data = [];
    return [$status, $data];
}
function eg_require_csrf(): void {
    $sent = (string)($_SERVER['HTTP_X_EG_CSRF'] ?? '');
    $known = (string)($_SESSION['csrf'] ?? '');
    if (!$known || !$sent || !hash_equals($known, $sent)) eg_json(['error'=>'Security token expired. Refresh and try again.'], 403);
}
function eg_session_payload(): array {
    $u = $_SESSION['user'] ?? [];
    return ['authenticated'=>!empty($_SESSION['access_token']), 'user'=>[
        'id'=>$u['id'] ?? null, 'email'=>$u['email'] ?? null,
        'user_metadata'=>$u['user_metadata'] ?? []
    ], 'csrf'=>$_SESSION['csrf'] ?? null];
}
function eg_store_session(array $data): void {
    if (empty($data['access_token']) || empty($data['refresh_token']) || empty($data['user']['id'])) eg_json(['error'=>'Authentication response was incomplete'], 502);
    session_regenerate_id(true);
    $_SESSION['access_token'] = $data['access_token'];
    $_SESSION['refresh_token'] = $data['refresh_token'];
    $_SESSION['expires_at'] = time() + (int)($data['expires_in'] ?? 3600);
    $_SESSION['user'] = $data['user'];
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('EGSESSID');
session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>$https,'httponly'=>true,'samesite'=>'Lax']);
session_start();

$path = trim((string)($_GET['action'] ?? ''), '/');
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($path === 'session' && $method === 'GET') {
    if (!isset($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    eg_json(eg_session_payload());
}
[$base, $key] = eg_config();

if ($path === 'bridge' && $method === 'POST') {
    $in = eg_input();
    $access = trim((string)($in['access_token'] ?? ''));
    $refresh = trim((string)($in['refresh_token'] ?? ''));
    if ($access === '' || $refresh === '') eg_json(['error'=>'Authentication session is incomplete'], 422);
    [$status, $user] = eg_http($base.'/auth/v1/user', 'GET', $key, $access);
    if ($status < 200 || $status >= 300 || empty($user['id'])) eg_json(['error'=>'Could not verify the signed-in account'], 401);
    session_regenerate_id(true);
    $_SESSION['access_token'] = $access;
    $_SESSION['refresh_token'] = $refresh;
    $_SESSION['expires_at'] = time() + max(60, (int)($in['expires_in'] ?? 3600));
    $_SESSION['user'] = $user;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    eg_json(eg_session_payload());
}

if ($path === 'login' && $method === 'POST') {
    $in = eg_input();
    $email = strtolower(trim((string)($in['email'] ?? '')));
    $password = (string)($in['password'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') eg_json(['error'=>'Enter a valid email and password'], 422);
    [$status, $data] = eg_http($base.'/auth/v1/token?grant_type=password', 'POST', $key, null, ['email'=>$email,'password'=>$password]);
    if ($status < 200 || $status >= 300) eg_json(['error'=>$data['msg'] ?? $data['message'] ?? $data['error_description'] ?? 'Sign-in failed'], $status ?: 502);
    eg_store_session($data);
    eg_json(eg_session_payload());
}
if ($path === 'signup' && $method === 'POST') {
    $in = eg_input();
    $email = strtolower(trim((string)($in['email'] ?? '')));
    $password = (string)($in['password'] ?? '');
    $meta = is_array($in['metadata'] ?? null) ? $in['metadata'] : [];
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) eg_json(['error'=>'Enter a valid email and a password of at least 8 characters'], 422);
    [$status, $data] = eg_http($base.'/auth/v1/signup', 'POST', $key, null, ['email'=>$email,'password'=>$password,'data'=>$meta]);
    if ($status < 200 || $status >= 300) eg_json(['error'=>$data['msg'] ?? $data['message'] ?? 'Account creation failed'], $status ?: 502);
    if (!empty($data['access_token'])) { eg_store_session($data); eg_json(eg_session_payload()); }
    eg_json(['authenticated'=>false,'confirmation_required'=>true,'message'=>'Check your email to confirm your account.']);
}
if ($path === 'logout' && $method === 'POST') {
    eg_require_csrf();
    if (!empty($_SESSION['access_token'])) eg_http($base.'/auth/v1/logout', 'POST', $key, (string)$_SESSION['access_token']);
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires'=>time()-42000,'path'=>$p['path'],'domain'=>$p['domain'],'secure'=>$p['secure'],'httponly'=>true,'samesite'=>'Lax']);
    }
    session_destroy();
    eg_json(['authenticated'=>false]);
}
if ($path === 'refresh' && $method === 'POST') {
    eg_require_csrf();
    $refresh = (string)($_SESSION['refresh_token'] ?? '');
    if (!$refresh) eg_json(['error'=>'Please sign in again'], 401);
    [$status, $data] = eg_http($base.'/auth/v1/token?grant_type=refresh_token', 'POST', $key, null, ['refresh_token'=>$refresh]);
    if ($status < 200 || $status >= 300) { $_SESSION=[]; eg_json(['error'=>'Session expired. Please sign in again.'], 401); }
    eg_store_session($data);
    eg_json(eg_session_payload());
}
if ($path === 'data' && $method === 'GET') {
    if (empty($_SESSION['access_token'])) eg_json(['error'=>'Authentication required'], 401);
    if ((int)($_SESSION['expires_at'] ?? 0) <= time() + 60) {
        $refresh = (string)($_SESSION['refresh_token'] ?? '');
        if ($refresh === '') eg_json(['error'=>'Session expired. Please sign in again.'], 401);
        [$refreshStatus, $fresh] = eg_http($base.'/auth/v1/token?grant_type=refresh_token', 'POST', $key, null, ['refresh_token'=>$refresh]);
        if ($refreshStatus < 200 || $refreshStatus >= 300 || empty($fresh['access_token'])) {
            $_SESSION = [];
            eg_json(['error'=>'Session expired. Please sign in again.'], 401);
        }
        $_SESSION['access_token'] = $fresh['access_token'];
        $_SESSION['refresh_token'] = $fresh['refresh_token'] ?? $refresh;
        $_SESSION['expires_at'] = time() + (int)($fresh['expires_in'] ?? 3600);
        if (!empty($fresh['user'])) $_SESSION['user'] = $fresh['user'];
    }
    $table = (string)($_GET['table'] ?? '');
    if (!in_array($table, EG_ALLOWED_TABLES, true)) eg_json(['error'=>'Data resource not allowed'], 400);
    $query = (string)($_GET['query'] ?? 'select=*');
    if (strlen($query) > 2000 || preg_match('/[\r\n]/', $query)) eg_json(['error'=>'Invalid query'], 400);
    [$status, $data] = eg_http($base.'/rest/v1/'.rawurlencode($table).'?'.$query, 'GET', $key, (string)$_SESSION['access_token']);
    if ($status < 200 || $status >= 300) eg_json(['error'=>'Data request failed'], $status ?: 502);
    eg_json(['data'=>$data]);
}
eg_json(['error'=>'Endpoint not found'], 404);
