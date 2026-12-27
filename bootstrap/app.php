<?php

declare(strict_types=1);

use App\Http\Middleware\ApiHeaders;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(SecurityHeaders::class);
        $middleware->trimStrings(except: [static fn (Request $r): bool => $r->is('api/*')]);
        $middleware->convertEmptyStringsToNull(except: [static fn (Request $r): bool => $r->is('api/*')]);
        $middleware->redirectGuestsTo('/');
        $middleware->api(append: [ApiHeaders::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontReport([
            DomainException::class,
            UniqueConstraintViolationException::class,
        ]);

        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*', 'dang-nhap', 'dang-xuat')) {
                return null;
            }

            [$status, $message] = match (true) {
                $e instanceof DomainException => [$e->getCode() ?: 422, $e->getMessage()],
                $e instanceof AuthenticationException => [401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'],
                $e instanceof AuthorizationException => [403, 'Bạn không có quyền thực hiện thao tác này.'],
                $e instanceof ThrottleRequestsException => [429, 'Thao tác quá nhanh. Vui lòng thử lại sau ít phút.'],
                $e instanceof ValidationException => [422, 'Dữ liệu chưa đúng. Kiểm tra tên đăng nhập, mật khẩu và các trường bắt buộc.'],
                $e instanceof UniqueConstraintViolationException => [409, 'Trùng dữ liệu. Chưa lưu thay đổi.'],
                $e instanceof HttpExceptionInterface => [
                    $e->getStatusCode(),
                    match ($e->getStatusCode()) {
                        401 => 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
                        403 => 'Bạn không có quyền thực hiện thao tác này.',
                        404 => 'Không tìm thấy dữ liệu.',
                        429 => 'Thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
                        default => 'Yêu cầu không hợp lệ.',
                    },
                ],
                default => [500, 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.'],
            };

            $payload = ['ok' => false, 'error' => $message];
            if ($requestId = $request->headers->get('X-Request-Id')) {
                $payload['requestId'] = $requestId;
            }

            return response()->json($payload, $status, ['Cache-Control' => 'no-store']);
        });
    })->create();
