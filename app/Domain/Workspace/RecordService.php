<?php

declare(strict_types=1);

namespace App\Domain\Workspace;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Normalizer;

final class RecordService
{
    public function execute(User $user, string $action, array $input): array
    {
        return DB::transaction(function () use ($user, $action, $input) {
            $user->newQuery()->lockForUpdate()->findOrFail($user->id);

            return $this->apply($user, $action, $input);
        }, 3);
    }

    public function workspace(User $user): array
    {
        $draft = $this->readSlot('draft:'.$user->id);
        $settings = $this->readSlot('preferences:'.$user->id);
        if ($draft['value']) {
            foreach (['progress', 'results'] as $field) {
                $draft['value'][$field] = (object) $draft['value'][$field];
            }
        }
        $records = $this->records($user->isAdmin());

        return ['user' => $user->profile()] + compact('records', 'draft', 'settings');
    }

    public function records(bool $includeTrash = false): array
    {
        return DB::table('plld_records')->when(! $includeTrash, fn ($q) => $q->whereNull('deleted_at'))
            ->orderByDesc('record_date')->orderByDesc('record_time')
            ->get(['payload', 'updated_at', 'deleted_at'])->map(fn ($row) => unpackRecord((array) $row))->all();
    }

    public function readSlot(string $id): array
    {
        $raw = DB::table('plld_settings')->where('id', $id)->value('payload');

        return $raw === null ? ['revision' => '', 'value' => null] : json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    }

    public function writeSlot(string $id, $value, string $revision): void
    {
        DB::table('plld_settings')->updateOrInsert(compact('id'), [
            'payload' => encodeData(compact('value', 'revision')), 'updated_at' => isoTime(nowMs()), 'server_updated_ms' => nowMs(),
        ]);
    }

    private function sameWorker(array $left, array $right): bool
    {
        ksort($left);
        ksort($right);
        if (isset($left['selectedTests']) && is_array($left['selectedTests'])) {
            ksort($left['selectedTests']);
        }
        if (isset($right['selectedTests']) && is_array($right['selectedTests'])) {
            ksort($right['selectedTests']);
        }

        return $left === $right;
    }

    private function findLocked($id): ?array
    {
        checkInput(is_string($id) || is_int($id));
        $row = DB::table('plld_records')->where('id', (string) $id)->lockForUpdate()->first();

        return $row ? (array) $row : null;
    }

    private function persistRecord(array $record, ?array $previous, bool $archive = false): array
    {
        $ms = max(nowMs(), (int) ($previous['server_updated_ms'] ?? 0) + 1);
        if (isoTime($ms) === ($previous['updated_at'] ?? null)) {
            $ms++;
        }
        $record['updatedAt'] = isoTime($ms);
        $record['deletedAt'] = $archive ? $record['updatedAt'] : null;
        unset($record['deviceId']);

        $values = ['record_date' => $record['date'], 'record_time' => $record['time'] ?? '',
            'company_name' => $record['worker']['companyName'] ?? '', 'worker_name' => $record['worker']['name'],
            'payload' => encodeData($record), 'updated_at' => $record['updatedAt'], 'deleted_at' => $record['deletedAt'],
            'server_updated_ms' => $ms];
        $id = (string) $record['id'];
        if ($previous) {
            DB::table('plld_records')->where('id', $id)->update($values);
        } else {
            DB::table('plld_records')->insert(['id' => $id] + $values);
        }

        return $record;
    }

    private function nextCode(string $company): string
    {
        $normalize = static function (string $value): string {
            if (class_exists('Normalizer')) {
                $value = Normalizer::normalize($value);
            }

            return mb_strtolower(preg_replace('/\s+/u', ' ', trim($value)), 'UTF-8');
        };
        $key = $normalize($company);
        $max = 0;
        $consider = static function ($worker) use (&$max, $normalize, $key): void {
            if (! $worker || $normalize($worker['companyName'] ?? '') !== $key) {
                return;
            }
            $code = trim((string) ($worker['code'] ?? ''));
            if (preg_match('/^\d+$/D', $code)) {
                $max = max($max, (int) $code);
            }
        };

        foreach (DB::table('plld_records')->whereNull('deleted_at')->select(['company_name', 'payload->worker->code as code'])->cursor() as $row) {
            $consider(['companyName' => $row->company_name, 'code' => $row->code]);
        }
        foreach (DB::table('plld_settings')->where('id', 'like', 'draft:%')->select('payload')->cursor() as $row) {
            $consider(json_decode($row->payload, true)['value']['worker'] ?? null);
        }
        checkInput($max < PHP_INT_MAX, 'Cần nhập số thứ tự thủ công.');

        return str_pad((string) ($max + 1), 2, '0', STR_PAD_LEFT);
    }

