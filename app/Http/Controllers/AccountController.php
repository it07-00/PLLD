<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\PortalSession;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

final class AccountController
{
    private function authenticate(Request $request): User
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

        return $user;
    }

    public function login(Request $request): array
    {
        $user = $this->authenticate($request);

        return ['ok' => true, 'token' => $user->issueToken(), 'user' => $user->profile()];
    }

    public function webLogin(Request $request): JsonResponse
    {
        $user = $this->authenticate($request);
        if ($request->filled('resume') && $request->integer('resume') !== $user->id) {
            throw new DomainException('Hãy đăng nhập lại đúng tài khoản đang làm việc.', 403);
        }
        PortalSession::start($user);
        $memberships = DB::table('occ_members')->where('user_id', $user->id);
        $home = match (true) {
            $user->isAdmin() => '/admin/projects',
            (clone $memberships)->where('role', 'surveyor')->exists() => '/viec-cua-toi',
            $memberships->exists() => '/du-an',
            default => '/',
        };

        return response()->json(['user' => $user->profile(), 'home' => $home, 'csrf' => csrf_token()])
            ->header('Cache-Control', 'private, no-store');
    }

    public function webLogout(Request $request)
    {
        PortalSession::end();

        return $request->expectsJson() ? response()->noContent() : redirect('/');
    }
}
