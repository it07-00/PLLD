<?php

namespace App\Http\Controllers;

use App\Models\User;
use DomainException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

final class AccountController
{
    public function login(Request $request): array
    {
        $data = $request->validate(['username' => 'required|string|max:64', 'password' => 'required|string|max:1024']);
        $username = strtolower(trim($data['username']));
        $key = 'plld-login:'.$request->ip().':'.$username;
        if (RateLimiter::tooManyAttempts($key, 8)) {
            throw new DomainException('Đăng nhập sai nhiều lần. Vui lòng thử lại sau một phút.', 429);
        }
        $user = User::where('username', $username)->first();
        if (! $user || ! Hash::check($data['password'], $user->password_hash)) {
            RateLimiter::hit($key, 60);
            throw new DomainException('Sai tên đăng nhập hoặc mật khẩu.', 401);
        }
        if (! $user->is_active) {
            throw new DomainException('Tài khoản đã bị khóa.', 403);
        }
        RateLimiter::clear($key);

        return ['ok' => true, 'token' => $user->issueToken(), 'user' => $user->profile()];
    }

    public function password(Request $request): array
    {
        $data = $request->validate(['currentPassword' => 'required|string', 'newPassword' => 'required|string|min:6|max:72']);

        return DB::transaction(function () use ($request, $data) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);
            if (! Hash::check($data['currentPassword'], $user->password_hash)) {
                throw new DomainException('Mật khẩu hiện tại không đúng.', 400);
            }
            $user->update(['password_hash' => Hash::make($data['newPassword'])]);

            return ['token' => $user->issueToken()];
        });
    }

    public function manage(Request $request, string $action): array
    {
        if ($action === 'users') {
            return ['users' => User::orderBy('id')->get()->map(fn (User $u) => $u->profile() + ['isActive' => $u->is_active, 'createdAt' => $u->getRawOriginal('created_at')])];
        }
        if ($action === 'create_user') {
            $data = $request->validate(['username' => ['required', 'string', 'regex:/^[a-zA-Z0-9_.-]{3,32}$/D'], 'fullName' => 'nullable|string|max:128', 'password' => 'required|string|min:6|max:72', 'role' => 'sometimes|in:staff,admin']);
            $name = strtolower($data['username']);
            if (User::where('username', $name)->exists()) {
                throw new DomainException('Tên đăng nhập đã tồn tại.', 409);
            }
            $user = User::create(['username' => $name, 'full_name' => trim($data['fullName'] ?? '') ?: $name, 'role' => $data['role'] ?? 'staff', 'password_hash' => Hash::make($data['password']), 'is_active' => true]);

            return ['user' => $user->profile() + ['isActive' => true]];
        }
        $request->validate(['userId' => 'required|integer|min:1']);
        if ($action === 'update_user') {
            $data = $request->validate([
                'fullName' => 'required|string|max:128',
                'role' => 'sometimes|in:staff,admin',
            ]);

            return DB::transaction(function () use ($request, $data) {
                $target = User::lockForUpdate()->findOrFail($request->integer('userId'));
                if ($target->id === $request->user()->id && isset($data['role']) && $data['role'] !== $target->role) {
                    throw new DomainException('Không thể tự hạ quyền quản trị của chính mình.', 400);
                }
                $target->update([
                    'full_name' => trim($data['fullName']),
                    'role' => $data['role'] ?? $target->role,
                ]);

                return ['user' => $target->fresh()->profile() + ['isActive' => $target->is_active]];
            });
        }
        if ($request->integer('userId') === $request->user()->id) {
            throw new DomainException('Không thể tự khóa hoặc đặt lại mật khẩu tại đây.', 400);
        }

        return DB::transaction(function () use ($request, $action) {
            $target = User::lockForUpdate()->findOrFail($request->integer('userId'));
            if ($action === 'toggle_user') {
                $target->update(['is_active' => ! $target->is_active]);
            } else {
                $request->validate(['newPassword' => 'required|string|min:6|max:72']);
                $target->update(['password_hash' => Hash::make($request->input('newPassword'))]);
            }

            return [];
        });
    }
}
