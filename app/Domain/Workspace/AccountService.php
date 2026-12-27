<?php

namespace App\Domain\Workspace;

use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

final class AccountService
{
    public const TEAM = ['users', 'create_user', 'update_user', 'toggle_user', 'reset_password'];

    public function password(User $actor, array $input): User
    {
        $data = Validator::make($input, ['currentPassword' => 'required|string', 'newPassword' => 'required|string|min:6|max:72'])->validate();

        return DB::transaction(function () use ($actor, $data) {
            $user = User::lockForUpdate()->findOrFail($actor->id);
            if (! Hash::check($data['currentPassword'], $user->password_hash)) {
                throw new DomainException('Mật khẩu hiện tại không đúng.', 400);
            }
            $user->update(['password_hash' => Hash::make($data['newPassword'])]);

            return $user;
        });
    }

    public function manage(User $actor, string $action, array $input): array
    {
        Gate::forUser($actor)->authorize('admin');
        if (! in_array($action, self::TEAM, true)) {
            throw new DomainException('Thao tác không hợp lệ.', 404);
        }
        if ($action === 'users') {
            return ['users' => User::orderBy('id')->get()->map(fn (User $u) => $u->profile() + ['isActive' => $u->is_active, 'createdAt' => $u->getRawOriginal('created_at')])];
        }
        if ($action === 'create_user') {
            $data = Validator::make($input, ['username' => ['required', 'string', 'regex:/^[a-zA-Z0-9_.-]{3,32}$/D'], 'fullName' => 'nullable|string|max:128', 'password' => 'required|string|min:6|max:72', 'role' => 'sometimes|in:staff,admin'])->validate();
            $name = strtolower($data['username']);
            if (User::where('username', $name)->exists()) {
                throw new DomainException('Tên đăng nhập đã tồn tại.', 409);
            }
            $user = User::create(['username' => $name, 'full_name' => trim($data['fullName'] ?? '') ?: $name, 'role' => $data['role'] ?? 'staff', 'password_hash' => Hash::make($data['password']), 'is_active' => true]);

            return ['user' => $user->profile() + ['isActive' => true]];
        }
        Validator::make($input, ['userId' => 'required|integer|min:1'])->validate();
        if ($action === 'update_user') {
            $data = Validator::make($input, [
                'fullName' => 'required|string|max:128',
                'role' => 'sometimes|in:staff,admin',
            ])->validate();

            return DB::transaction(function () use ($actor, $data, $input) {
                $target = User::lockForUpdate()->findOrFail((int) $input['userId']);
                if ($target->id === $actor->id && isset($data['role']) && $data['role'] !== $target->role) {
                    throw new DomainException('Không thể tự hạ quyền quản trị của chính mình.', 400);
                }
                $target->update([
                    'full_name' => trim($data['fullName']),
                    'role' => $data['role'] ?? $target->role,
                ]);

                return ['user' => $target->fresh()->profile() + ['isActive' => $target->is_active]];
            });
        }
        if ((int) $input['userId'] === $actor->id) {
            throw new DomainException('Không thể tự khóa hoặc đặt lại mật khẩu tại đây.', 400);
        }

        return DB::transaction(function () use ($input, $action) {
            $target = User::lockForUpdate()->findOrFail((int) $input['userId']);
            if ($action === 'toggle_user') {
                $target->update(['is_active' => ! $target->is_active]);
            } else {
                Validator::make($input, ['newPassword' => 'required|string|min:6|max:72'])->validate();
                $target->update(['password_hash' => Hash::make($input['newPassword'])]);
            }

            return [];
        });
    }
}
