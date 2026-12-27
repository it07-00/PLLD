<?php

use App\Http\Middleware\ApiHeaders;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php', web: __DIR__.'/../routes/web.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trimStrings(except: [fn ($r) => $r->is('api/*')]);
        $middleware->convertEmptyStringsToNull(except: [fn ($r) => $r->is('api/*')]);
        $middleware->redirectGuestsTo('/');
        $middleware->api(append: [ApiHeaders::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontReport([DomainException::class, UniqueConstraintViolationException::class]);
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*', 'dang-nhap', 'dang-xuat')) {
                return null;
            }
            [$status,$message] = match (true) {
                $e instanceof DomainException => [$e->getCode() ?: 422, $e->getMessage()],
                $e instanceof ValidationException => [422, 'Dữ liệu chưa đúng. Kiểm tra tên đăng nhập, mật khẩu và các trường bắt buộc.'],
                $e instanceof UniqueConstraintViolationException => [409, 'Trùng dữ liệu. Chưa lưu thay đổi.'],
                $e instanceof HttpExceptionInterface => [$e->getStatusCode(), match ($e->getStatusCode()) {
                    403 => 'Bạn không có quyền thực hiện thao tác này.',404 => 'Không tìm thấy dữ liệu.',default => 'Yêu cầu không hợp lệ.'
                }],
                default => [500, 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.']
            };

            return response()->json(['ok' => false, 'error' => $message], $status, ['Cache-Control' => 'no-store']);
        });
    })->create();