    private function savePreferences(string $id, $settings, $revision): string
    {
        if ($this->readSlot($id)['revision'] !== $revision) {
            conflict();
        }
        checkInput(is_array($settings) && (bool) $settings && array_diff(array_keys($settings), ['companyName', 'defaultUnit', 'logo']) === []);
        foreach (['companyName', 'defaultUnit', 'logo'] as $key) {
            checkInput(is_string($settings[$key] ?? ''));
        }
        $logo = $settings['logo'] ?? '';
        if ($logo !== '') {
            $message = 'Logo phải là ảnh PNG, JPEG, WebP hoặc GIF hợp lệ, tối đa 2 MB.';
            checkInput(strlen($logo) <= 2800000, $message);
            checkInput(preg_match('~^data:image/(png|jpe?g|webp|gif);base64,~D', $logo, $matches) === 1, $message);
            $bytes = base64_decode(substr($logo, strlen($matches[0])), true);
            checkInput($bytes !== false && strlen($bytes) <= 2000000, $message);
            $image = @getimagesizefromstring($bytes);
            checkInput($image && $image['mime'] === 'image/'.($matches[1] === 'jpg' ? 'jpeg' : $matches[1]), $message);
        }
        $next = bin2hex(random_bytes(16));
        $this->writeSlot($id, $settings, $next);

        return $next;
    }

