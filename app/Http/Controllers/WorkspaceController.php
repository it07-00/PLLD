<?php

namespace App\Http\Controllers;

use App\Domain\Occupation\ProjectService;
use App\Domain\Workspace\BackupService;
use App\Domain\Workspace\RecordService;
use DomainException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class WorkspaceController
{
    public const READ = ['me', 'workspace', 'ping', 'backups', 'users'];

    public const WRITE = ['logout', 'change_password', 'create_user', 'update_user', 'reset_password', 'toggle_user', 'occupation', 'backup_create', 'backup_read', 'backup_remove', 'draft', 'finish', 'preferences', 'edit', 'archive', 'restore', 'assign', 'import', 'purge'];

    private const ADMIN = ['create_user', 'update_user', 'toggle_user', 'reset_password', 'users', 'backups', 'backup_create', 'backup_read', 'backup_remove', 'archive', 'restore', 'assign', 'import', 'purge'];

    public function __invoke(Request $request, RecordService $records, BackupService $backups, ProjectService $projects, AccountController $accounts, ?string $operation = null): array
    {
        $action = $operation ?? $request->query('action');
        if ($action === 'sync') {
            throw new DomainException('Đồng bộ đã tạm dừng.', 410);
        }
        if ($action === 'login' && $request->isMethod('POST')) {
            return $accounts->login($request);
        }
        if (! in_array($action, $request->isMethod('GET') ? self::READ : self::WRITE, true)) {
            throw new DomainException('Không có thao tác này.', 404);
        }
        $user = $request->user('sanctum');
        if (! $user?->is_active || ! $request->bearerToken()) {
            throw new DomainException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401);
        }
        $request->setUserResolver(fn () => $user);
        if (in_array($action, self::ADMIN, true)) {
            Gate::forUser($user)->authorize('admin');
        }
        $body = $request->json()->all();
        $data = match ($action) {
            'me' => ['user' => $user->profile()],
            'logout' => $this->logout($user),
            'change_password' => $accounts->password($request),
            'users','create_user','update_user','toggle_user','reset_password' => $accounts->manage($request, $action),
            'ping' => ['serverTime' => now()->getTimestampMs(), 'activeRecords' => DB::table('plld_records')->whereNull('deleted_at')->count()],
            'workspace' => $records->workspace($user) + $projects->execute($user, ['op' => 'list']),
            'backups','backup_create','backup_read','backup_remove' => $backups->execute($user, $action, $body),
            'occupation' => $projects->execute($user, $body),
            default => $records->execute($user, $action, $body),
        };

        return ['ok' => true] + $data;
    }

    private function logout($user): array
    {
        $user->currentAccessToken()->delete();

        return [];
    }
}
