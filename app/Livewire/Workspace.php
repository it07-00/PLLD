<?php

namespace App\Livewire;

use App\Domain\Workspace\AccountService;
use App\Domain\Workspace\WorkspaceActions;
use App\Models\User;
use App\Support\PortalSession;
use Closure;
use DomainException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Locked;
use Livewire\Attributes\Renderless;
use Livewire\Component;

final class Workspace extends Component
{
    #[Locked]
    public int $owner;

    public function mount(): void
    {
        $this->owner = auth()->id();
    }

    // The React form owns its unsaved fields. Never include them in a Livewire snapshot.
    private function perform(Closure $operation): array
    {
        $user = PortalSession::user();
        if (! $user || $user->id !== $this->owner) {
            return ['status' => 401, 'error' => 'Phiên làm việc đã thay đổi. Hãy đăng nhập lại.'];
        }
        try {
            return ['data' => $operation($user, app(WorkspaceActions::class))];
        } catch (AuthorizationException) {
            return ['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này.'];
        } catch (ValidationException) {
            return ['status' => 422, 'error' => 'Dữ liệu chưa hợp lệ. Hãy kiểm tra các trường bắt buộc.'];
        } catch (UniqueConstraintViolationException) {
            return ['status' => 409, 'error' => 'Trùng dữ liệu. Chưa lưu thay đổi.'];
        } catch (DomainException $e) {
            return ['status' => $e->getCode() ?: 422, 'error' => $e->getMessage()];
        }
    }

    #[Renderless]
    public function loadWorkspace(): array
    {
        return $this->perform(fn ($user, $workspace) => $workspace->load($user));
    }

    #[Renderless]
    public function project(array $input): array
    {
        return $this->perform(fn ($user, $workspace) => $workspace->project($user, $input));
    }

    #[Renderless]
    public function records(string $action, array $input): array
    {
        return $this->perform(fn ($user, $workspace) => $workspace->records($user, $action, $input));
    }

    #[Renderless]
    public function backups(string $action, array $input): array
    {
        return $this->perform(fn ($user, $workspace) => $workspace->backups($user, $action, $input));
    }

    #[Renderless]
    public function team(string $action, array $input): array
    {
        return $this->perform(fn ($user, $workspace) => $workspace->team($user, $action, $input));
    }

    #[Renderless]
    public function changePassword(array $input): array
    {
        return $this->perform(function (User $user) use ($input) {
            $updated = app(AccountService::class)->password($user, $input);
            session()->migrate(true);
            PortalSession::renew($updated);

            return [];
        });
    }

    public function render()
    {
        return view('livewire.workspace');
    }
}
