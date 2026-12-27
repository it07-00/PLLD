<?php

namespace App\Http\Controllers;

use App\Domain\Workspace\AccountService;
use App\Domain\Workspace\WorkspaceActions;
use DomainException;
use Illuminate\Http\Request;

class WorkspaceController
{
    public const READ = ['workspace', 'backups', 'users'];

    public const WRITE = ['logout', 'change_password', 'create_user', 'update_user', 'reset_password', 'toggle_user', 'occupation', 'backup_create', 'backup_read', 'backup_remove', 'draft', 'finish', 'preferences', 'edit', 'archive', 'restore', 'assign', 'import', 'purge'];

    public function __invoke(Request $request, WorkspaceActions $workspace, AccountService $accounts, string $operation): array
    {
        $user = $request->user('sanctum');
        if (! $user?->is_active || ! $request->bearerToken()) {
            throw new DomainException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401);
        }
        $body = $request->json()->all();
        $data = match (true) {
            $operation === 'logout' => $this->logout($user),
            $operation === 'change_password' => ['token' => $accounts->password($user, $body)->issueToken()],
            $operation === 'workspace' => $workspace->load($user),
            $operation === 'occupation' => $workspace->project($user, $body),
            in_array($operation, AccountService::TEAM, true) => $workspace->team($user, $operation, $body),
            in_array($operation, WorkspaceActions::BACKUPS, true) => $workspace->backups($user, $operation, $body),
            default => $workspace->records($user, $operation, $body),
        };

        return ['ok' => true] + $data;
    }

    private function logout($user): array
    {
        $user->currentAccessToken()->delete();

        return [];
    }
}
