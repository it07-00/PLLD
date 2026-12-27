<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Workspace\AccountService;
use App\Support\PortalSession;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class AccountController
{
    public function __construct(private AccountService $accounts) {}

    /**
     * @return array{ok: bool, token: string, user: array<string, mixed>}
     */
    public function login(Request $request): array
    {
        $data = $request->validate([
            'username' => 'required|string|max:64',
            'password' => 'required|string|max:1024',
        ]);

        $user = $this->accounts->authenticate(
            (string) $data['username'],
            (string) $data['password'],
            (string) $request->ip(),
        );

        return [
            'ok' => true,
            'token' => $user->issueToken(),
            'user' => $user->profile(),
        ];
    }

    public function webLogin(Request $request): JsonResponse
    {
        $data = $request->validate([
            'username' => 'required|string|max:64',
            'password' => 'required|string|max:1024',
        ]);

        $user = $this->accounts->authenticate(
            (string) $data['username'],
            (string) $data['password'],
            (string) $request->ip(),
        );

        if ($request->filled('resume') && $request->integer('resume') !== $user->id) {
            throw new DomainException('Hãy đăng nhập lại đúng tài khoản đang làm việc.', 403);
        }

        PortalSession::start($user);

        return response()->json([
            'user' => $user->profile(),
            'home' => $this->accounts->resolvePortalHome($user),
            'csrf' => csrf_token(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function webLogout(Request $request): Response|RedirectResponse
    {
        PortalSession::end();

        return $request->expectsJson() ? response()->noContent() : redirect('/');
    }
}
