<?php

namespace App\Domain\Workspace;

use App\Domain\Occupation\ProjectService;
use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\Gate;

final class WorkspaceActions
{
    public const BACKUPS = ['backups', 'backup_create', 'backup_read', 'backup_remove'];

    public const RECORDS = ['draft', 'finish', 'preferences', 'edit', 'archive', 'restore', 'assign', 'import', 'purge'];

    public function __construct(
        private RecordService $records,
        private ProjectService $projects,
        private BackupService $backups,
        private AccountService $accounts,
    ) {}

    public function load(User $user): array
    {
        return $this->records->workspace($user) + $this->projects->execute($user, ['op' => 'list']);
    }

    public function project(User $user, array $input): array
    {
        return $this->projects->execute($user, $input);
    }

    public function records(User $user, string $action, array $input): array
    {
        if (! in_array($action, self::RECORDS, true)) {
            throw new DomainException('Thao tác hồ sơ không hợp lệ.', 404);
        }
        if (in_array($action, ['edit', 'archive', 'restore', 'assign', 'import', 'purge'], true)) {
            Gate::forUser($user)->authorize('admin');
        }

        return $this->records->execute($user, $action, $input);
    }

    public function backups(User $user, string $action, array $input): array
    {
        Gate::forUser($user)->authorize('admin');
        if (! in_array($action, self::BACKUPS, true)) {
            throw new DomainException('Thao tác sao lưu không hợp lệ.', 404);
        }

        return $this->backups->execute($user, $action, $input);
    }

    public function team(User $user, string $action, array $input): array
    {
        return $this->accounts->manage($user, $action, $input);
    }
}
