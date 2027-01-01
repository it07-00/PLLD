<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Auth;

final class PortalSession
{
    public static function user(): ?User
    {
        $user = Auth::guard('web')->user();
        $id = session('plld_token_id');
        if (! $user?->is_active || ! $id || ! $user->tokens()->whereKey($id)->where('expires_at', '>', now())->exists()) {
            return null;
        }

        return $user;
    }

    public static function start(User $user): void
    {
        self::revoke();
        Auth::guard('web')->login($user);
        session()->regenerate();
        self::renew($user);
    }

    public static function renew(User $user): void
    {
        // Only the row ID stays in the Laravel session. Account changes revoke all sessions.
        $ttlMinutes = max((int) config('session.lifetime', 120), 60) + 60;
        $marker = $user->createToken('web', [], now()->addMinutes($ttlMinutes))->accessToken;
        session()->put('plld_token_id', $marker->getKey());
    }

    private static function revoke(): void
    {
        if ($id = session()->pull('plld_token_id')) {
            Auth::guard('web')->user()?->tokens()->whereKey($id)->delete();
        }
    }

    public static function end(): void
    {
        self::revoke();
        Auth::guard('web')->logout();
        session()->invalidate();
        session()->regenerateToken();
    }
}