    private function apply(User $user, string $action, array $input): array
    {
        $draftId = 'draft:'.$user->id;
        $settingsId = 'preferences:'.$user->id;
        $result = ['ok' => true];

        if ($action === 'draft' || $action === 'finish') {
            $autoCode = $action === 'draft' && ($input['autoCode'] ?? false) === true;
            if ($action === 'draft' && ($input['draft'] ?? null) !== null) {
                // Serialize code allocation and manual code writes before the first consistent read in this transaction.
                DB::table('plld_settings')->upsert([['id' => 'worker-number-lock', 'payload' => '{}', 'updated_at' => isoTime(nowMs()), 'server_updated_ms' => 0]], ['id'], ['updated_at']);
            }
            $slot = $this->readSlot($draftId);
            $revision = $input['revision'] ?? null;
            $next = $input['next'] ?? null;
            checkInput(is_string($next) && preg_match('/^[a-zA-Z0-9-]{12,128}$/D', $next) && $next !== $revision);
            if ($action === 'draft') {
                checkInput(array_key_exists('draft', $input));
                $draft = $input['draft'];
                if ($draft !== null) {
                    checkDraft($draft);
                }
                if ($autoCode && $draft !== null) {
                    if ($slot['revision'] === $next && $slot['value']) {
                        $draft['worker']['code'] = $slot['value']['worker']['code'];
                    } else {
                        if ($slot['value'] || $slot['revision'] !== $revision) {
                            conflict();
                        }
                        $draft['worker']['code'] = $this->nextCode($draft['worker']['companyName']);
                    }
                    $result['workerCode'] = $draft['worker']['code'];
                }
                if ($slot['revision'] === $next && $slot['value'] === $draft) {
                    // Response to the previous write was lost.
                } else {
                    if ($slot['revision'] !== $revision) {
                        conflict();
                    }
                    if (! $slot['value'] && $draft && $this->findLocked($draft['id'])) {
                        throw new \DomainException('Mã phiên này đã có hồ sơ trên máy chủ.', 409);
                    }
                    if ($slot['value'] && $draft && ($slot['value']['id'] !== $draft['id'] || ! $this->sameWorker($slot['value']['worker'], $draft['worker']))) {
                        conflict();
                    }
                    $this->writeSlot($draftId, $draft, $next);
                }
            } else {
                $record = $input['record'] ?? null;
                checkRecord($record);
                $existing = $this->findLocked($record['id']);
                if ($existing) {
                    if ($slot['revision'] !== $next || $existing['deleted_at']) {
                        conflict();
                    }
                    $result['record'] = unpackRecord($existing);
                } else {
                    $draft = $slot['value'];
                    if (! $draft || $slot['revision'] !== $revision || $draft['id'] !== $record['id']) {
                        conflict();
                    }
                    foreach (['memory', 'visual', 'sound'] as $key) {
                        checkInput(isset($record['tests'][$key]) === ($draft['worker']['selectedTests'][$key] ?? false), 'Chưa hoàn tất các bài đã chọn.');
                    }
                    foreach (['sound', 'visual'] as $key) {
                        if (isset($record['tests'][$key])) {
                            checkRounds($record['tests'][$key]['rounds'], 10);
                        }
                    }
                    $record['worker'] = $draft['worker'];
                    unset($record['worker']['selectedTests']);
                    $result['record'] = $this->persistRecord($record, null);
                    $this->writeSlot($draftId, null, $next);
                }
            }
            $result['revision'] = $next;
        } elseif ($action === 'preferences') {
            $result['settingsRevision'] = $this->savePreferences($settingsId, $input['settings'] ?? null, $input['settingsRevision'] ?? null);
        } elseif ($action === 'import') {
            $records = $input['records'] ?? null;
            checkInput(is_array($records));
            $result['added'] = $result['skipped'] = $result['restored'] = 0;
            $restore = $input['restore'] ?? [];
            checkInput(is_array($restore));
            foreach ($restore as $item) {
                checkInput(is_array($item) && (is_string($item['id'] ?? null) || is_int($item['id'] ?? null)), 'Mã hồ sơ không hợp lệ.');
                $row = $this->findLocked($item['id']);
                if (! $row || ! $row['deleted_at'] || $row['updated_at'] !== ($item['updatedAt'] ?? null)) {
                    conflict();
                }
                $this->persistRecord(unpackRecord($row), $row);
                $result['restored']++;
            }
            foreach ($records as $record) {
                checkRecord($record);
                if ($this->findLocked($record['id'])) {
                    $result['skipped']++;

                    continue;
                }
                $this->persistRecord($record, null);
                $result['added']++;
            }
            if (isset($input['settings'])) {
                $result['settingsRevision'] = $this->savePreferences($settingsId, $input['settings'], $input['settingsRevision'] ?? null);
                $result['settingsRestored'] = true;
            }
        } else {
            $items = $input['items'] ?? null;
            checkInput(is_array($items) && count($items) && ($action !== 'edit' || count($items) === 1));
            foreach ($items as $item) {
                checkInput(is_array($item) && (is_string($item['id'] ?? null) || is_int($item['id'] ?? null)), 'Mã hồ sơ không hợp lệ.');
            }
            if ($action === 'assign') {
                checkInput(is_string($input['companyName'] ?? null), 'Tên công ty không hợp lệ.');
            }
            if ($action === 'purge') {
                checkInput(($input['confirm'] ?? null) === 'purge_trash', 'Chưa xác nhận xóa vĩnh viễn.');
                if (($input['emptyTrash'] ?? false) === true) {
                    // Only empty precisely the set presented for confirmation. Do not
                    // silently include a newly archived record from another session.
                    $actual = DB::table('plld_records')->whereNotNull('deleted_at')->orderBy('id')->lockForUpdate()->pluck('id')->all();
                    $expected = array_map('strval', array_column($items, 'id'));
                    sort($actual, SORT_STRING);
                    sort($expected, SORT_STRING);
                    if ($actual !== $expected) {
                        conflict();
                    }
                }
                $result['removed'] = [];
            }
            $result['records'] = [];
            foreach ($items as $item) {
                $row = $this->findLocked($item['id'] ?? null);
                if (! $row || $row['updated_at'] !== ($item['updatedAt'] ?? null) || (bool) $row['deleted_at'] !== in_array($action, ['restore', 'purge'], true)) {
                    conflict();
                }
                $record = unpackRecord($row);
                if ($action === 'purge') {
                    if ((string) $record['id'] !== (string) $item['id']) {
                        conflict();
                    }
                    $removed = DB::table('plld_records')->where('id', (string) $record['id'])->where('updated_at', $row['updated_at'])->whereNotNull('deleted_at')->delete();
                    if ($removed !== 1) {
                        conflict();
                    }
                    $result['removed'][] = $record['id'];

                    continue;
                }
                if ($action === 'edit') {
                    checkWorker($input['worker'] ?? null, ! empty($record['worker']['companyName']));
                    $record['worker'] = $input['worker'];
                } elseif ($action === 'assign') {
                    if (trim($record['worker']['companyName'] ?? '') !== '') {
                        conflict();
                    }
                    $record['worker']['companyName'] = trim($input['companyName'] ?? '');
                    checkWorker($record['worker'], true);
                }
                $result['records'][] = $this->persistRecord($record, $row, $action === 'archive');
            }
        }

        return $result;
    }
}
