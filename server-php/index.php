<?php
// API PLLĐ-BC • PHP 8 + MySQL
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function jsonResponse(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function nowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function getJsonBody(): array
{
    $rawBody = file_get_contents('php://input');
    $input = json_decode($rawBody ?: '{}', true);
    if (!is_array($input)) {
        jsonResponse(['ok' => false, 'error' => 'Dữ liệu JSON gửi lên không hợp lệ.'], 400);
    }
    return $input;
}

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string
{
    $padded = str_pad(strtr($data, '-_', '+/'), strlen($data) % 4 === 0 ? strlen($data) : strlen($data) + 4 - (strlen($data) % 4), '=', STR_PAD_RIGHT);
    return base64_decode($padded, true) ?: '';
}

function issueToken(array $user, string $secret, int $ttlSeconds = 2592000): string
{
    $payload = [
        'uid' => (int) $user['id'],
        'username' => (string) $user['username'],
        'role' => (string) $user['role'],
        'exp' => time() + $ttlSeconds,
    ];
    $encoded = base64UrlEncode(json_encode($payload, JSON_UNESCAPED_UNICODE));
    $sig = base64UrlEncode(hash_hmac('sha256', $encoded, $secret, true));
    return $encoded . '.' . $sig;
}

function verifyToken(string $token, string $secret): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return null;
    }
    [$encoded, $sig] = $parts;
    $expected = base64UrlEncode(hash_hmac('sha256', $encoded, $secret, true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $payload = json_decode(base64UrlDecode($encoded), true);
    if (!is_array($payload) || empty($payload['uid']) || empty($payload['exp']) || (int) $payload['exp'] < time()) {
        return null;
    }
    return $payload;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    jsonResponse(['ok' => false, 'error' => 'Chưa cấu hình file config.php trên server.'], 500);
}

$config = require $configPath;
try {
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=%s',
        $config['db_host'],
        $config['db_port'] ?? 3306,
        $config['db_name'],
        $config['db_charset'] ?? 'utf8mb4'
    );
    $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (Throwable $e) {
    jsonResponse(['ok' => false, 'error' => 'Không kết nối được cơ sở dữ liệu MySQL.'], 500);
}

$action = $_GET['action'] ?? '';
if ($action === 'sync') {
    jsonResponse(['ok' => false, 'error' => 'Đồng bộ đã tạm dừng. Vui lòng dùng phiên bản trực tuyến.'], 410);
}

set_exception_handler(static function (Throwable $error) use ($pdo): void {
    if ($pdo->inTransaction()) $pdo->rollBack();
    $known = $error instanceof DomainException;
    if (!$known) error_log('PLLD API: ' . get_class($error) . ' ' . $error->getCode());
    jsonResponse(['ok' => false, 'error' => $known ? $error->getMessage() : 'Không thể xử lý yêu cầu. Kiểm tra cấu hình và cơ sở dữ liệu.'], $known ? ($error->getCode() ?: 422) : 500);
});

// Never sign sessions with an API key previously distributed to desktop clients.
$secret = $pdo->query("SELECT payload FROM plld_settings WHERE id = 'token-secret-v2'")->fetchColumn();
if (!$secret) {
    $init = $pdo->prepare("INSERT IGNORE INTO plld_settings VALUES ('token-secret-v2', ?, UTC_TIMESTAMP(), ?)");
    $init->execute([bin2hex(random_bytes(32)), nowMs()]);
    $secret = $pdo->query("SELECT payload FROM plld_settings WHERE id = 'token-secret-v2'")->fetchColumn();
}
if (!$secret) throw new RuntimeException('Missing token secret');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'login') {
    $input = getJsonBody();
    $username = strtolower(trim((string) ($input['username'] ?? '')));
    $password = (string) ($input['password'] ?? '');

    if ($username === '' || $password === '') {
        jsonResponse(['ok' => false, 'error' => 'Vui lòng nhập tên đăng nhập và mật khẩu.'], 400);
    }

    if ($username === 'admin' && !empty($config['initial_admin_password']) &&
        (int) $pdo->query('SELECT COUNT(*) FROM plld_users')->fetchColumn() === 0) {
        $create = $pdo->prepare("INSERT IGNORE INTO plld_users (username, full_name, password_hash, role) VALUES ('admin', 'Quản trị viên', ?, 'admin')");
        $create->execute([password_hash($config['initial_admin_password'], PASSWORD_DEFAULT)]);
    }
    $stmt = $pdo->prepare('SELECT id, username, full_name, password_hash, role, is_active FROM plld_users WHERE username = ? LIMIT 1');
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        jsonResponse(['ok' => false, 'error' => 'Sai tên đăng nhập hoặc mật khẩu.'], 401);
    }
    if ((int) $user['is_active'] !== 1) {
        jsonResponse(['ok' => false, 'error' => 'Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên.'], 403);
    }

    $token = issueToken($user, $secret . $user['password_hash']);
    jsonResponse([
        'ok' => true,
        'token' => $token,
        'user' => [
            'id' => (int) $user['id'],
            'username' => (string) $user['username'],
            'fullName' => (string) $user['full_name'],
            'role' => (string) $user['role'],
        ],
    ]);
}

