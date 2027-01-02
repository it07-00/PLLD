<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;

Artisan::command('plld:admin {username=admin}', function () {
    $name = strtolower(trim($this->argument('username')));
    if (! preg_match('/^[a-z0-9_.-]{3,32}$/D', $name) || User::where('username', $name)->exists()) {
        $this->error('Tên đăng nhập đã tồn tại hoặc không hợp lệ.');

        return 1;
    }
    $pass = getenv('PLLD_BOOTSTRAP_PASSWORD') ?: $this->secret('Mật khẩu quản trị (12–72 byte)');
    if (strlen((string) $pass) < 12 || strlen($pass) > 72) {
        $this->error('Độ dài mật khẩu không hợp lệ.');

        return 1;
    }
    User::create(['username' => $name, 'role' => 'admin', 'is_active' => true, 'full_name' => 'Quản trị viên', 'password_hash' => Hash::make($pass)]);
    $this->info('Đã tạo tài khoản quản trị.');
})->purpose('Tạo quản trị viên mới, giữ nguyên tài khoản hiện có');
Schedule::command('sanctum:prune-expired --hours=24')->daily();

if (config('plld.backup.enabled')) {
    Schedule::command('plld:backup')
        ->timezone('Asia/Ho_Chi_Minh')
        ->dailyAt('02:00')
        ->withoutOverlapping(60)
        ->onFailure(static function (): void {
            Log::critical('Sao lưu MySQL PLLĐ thất bại. Kiểm tra lần sao lưu gần nhất và dung lượng ổ đĩa.');
        });
}
