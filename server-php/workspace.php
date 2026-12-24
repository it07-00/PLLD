<?php
declare(strict_types=1);

// Included only after index.php has resolved a signed-in user.
if (!isset($authUser, $pdo)) exit;

function checkInput(bool $condition, string $message = 'Dữ liệu không hợp lệ.'): void
{
    if (!$condition) throw new DomainException($message);
}

function conflict(): void
{
    throw new DomainException('Dữ liệu đã thay đổi trên máy chủ. Hãy tải lại trước khi tiếp tục.', 409);
}

function encodeData($value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

function isoTime(int $ms): string
{
    return gmdate('Y-m-d\TH:i:s', intdiv($ms, 1000)) . sprintf('.%03dZ', $ms % 1000);
}

function checkWorker($worker, bool $requireCompany = false): void
{
    checkInput(is_array($worker) && is_string($worker['companyName'] ?? '') && is_string($worker['name'] ?? null) && trim($worker['name']) !== '', 'Thiếu họ tên.');
    foreach ($worker as $key => $value) {
        if ($key === 'selectedTests') continue;
        checkInput(is_scalar($value) && mb_strlen((string) $value) <= 255, 'Thông tin người lao động không hợp lệ hoặc quá dài.');
    }
    if ($requireCompany) checkInput(is_string($worker['code'] ?? ''));
    foreach (['age', 'seniority'] as $key) {
        $n = $worker[$key] ?? '';
        checkInput($n === '' || (is_numeric($n) && is_finite((float) $n) && $n >= 0), 'Tuổi hoặc thâm niên không hợp lệ.');
    }
    if ($requireCompany) checkInput(trim($worker['companyName'] ?? '') !== '', 'Thiếu tên công ty.');
}

function checkRounds($rounds, int $min): void
{
    checkInput(is_array($rounds) && array_values($rounds) === $rounds && count($rounds) >= $min && count($rounds) <= 10, 'Số lượt đo không hợp lệ.');
    foreach ($rounds as $n) checkInput((is_float($n) || is_int($n)) && $n >= 0 && is_finite($n), 'Phép đo không hợp lệ.');
}

function checkTests($tests, bool $partial = false): void
{
    checkInput(is_array($tests) && ($partial || count($tests) > 0), 'Thiếu kết quả.');
    foreach ($tests as $key => $test) {
        checkInput(in_array($key, ['memory', 'visual', 'sound'], true) && is_array($test));
        if ($key === 'memory') {
            checkInput(is_int($test['score'] ?? null) && $test['score'] >= 0 && $test['score'] <= 6, 'Điểm trí nhớ không hợp lệ.');
        } else {
            checkRounds($test['rounds'] ?? null, 1);
        }
    }
}

function checkRecord($record): void
{
    checkInput(is_array($record) && (is_int($record['id'] ?? null) || is_string($record['id'] ?? null))
        && trim((string) $record['id']) !== '' && mb_strlen((string) $record['id']) <= 128 && empty($record['deletedAt']), 'Mã hồ sơ không hợp lệ.');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $record['date'] ?? '');
    checkInput($date && $date->format('Y-m-d') === $record['date'] && preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/D', $record['time'] ?? ''), 'Ngày giờ không hợp lệ.');
    if (isset($record['createdAt'])) checkInput(is_string($record['createdAt']) && strtotime($record['createdAt']) !== false
        && preg_match('/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/D', $record['createdAt']));
    checkWorker($record['worker'] ?? null);
    checkTests($record['tests'] ?? null);
}

// Count unfinished sessions too. A consistent read sees either a reserved
// draft or the record committed in its place by a concurrent completion.
function nextCode(PDO $pdo, string $company): string
{
    $normalize = static function (string $value): string {
        if (class_exists('Normalizer')) $value = Normalizer::normalize($value);
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim($value)), 'UTF-8');
    };
    $key = $normalize($company);
    $max = 0;
    $consider = static function ($worker) use (&$max, $normalize, $key): void {
        if (!$worker || $normalize($worker['companyName'] ?? '') !== $key) return;
        $code = trim((string) ($worker['code'] ?? ''));
        if (preg_match('/^\d+$/D', $code)) $max = max($max, (int) $code);
    };
    $rows = $pdo->query("SELECT company_name, JSON_UNQUOTE(JSON_EXTRACT(payload, '$.worker.code')) AS code
        FROM plld_records WHERE deleted_at IS NULL");
    while ($row = $rows->fetch()) $consider(['companyName' => $row['company_name'], 'code' => $row['code']]);
    $slots = $pdo->query("SELECT payload FROM plld_settings WHERE id LIKE 'draft:%'");
    while ($row = $slots->fetch()) $consider(json_decode($row['payload'], true)['value']['worker'] ?? null);
    checkInput($max < PHP_INT_MAX, 'Cần nhập số thứ tự thủ công.');
    return str_pad((string) ($max + 1), 2, '0', STR_PAD_LEFT);
}