// Resolve the current role and active status on every request.
$authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
$bearerToken = str_starts_with($authHeader, 'Bearer ') ? trim(substr($authHeader, 7)) : '';
$authUser = null;
$claims = json_decode(base64UrlDecode(explode('.', $bearerToken)[0]), true);
if (isset($claims['uid']) && is_int($claims['uid'])) {
    $stmt = $pdo->prepare('SELECT id, username, full_name, role, password_hash FROM plld_users WHERE id = ? AND is_active = 1');
    $stmt->execute([$claims['uid']]);
    $row = $stmt->fetch();
    if ($row && verifyToken($bearerToken, $secret . $row['password_hash'])) {
        $authUser = [
            'id' => (int) $row['id'], 'username' => $row['username'],
            'fullName' => $row['full_name'], 'role' => $row['role'],
        ];
    }
}

if (!$authUser) {
    jsonResponse(['ok' => false, 'error' => 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'], 401);
}

$requireUser = static function () use ($authUser): array {
    if ($authUser === null) {
        jsonResponse(['ok' => false, 'error' => 'Chức năng này yêu cầu đăng nhập bằng tài khoản.'], 401);
    }
    return $authUser;
};

$requireAdmin = static function () use ($requireUser): array {
    $user = $requireUser();
    if ($user['role'] !== 'admin') {
        jsonResponse(['ok' => false, 'error' => 'Chỉ tài khoản quản trị viên (Admin) mới có quyền thực hiện.'], 403);
    }
    return $user;
};

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'me') {
    $user = $requireUser();
    jsonResponse(['ok' => true, 'user' => $user]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'change_password') {
    $user = $requireUser();
    $input = getJsonBody();
    $currentPassword = (string) ($input['currentPassword'] ?? '');
    $newPassword = (string) ($input['newPassword'] ?? '');

    if (strlen($newPassword) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Mật khẩu mới phải có ít nhất 6 ký tự.'], 400);
    }

    $stmt = $pdo->prepare('SELECT password_hash FROM plld_users WHERE id = ? LIMIT 1');
    $stmt->execute([$user['id']]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($currentPassword, (string) $row['password_hash'])) {
        jsonResponse(['ok' => false, 'error' => 'Mật khẩu hiện tại không đúng.'], 400);
    }

    $upd = $pdo->prepare('UPDATE plld_users SET password_hash = ? WHERE id = ?');
    $hash = password_hash($newPassword, PASSWORD_DEFAULT);
    $upd->execute([$hash, $user['id']]);
    jsonResponse(['ok' => true, 'token' => issueToken($user, $secret . $hash)]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'users') {
    $requireAdmin();
    $rows = $pdo->query('SELECT id, username, full_name, role, is_active, created_at FROM plld_users ORDER BY id ASC')->fetchAll();
    $users = array_map(static fn (array $r): array => [
        'id' => (int) $r['id'],
        'username' => (string) $r['username'],
        'fullName' => (string) $r['full_name'],
        'role' => (string) $r['role'],
        'isActive' => (int) $r['is_active'] === 1,
        'createdAt' => (string) $r['created_at'],
    ], $rows);
    jsonResponse(['ok' => true, 'users' => $users]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'create_user') {
    $requireAdmin();
    $input = getJsonBody();
    $username = strtolower(trim((string) ($input['username'] ?? '')));
    $fullName = trim((string) ($input['fullName'] ?? ''));
    $password = (string) ($input['password'] ?? '');
    $role = ($input['role'] ?? 'staff') === 'admin' ? 'admin' : 'staff';

    if (!preg_match('/^[a-z0-9_.-]{3,32}$/', $username)) {
        jsonResponse(['ok' => false, 'error' => 'Tên đăng nhập 3-32 ký tự, chỉ gồm chữ thường, số, dấu chấm hoặc gạch dưới.'], 400);
    }
    if (strlen($password) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Mật khẩu phải có ít nhất 6 ký tự.'], 400);
    }

    $check = $pdo->prepare('SELECT id FROM plld_users WHERE username = ? LIMIT 1');
    $check->execute([$username]);
    if ($check->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'Tên đăng nhập đã tồn tại.'], 409);
    }

    $stmt = $pdo->prepare('INSERT INTO plld_users (username, full_name, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)');
    $stmt->execute([$username, $fullName ?: $username, password_hash($password, PASSWORD_DEFAULT), $role]);

    jsonResponse([
        'ok' => true,
        'user' => [
            'id' => (int) $pdo->lastInsertId(),
            'username' => $username,
            'fullName' => $fullName ?: $username,
            'role' => $role,
            'isActive' => true,
        ],
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'toggle_user') {
    $admin = $requireAdmin();
    $input = getJsonBody();
    $targetId = (int) ($input['userId'] ?? 0);
    if ($targetId <= 0 || $targetId === $admin['id']) {
        jsonResponse(['ok' => false, 'error' => 'Không thể tự khóa tài khoản đang đăng nhập.'], 400);
    }
    $stmt = $pdo->prepare('UPDATE plld_users SET is_active = 1 - is_active WHERE id = ?');
    $stmt->execute([$targetId]);
    if (!$stmt->rowCount()) jsonResponse(['ok' => false, 'error' => 'Không tìm thấy tài khoản.'], 404);
    jsonResponse(['ok' => true]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'reset_password') {
    $requireAdmin();
    $input = getJsonBody();
    $targetId = (int) ($input['userId'] ?? 0);
    $newPassword = (string) ($input['newPassword'] ?? '');
    if ($targetId === $authUser['id']) jsonResponse(['ok' => false, 'error' => 'Hãy dùng chức năng đổi mật khẩu cá nhân.'], 400);
    if ($targetId <= 0 || strlen($newPassword) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Mật khẩu mới phải có ít nhất 6 ký tự.'], 400);
    }
    $stmt = $pdo->prepare('UPDATE plld_users SET password_hash = ? WHERE id = ?');
    $stmt->execute([password_hash($newPassword, PASSWORD_DEFAULT), $targetId]);
    if (!$stmt->rowCount()) jsonResponse(['ok' => false, 'error' => 'Không tìm thấy tài khoản.'], 404);
    jsonResponse(['ok' => true]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'ping') {
    $count = (int) $pdo->query('SELECT COUNT(*) FROM plld_records WHERE deleted_at IS NULL')->fetchColumn();
    jsonResponse([
        'ok' => true,
        'serverTime' => nowMs(),
        'activeRecords' => $count,
    ]);
}

require __DIR__ . '/workspace.php';
jsonResponse(['ok' => false, 'error' => 'Endpoint không hợp lệ.'], 404);
