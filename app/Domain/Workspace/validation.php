<?php

declare(strict_types=1);

namespace App\Domain\Workspace;

use DateTimeImmutable;
use DomainException;

function nowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function checkInput(bool $condition, string $message = 'Dữ liệu không hợp lệ.'): void
{
    if (! $condition) {
        throw new DomainException($message);
    }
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
    return gmdate('Y-m-d\TH:i:s', intdiv($ms, 1000)).sprintf('.%03dZ', $ms % 1000);
}

function checkWorker($worker, bool $requireCompany = false): void
{
    checkInput(is_array($worker) && count($worker) <= 20 && is_string($worker['companyName'] ?? '') && is_string($worker['name'] ?? null) && trim($worker['name']) !== '', 'Thiếu họ tên.');
    foreach ($worker as $key => $value) {
        if ($key === 'selectedTests') {
            checkInput(is_array($value) && array_diff(array_keys($value), ['sound', 'visual', 'memory']) === [], 'Cấu hình bài kiểm tra không hợp lệ.');
            foreach ($value as $flag) {
                checkInput(is_bool($flag), 'Cấu hình bài kiểm tra không hợp lệ.');
            }

            continue;
        }
        checkInput(is_scalar($value) && mb_strlen((string) $value) <= 255, 'Thông tin người lao động không hợp lệ hoặc quá dài.');
    }
    if ($requireCompany) {
        checkInput(is_string($worker['code'] ?? ''));
    }
    foreach (['age', 'seniority'] as $key) {
        $n = $worker[$key] ?? '';
        checkInput($n === '' || (is_numeric($n) && is_finite((float) $n) && $n >= 0), 'Tuổi hoặc thâm niên không hợp lệ.');
    }
    if ($requireCompany) {
        checkInput(trim($worker['companyName'] ?? '') !== '', 'Thiếu tên công ty.');
    }
}

function checkRounds($rounds, int $min): void
{
    checkInput(is_array($rounds) && array_values($rounds) === $rounds && count($rounds) >= $min && count($rounds) <= 10, 'Số lượt đo không hợp lệ.');
    foreach ($rounds as $n) {
        checkInput((is_float($n) || is_int($n)) && $n >= 0 && is_finite($n), 'Phép đo không hợp lệ.');
    }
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
    checkInput(is_string($record['date'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2}$/D', $record['date'])
        && is_string($record['time'] ?? ''), 'Ngày giờ không hợp lệ.');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $record['date']);
    checkInput($date && $date->format('Y-m-d') === $record['date'] && preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/D', $record['time'] ?? ''), 'Ngày giờ không hợp lệ.');
    if (isset($record['createdAt'])) {
        checkInput(is_string($record['createdAt']) && strtotime($record['createdAt']) !== false
            && preg_match('/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/D', $record['createdAt']));
    }
    checkWorker($record['worker'] ?? null);
    checkTests($record['tests'] ?? null);
}

function checkDraft($draft): void
{
    checkInput(is_array($draft) && is_string($draft['id'] ?? null) && trim($draft['id']) !== '' && strlen($draft['id']) <= 128);
    checkWorker($draft['worker'] ?? null, true);
    $selected = $draft['worker']['selectedTests'] ?? [];
    $keys = ['sound', 'visual', 'memory'];
    checkInput(is_array($selected) && in_array(true, array_intersect_key($selected, array_flip($keys)), true), 'Chưa chọn bài kiểm tra.');
    foreach ($keys as $key) {
        checkInput(is_bool($selected[$key] ?? false));
    }
    checkTests($draft['results'] ?? null, true);
    checkInput(is_array($draft['progress'] ?? null));
    foreach (array_merge(array_keys($draft['results']), array_keys($draft['progress'])) as $key) {
        checkInput(in_array($key, $keys, true) && ($selected[$key] ?? null) === true);
    }
    foreach ($draft['progress'] as $key => $progress) {
        checkInput(is_array($progress), 'Tiến độ kiểm tra không hợp lệ.');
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
                checkInput(is_array($shape), 'Dữ liệu hình không hợp lệ.');
                $id = $shape['id'] ?? null;
                checkInput(is_int($id) && $id >= 0 && $id < 18 && ! isset($seen[$id]));
                $seen[$id] = true;
            }
        }
        checkInput(count($progress['selected']) <= 6 && ($phase === 'ready' || count($progress['targets']) === 6)
            && (! in_array($phase, ['select', 'result'], true) || count($progress['allShapes']) === 18));
    }
    checkInput(empty($draft['record']));
}

function unpackRecord(array $row): array
{
    $record = json_decode($row['payload'], true, 512, JSON_THROW_ON_ERROR);
    $record['updatedAt'] = $row['updated_at'];
    $record['deletedAt'] = $row['deleted_at'];

    return $record;
}