function checkDraft($draft): void
{
    checkInput(is_array($draft) && is_string($draft['id'] ?? null) && trim($draft['id']) !== '' && strlen($draft['id']) <= 128);
    checkWorker($draft['worker'] ?? null, true);
    $selected = $draft['worker']['selectedTests'] ?? [];
    $keys = ['sound', 'visual', 'memory'];
    checkInput(is_array($selected) && in_array(true, array_intersect_key($selected, array_flip($keys)), true), 'Chưa chọn bài kiểm tra.');
    foreach ($keys as $key) checkInput(is_bool($selected[$key] ?? false));
    checkTests($draft['results'] ?? null, true);
    checkInput(is_array($draft['progress'] ?? null));
    foreach (array_merge(array_keys($draft['results']), array_keys($draft['progress'])) as $key) {
        checkInput(in_array($key, $keys, true) && ($selected[$key] ?? null) === true);
    }
    foreach ($draft['progress'] as $key => $progress) {
        if ($key !== 'memory') {
            checkRounds($progress['rounds'] ?? null, 0);
            continue;
        }
        $phase = $progress['phase'] ?? '';
        checkInput(in_array($phase, ['ready', 'memorize', 'select', 'result'], true) &&
            is_int($progress['timer'] ?? null) && $progress['timer'] >= 0 && $progress['timer'] <= 60);
        foreach (['targets', 'allShapes', 'selected'] as $field) {
            $shapes = $progress[$field] ?? null;
            checkInput(is_array($shapes) && array_values($shapes) === $shapes);
            $seen = [];
            foreach ($shapes as $shape) {
                $id = $shape['id'] ?? null;
                checkInput(is_int($id) && $id >= 0 && $id < 18 && !isset($seen[$id]));
                $seen[$id] = true;
            }
        }
        checkInput(count($progress['selected']) <= 6 && ($phase === 'ready' || count($progress['targets']) === 6)
            && (!in_array($phase, ['select', 'result'], true) || count($progress['allShapes']) === 18));
    }
    checkInput(empty($draft['record']));
}

function readSlot(PDO $pdo, string $id): array
{
    $stmt = $pdo->prepare('SELECT payload FROM plld_settings WHERE id = ?');
    $stmt->execute([$id]);
    $raw = $stmt->fetchColumn();
    return $raw === false ? ['revision' => '', 'value' => null] : json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
}

function writeSlot(PDO $pdo, string $id, $value, string $revision): void
{
    $stmt = $pdo->prepare('INSERT INTO plld_settings (id, payload, updated_at, server_updated_ms) VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at), server_updated_ms = VALUES(server_updated_ms)');
    $stmt->execute([$id, encodeData(compact('value', 'revision')), isoTime(nowMs()), nowMs()]);
}

function savePreferences(PDO $pdo, string $id, $settings, $revision): string
{
    if (readSlot($pdo, $id)['revision'] !== $revision) conflict();
    checkInput(is_array($settings) && (bool) $settings && array_diff(array_keys($settings), ['companyName', 'defaultUnit', 'logo']) === []);
    foreach (['companyName', 'defaultUnit', 'logo'] as $key) checkInput(is_string($settings[$key] ?? ''));
    $logo = $settings['logo'] ?? '';
    checkInput(strlen($logo) <= 2800000 && (!$logo || preg_match('~^data:image/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=\s]+$~D', $logo)), 'Logo không hợp lệ hoặc vượt 2 MB.');
    $next = bin2hex(random_bytes(16));
    writeSlot($pdo, $id, $settings, $next);
    return $next;
}

