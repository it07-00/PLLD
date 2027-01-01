<?php

declare(strict_types=1);

namespace App\Domain\Workspace;

use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;

final class BackupService
{
    public function __construct(private RecordService $store) {}

    public function execute(User $user, string $action, array $input): array
    {
        return DB::transaction(function () use ($user, $action, $input) {
            $prefix = 'backup:'.$user->id.':';
            $meta = 'backup-meta:'.$user->id.':';
            $settingsId = 'preferences:'.$user->id;
            // All writers (including preferences) take the same owner lock first.
            $user->newQuery()->lockForUpdate()->findOrFail($user->id);
            if ($action === 'backups') {
                $backups = DB::table('plld_settings')->where('id', 'like', $meta.'%')->orderByDesc('server_updated_ms')->orderByDesc('id')
                    ->pluck('payload')->map(fn ($raw) => json_decode($raw, true, 512, JSON_THROW_ON_ERROR)['value'])->all();

                return compact('backups');
            }
            $id = $input['id'] ?? '';
            checkInput(is_string($id) && preg_match('/^[a-zA-Z0-9-]{12,36}$/D', $id), 'Mã bản sao không hợp lệ.');
            $removed = 'backup-gone:'.$user->id.':'.$id;
            $slots = DB::table('plld_settings')->whereIn('id', [$prefix.$id, $meta.$id, $removed])
                ->orderBy('id')->lockForUpdate()->pluck('id');
            if ($slots->contains($removed)) {
                if ($action === 'backup_create') {
                    conflict();
                }
                throw new DomainException('Bản sao đã bị xóa. Hãy tải lại danh sách.', 404);
            }
            $info = $this->store->readSlot($meta.$id)['value'];
            if ($slots->count() !== ($info ? 2 : 0)) {
                throw new DomainException('Bản sao không đầy đủ. Không thể ghi đè.', 409);
            }
            if ($action === 'backup_create') {
                // Retrying a timed-out request with the same ID must not replace the first copy.
                if (! $info) {
                    $exportedAt = isoTime(nowMs());
                    $records = $this->store->records();
                    $settings = $this->store->readSlot($settingsId)['value'];
                    checkInput(count($records) > 0 || $settings, 'Chưa có hồ sơ hoặc cài đặt để sao lưu.');
                    $backup = ['format' => 'plld-backup', 'version' => 2, 'exportedAt' => $exportedAt,
                        'records' => $records, 'settings' => $settings];
                    $info = ['id' => $id, 'exportedAt' => $exportedAt, 'count' => count($records),
                        'bytes' => strlen(encodeData($backup)), 'hasSettings' => $settings !== null];
                    $this->store->writeSlot($prefix.$id, $backup, $id);
                    $this->store->writeSlot($meta.$id, $info, $id);
                }

                return ['backup' => $info];
            }
            if (! $info) {
                throw new DomainException('Không tìm thấy bản sao. Hãy tải lại danh sách.', 404);
            }
            if ($action === 'backup_remove') {
                checkInput(($input['confirm'] ?? null) === 'remove_backup');
                if (DB::table('plld_settings')->whereIn('id', [$meta.$id, $prefix.$id])->delete() !== 2) {
                    conflict();
                }
                // Keep only the consumed request ID. A delayed retry must not recreate the copy.
                $this->store->writeSlot($removed, null, $id);

                return [];
            }
            $backup = $this->store->readSlot($prefix.$id)['value'];
            checkInput(is_array($backup['records'] ?? null) && count($backup['records']) === $info['count']
                && $backup['exportedAt'] === $info['exportedAt'], 'Bản sao không đầy đủ.');

            return compact('backup');
        }, 3);
    }
}
