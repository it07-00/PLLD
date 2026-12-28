<?php

declare(strict_types=1);

namespace App\Domain\Workspace;

use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;

final class AccountService
{
    public const TEAM = ['users', 'create_user', 'update_user', 'toggle_user', 'reset_password'];

    public function authenticate(string $rawUsername, string $password, string $ip): User
    {
        $username = strtolower(trim($rawUsername));
        $key = 'plld-login:'.$ip.':'.$username;

        if (RateLimiter::tooManyAttempts($key, 8)) {
            throw new DomainException('Đăng nhập sai nhiều lần. Vui lòng thử lại sau một phút.', 429);
        }

        $user = User::query()->where('username', $username)->first();
        if (! $user || ! Hash::check($password, $user->password_hash)) {
            RateLimiter::hit($key, 60);
            throw new DomainException('Sai tên đăng nhập hoặc mật khẩu.', 401);
        }

        if (! $user->is_active) {
            throw new DomainException('Tài khoản đã bị khóa.', 403);
        }

        RateLimiter::clear($key);

        return $user;
    }

    public function resolvePortalHome(User $user): string
    {
        if ($user->isAdmin()) {
            return '/';
        }

        $memberships = DB::table('occ_members')->where('user_id', $user->id);

        return match (true) {
            (clone $memberships)->where('role', 'surveyor')->exists() => '/?page=tasks',
            $memberships->exists() => '/?page=projects',
            default => '/',
        };
    }

    /**
     * @param  array<string, mixed>  $input
     */
    public function password(User $actor, array $input): User
    {
        $data = Validator::make($input, [
            'currentPassword' => 'required|string',
            'newPassword' => 'required|string|min:6|max:72',
        ])->validate();

        return DB::transaction(function () use ($actor, $data): User {
            $user = User::query()->lockForUpdate()->findOrFail($actor->id);
            if (! Hash::check($data['currentPassword'], $user->password_hash)) {
                throw new DomainException('Mật khẩu hiện tại không đúng.', 400);
            }
            $user->update(['password_hash' => Hash::make($data['newPassword'])]);

            return $user;
        });
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function manage(User $actor, string $action, array $input): array
    {
        Gate::forUser($actor)->authorize('admin');
        if (! in_array($action, self::TEAM, true)) {
            throw new DomainException('Thao tác không hợp lệ.', 404);
        }

        if ($action === 'users') {
            return [
                'users' => User::query()
                    ->orderBy('id')
                    ->get()
                    ->map(static fn (User $u): array => $u->profile() + [
                        'isActive' => $u->is_active,
                        'createdAt' => $u->getRawOriginal('created_at'),
                    ]),
            ];
        }

        if ($action === 'create_user') {
            $data = Validator::make($input, [
                'username' => ['required', 'string', 'regex:/^[a-zA-Z0-9_.-]{3,32}$/D'],
                'fullName' => 'nullable|string|max:128',
                'password' => 'required|string|min:6|max:72',
                'role' => 'sometimes|in:staff,admin',
            ])->validate();

            $name = strtolower($data['username']);
            if (User::query()->where('username', $name)->exists()) {
                throw new DomainException('Tên đăng nhập đã tồn tại.', 409);
            }

            $user = User::query()->create([
                'username' => $name,
                'full_name' => trim((string) ($data['fullName'] ?? '')) ?: $name,
                'role' => $data['role'] ?? 'staff',
                'password_hash' => Hash::make($data['password']),
                'is_active' => true,
            ]);

            return ['user' => $user->profile() + ['isActive' => true]];
        }

        Validator::make($input, ['userId' => 'required|integer|min:1'])->validate();
        $targetId = (int) $input['userId'];

        if ($action === 'update_user') {
            $data = Validator::make($input, [
                'fullName' => 'required|string|max:128',
                'role' => 'sometimes|in:staff,admin',
            ])->validate();

            return DB::transaction(function () use ($actor, $data, $targetId): array {
                $target = $this->teamMemberForUpdate($targetId);
                if ($target->id === $actor->id && isset($data['role']) && $data['role'] !== $target->role) {
                    throw new DomainException('Không thể tự hạ quyền quản trị của chính mình.', 400);
                }
                $target->update([
                    'full_name' => trim($data['fullName']),
                    'role' => $data['role'] ?? $target->role,
                ]);
                $fresh = $target->fresh() ?? $target;

                return ['user' => $fresh->profile() + ['isActive' => $fresh->is_active]];
            });
        }

        if ($targetId === $actor->id) {
            throw new DomainException('Không thể tự khóa hoặc đặt lại mật khẩu tại đây.', 400);
        }

        return DB::transaction(function () use ($input, $action, $targetId): array {
            $target = $this->teamMemberForUpdate($targetId);
            if ($action === 'toggle_user') {
                $target->update(['is_active' => ! $target->is_active]);
            } else {
                Validator::make($input, ['newPassword' => 'required|string|min:6|max:72'])->validate();
                $target->update(['password_hash' => Hash::make((string) $input['newPassword'])]);
            }

            return [];
        });
    }

    private function teamMemberForUpdate(int $id): User
    {
        return User::query()->lockForUpdate()->find($id)
            ?? throw new DomainException('Không tìm thấy tài khoản.', 404);
    }
}