function findLocked(PDO $pdo, $id): ?array
{
    checkInput(is_string($id) || is_int($id));
    $stmt = $pdo->prepare('SELECT payload, updated_at, deleted_at, server_updated_ms FROM plld_records WHERE id = ? FOR UPDATE');
    $stmt->execute([(string) $id]);
    return $stmt->fetch() ?: null;
}

function unpackRecord(array $row): array
{
    $record = json_decode($row['payload'], true, 512, JSON_THROW_ON_ERROR);
    $record['updatedAt'] = $row['updated_at'];
    $record['deletedAt'] = $row['deleted_at'];
    return $record;
}

function persistRecord(PDO $pdo, array $record, ?array $previous, bool $archive = false): array
{
    $ms = max(nowMs(), (int) ($previous['server_updated_ms'] ?? 0) + 1);
    if (isoTime($ms) === ($previous['updated_at'] ?? null)) $ms++;
    $record['updatedAt'] = isoTime($ms);
    $record['deletedAt'] = $archive ? $record['updatedAt'] : null;
    unset($record['deviceId']);
    $values = [$record['date'], $record['time'] ?? '', $record['worker']['companyName'] ?? '', $record['worker']['name'],
        encodeData($record), $record['updatedAt'], $record['deletedAt'], $ms, (string) $record['id']];
    $sql = $previous
        ? 'UPDATE plld_records SET record_date=?, record_time=?, company_name=?, worker_name=?, payload=?, updated_at=?, deleted_at=?, server_updated_ms=? WHERE id=?'
        : 'INSERT INTO plld_records (record_date, record_time, company_name, worker_name, payload, updated_at, deleted_at, server_updated_ms, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
    $pdo->prepare($sql)->execute($values);
    return $record;
}

$draftId = 'draft:' . $authUser['id'];
$settingsId = 'preferences:' . $authUser['id'];
// Each admin owns their backups. Only the small metadata slots are read
// while listing history. The data and metadata are committed together.
if (in_array($action, ['backups', 'backup_create', 'backup_read', 'backup_remove'], true)) {
    $admin = $requireAdmin();
    $prefix = 'backup:' . $admin['id'] . ':';
    $meta = 'backup-meta:' . $admin['id'] . ':';
    if ($action === 'backups' && $_SERVER['REQUEST_METHOD'] === 'GET') {
        $list = $pdo->prepare('SELECT payload FROM plld_settings WHERE id LIKE ? ORDER BY server_updated_ms DESC, id DESC');
        $list->execute([$meta . '%']);
        $backups = [];
        while ($row = $list->fetch()) {
            $backups[] = json_decode($row['payload'], true, 512, JSON_THROW_ON_ERROR)['value'];
        }
        jsonResponse(['ok' => true, 'backups' => $backups]);
    }
    checkInput($_SERVER['REQUEST_METHOD'] === 'POST');
    $input = getJsonBody();
    $id = $input['id'] ?? '';
    checkInput(is_string($id) && preg_match('/^[a-zA-Z0-9-]{12,36}$/D', $id) === 1, 'Mã bản sao không hợp lệ.');
    $pdo->beginTransaction();
    $lock = $pdo->prepare('SELECT id FROM plld_users WHERE id = ? FOR UPDATE');
    $lock->execute([$admin['id']]);
    $lock->fetch();
    $info = readSlot($pdo, $meta . $id)['value'];
    if ($action === 'backup_create') {
        // Retrying a timed-out request with the same ID must not replace the first copy.
        if (!$info) {
            $exportedAt = isoTime(nowMs());
            $rows = $pdo->query('SELECT payload, updated_at, deleted_at FROM plld_records WHERE deleted_at IS NULL ORDER BY record_date DESC, record_time DESC');
            $records = [];
            while ($row = $rows->fetch()) $records[] = unpackRecord($row);
            $settings = readSlot($pdo, $settingsId)['value'];
            checkInput(count($records) > 0 || $settings, 'Chưa có hồ sơ hoặc cài đặt để sao lưu.');
            $backup = ['format' => 'plld-backup', 'version' => 2, 'exportedAt' => $exportedAt,
                       'records' => $records, 'settings' => $settings];
            $info = ['id' => $id, 'exportedAt' => $exportedAt, 'count' => count($records),
                     'bytes' => strlen(encodeData($backup)), 'hasSettings' => $settings !== null];
            writeSlot($pdo, $prefix . $id, $backup, $id);
            writeSlot($pdo, $meta . $id, $info, $id);
        }
        $pdo->commit();
        jsonResponse(['ok' => true, 'backup' => $info]);
    }
    if (!$info) throw new DomainException('Không tìm thấy bản sao. Hãy tải lại danh sách.', 404);
    if ($action === 'backup_remove') {
        checkInput(($input['confirm'] ?? null) === 'remove_backup');
        $stmt = $pdo->prepare('DELETE FROM plld_settings WHERE id IN (?, ?)');
        $stmt->execute([$meta . $id, $prefix . $id]);
        if ($stmt->rowCount() !== 2) conflict();
        $pdo->commit();
        jsonResponse(['ok' => true]);
    }
    $backup = readSlot($pdo, $prefix . $id)['value'];
    checkInput($backup && count($backup['records']) === $info['count'], 'Bản sao không đầy đủ.');
    $pdo->commit();
    jsonResponse(['ok' => true, 'backup' => $backup]);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'workspace') {
    $pdo->beginTransaction();
    $draft = readSlot($pdo, $draftId);
    $settings = readSlot($pdo, $settingsId);
    if ($draft['value']) {
        foreach (['progress', 'results'] as $field) $draft['value'][$field] = (object) $draft['value'][$field];
    }
    $where = $authUser['role'] === 'admin' ? '' : ' WHERE deleted_at IS NULL';
    $rows = $pdo->query('SELECT payload, updated_at, deleted_at FROM plld_records' . $where);
    $records = [];
    while ($row = $rows->fetch()) $records[] = unpackRecord($row);
    $pdo->commit();
    jsonResponse(['ok' => true, 'user' => $authUser, 'records' => $records, 'draft' => $draft, 'settings' => $settings]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST' ||
    !in_array($action, ['draft', 'finish', 'preferences', 'edit', 'archive', 'restore', 'assign', 'import', 'purge'], true)) return;
if (in_array($action, ['archive', 'restore', 'assign', 'import', 'purge'], true)) $requireAdmin();
$input = getJsonBody();
$pdo->beginTransaction();
// Serialize writes from different tabs of the same account, including first-time slot creation.
$lock = $pdo->prepare('SELECT id FROM plld_users WHERE id = ? FOR UPDATE');
$lock->execute([$authUser['id']]);
$lock->fetch();
$result = ['ok' => true];

if ($action === 'draft' || $action === 'finish') {
    $autoCode = $action === 'draft' && ($input['autoCode'] ?? false) === true;
    if ($autoCode) {
        // Serialize allocation before the first consistent read in this transaction.
        $pdo->exec("INSERT INTO plld_settings (id,payload,updated_at,server_updated_ms)
            VALUES ('worker-number-lock','{}',UTC_TIMESTAMP(),0) ON DUPLICATE KEY UPDATE id=id");
    }
    $slot = readSlot($pdo, $draftId);
    $revision = $input['revision'] ?? null;
    $next = $input['next'] ?? null;
    checkInput(is_string($next) && preg_match('/^[a-zA-Z0-9-]{12,128}$/D', $next) && $next !== $revision);
    if ($action === 'draft') {
        checkInput(array_key_exists('draft', $input));
        $draft = $input['draft'];
        if ($draft !== null) checkDraft($draft);
        if ($autoCode && $draft !== null) {
            if ($slot['revision'] === $next && $slot['value']) {
                $draft['worker']['code'] = $slot['value']['worker']['code'];
            } else {
                if ($slot['value'] || $slot['revision'] !== $revision) conflict();
                $draft['worker']['code'] = nextCode($pdo, $draft['worker']['companyName']);
            }
            $result['workerCode'] = $draft['worker']['code'];
        }
        if ($slot['revision'] === $next && $slot['value'] === $draft) {
            // Response to the previous write was lost.
        } else {
            if ($slot['revision'] !== $revision) conflict();
            if ($slot['value'] && $draft && ($slot['value']['id'] !== $draft['id'] || $slot['value']['worker'] != $draft['worker'])) conflict();
            writeSlot($pdo, $draftId, $draft, $next);
        }
    } else {
        $record = $input['record'] ?? null;
        checkRecord($record);
        $existing = findLocked($pdo, $record['id']);
        if ($existing) {
            if ($slot['revision'] !== $next || $existing['deleted_at']) conflict();
            $result['record'] = unpackRecord($existing);
        } else {
            $draft = $slot['value'];
            if (!$draft || $slot['revision'] !== $revision || $draft['id'] !== $record['id']) conflict();
            foreach (['memory', 'visual', 'sound'] as $key) {
                checkInput(isset($record['tests'][$key]) === ($draft['worker']['selectedTests'][$key] ?? false), 'Chưa hoàn tất các bài đã chọn.');
            }
            foreach (['sound', 'visual'] as $key) {
                if (isset($record['tests'][$key])) checkRounds($record['tests'][$key]['rounds'], 10);
            }
            $record['worker'] = $draft['worker'];
            unset($record['worker']['selectedTests']);
            $result['record'] = persistRecord($pdo, $record, null);
            writeSlot($pdo, $draftId, null, $next);
        }
    }
    $result['revision'] = $next;
} elseif ($action === 'preferences') {
    $result['settingsRevision'] = savePreferences($pdo, $settingsId, $input['settings'] ?? null, $input['settingsRevision'] ?? null);
} elseif ($action === 'import') {
    $records = $input['records'] ?? null;
    checkInput(is_array($records));
    $result['added'] = $result['skipped'] = $result['restored'] = 0;
    $restore = $input['restore'] ?? [];
    checkInput(is_array($restore));
    foreach ($restore as $item) {
        $row = findLocked($pdo, $item['id'] ?? null);
        if (!$row || !$row['deleted_at'] || $row['updated_at'] !== ($item['updatedAt'] ?? null)) conflict();
        persistRecord($pdo, unpackRecord($row), $row);
        $result['restored']++;
    }
    foreach ($records as $record) {
        checkRecord($record);
        if (findLocked($pdo, $record['id'])) {
            $result['skipped']++;
            continue;
        }
        persistRecord($pdo, $record, null);
        $result['added']++;
    }
    if (isset($input['settings'])) {
        $result['settingsRevision'] = savePreferences($pdo, $settingsId, $input['settings'], $input['settingsRevision'] ?? null);
        $result['settingsRestored'] = true;
    }
} else {
    $items = $input['items'] ?? null;
    checkInput(is_array($items) && count($items) && ($action !== 'edit' || count($items) === 1));
    if ($action === 'purge') {
        checkInput(($input['confirm'] ?? null) === 'purge_trash', 'Chưa xác nhận xóa vĩnh viễn.');
        if (($input['emptyTrash'] ?? false) === true) {
            // Only empty precisely the set presented for confirmation. Do not
            // silently include a newly archived record from another session.
            $locked = $pdo->query('SELECT id FROM plld_records WHERE deleted_at IS NOT NULL ORDER BY id FOR UPDATE');
            $actual = $locked->fetchAll(PDO::FETCH_COLUMN);
            $expected = array_map('strval', array_column($items, 'id'));
            sort($actual, SORT_STRING);
            sort($expected, SORT_STRING);
            if ($actual !== $expected) conflict();
        }
        $result['removed'] = [];
        $delete = $pdo->prepare('DELETE FROM plld_records WHERE id = ? AND updated_at = ? AND deleted_at IS NOT NULL');
    }
    $result['records'] = [];
    foreach ($items as $item) {
        $row = findLocked($pdo, $item['id'] ?? null);
        if (!$row || $row['updated_at'] !== ($item['updatedAt'] ?? null) || (bool) $row['deleted_at'] !== in_array($action, ['restore', 'purge'], true)) conflict();
        $record = unpackRecord($row);
        if ($action === 'purge') {
            if ((string) $record['id'] !== (string) $item['id']) conflict();
            $delete->execute([(string) $record['id'], $row['updated_at']]);
            if ($delete->rowCount() !== 1) conflict();
            $result['removed'][] = $record['id'];
            continue;
        }
        if ($action === 'edit') {
            checkWorker($input['worker'] ?? null, !empty($record['worker']['companyName']));
            $record['worker'] = $input['worker'];
        } elseif ($action === 'assign') {
            if (trim($record['worker']['companyName'] ?? '') !== '') conflict();
            $record['worker']['companyName'] = trim($input['companyName'] ?? '');
            checkWorker($record['worker'], true);
        }
        $result['records'][] = persistRecord($pdo, $record, $row, $action === 'archive');
    }
}
$pdo->commit();
jsonResponse($result);
