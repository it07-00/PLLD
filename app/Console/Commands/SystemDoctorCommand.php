<?php

declare(strict_types=1);

namespace App\Console\Commands;

use function App\Domain\Occupation\occCatalog;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Throwable;

final class SystemDoctorCommand extends Command
{
    /**
     * @var list<string>
     */
    private const REQUIRED_TABLES = [
        'plld_users',
        'plld_records',
        'plld_settings',
        'occ_projects',
        'occ_members',
        'occ_jobs',
        'occ_positions',
        'occ_workers',
        'occ_surveys',
        'occ_photos',
        'occ_measures',
        'occ_exposures',
        'occ_audit',
    ];

    /**
     * @var list<string>
     */
    private const REQUIRED_EXTENSIONS = [
        'ctype',
        'fileinfo',
        'json',
        'mbstring',
        'openssl',
        'pdo',
    ];

    protected $signature = 'plld:doctor {--json : Xuất kết quả chẩn đoán dạng JSON}';

    protected $description = 'Kiểm tra sức khỏe hệ thống, bảng nghiệp vụ, danh mục Thông tư 03/2025 và tài nguyên triển khai';

    public function handle(): int
    {
        $checks = [];

        $missingExt = array_values(array_filter(
            self::REQUIRED_EXTENSIONS,
            static fn (string $ext): bool => ! extension_loaded($ext),
        ));
        $checks[] = [
            'key' => 'php_runtime',
            'label' => 'PHP Runtime & Extensions',
            'ok' => version_compare(PHP_VERSION, '8.3.0', '>=') && $missingExt === [],
            'detail' => $missingExt === []
                ? 'PHP '.PHP_VERSION
                : 'Thiếu extension: '.implode(', ', $missingExt),
        ];

        $hasKey = filled(config('app.key'));
        $unsafeDebug = app()->isProduction() && (bool) config('app.debug');
        $checks[] = [
            'key' => 'app_security',
            'label' => 'Cấu hình khóa & môi trường',
            'ok' => $hasKey && ! $unsafeDebug,
            'detail' => ! $hasKey
                ? 'Chưa cấu hình APP_KEY'
                : ($unsafeDebug ? 'APP_DEBUG đang bật trên môi trường production' : 'APP_ENV='.config('app.env')),
        ];

        $dbOk = false;
        $dbDetail = '';
        try {
            DB::connection()->getPdo();
            $missingTables = array_values(array_filter(
                self::REQUIRED_TABLES,
                static fn (string $table): bool => ! Schema::hasTable($table),
            ));
            $dbOk = $missingTables === [];
            $dbDetail = $dbOk
                ? 'Kết nối '.DB::connection()->getDriverName().' · đủ '.count(self::REQUIRED_TABLES).' bảng nghiệp vụ'
                : 'Thiếu bảng: '.implode(', ', $missingTables);
        } catch (Throwable $e) {
            $dbDetail = 'Lỗi kết nối CSDL: '.$e->getMessage();
        }
        $checks[] = [
            'key' => 'database',
            'label' => 'Cơ sở dữ liệu & Schema',
            'ok' => $dbOk,
            'detail' => $dbDetail,
        ];

        $rules = occCatalog();
        $ruleCount = count($rules);
        $checks[] = [
            'key' => 'legal_catalog',
            'label' => 'Danh mục Thông tư 03/2025/TT-BLĐTBXH',
            'ok' => $ruleCount === 54,
            'detail' => $ruleCount.' / 54 chỉ tiêu chuẩn',
        ];

        $writableDirs = [
            storage_path('logs'),
            storage_path('framework/sessions'),
            storage_path('framework/views'),
            base_path('bootstrap/cache'),
        ];
        $unwritable = array_values(array_filter(
            $writableDirs,
            static fn (string $dir): bool => ! is_dir($dir) || ! is_writable($dir),
        ));
        $checks[] = [
            'key' => 'writable_paths',
            'label' => 'Quyền ghi thư mục hệ thống',
            'ok' => $unwritable === [],
            'detail' => $unwritable === []
                ? 'storage & bootstrap/cache sẵn sàng'
                : 'Không thể ghi: '.implode(', ', $unwritable),
        ];

        $manifestExists = is_file(public_path('build/manifest.json'));
        $checks[] = [
            'key' => 'frontend_assets',
            'label' => 'Tài nguyên giao diện Vite',
            'ok' => $manifestExists || app()->runningUnitTests(),
            'detail' => $manifestExists
                ? 'Đã có public/build/manifest.json'
                : 'Chưa có public/build/manifest.json (chạy npm run build)',
        ];

        $healthy = ! in_array(false, array_column($checks, 'ok'), true);

        if ((bool) $this->option('json')) {
            $this->line((string) json_encode([
                'healthy' => $healthy,
                'environment' => config('app.env'),
                'checks' => $checks,
            ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

            return $healthy ? self::SUCCESS : self::FAILURE;
        }

        $this->table(
            ['Hạng mục', 'Trạng thái', 'Chi tiết'],
            array_map(
                static fn (array $c): array => [
                    $c['label'],
                    $c['ok'] ? 'OK' : 'FAIL',
                    $c['detail'],
                ],
                $checks,
            ),
        );

        if ($healthy) {
            $this->info('Hệ thống PLLĐ-BC đạt chuẩn vận hành.');

            return self::SUCCESS;
        }

        $this->error('Phát hiện hạng mục chưa đạt chuẩn. Vui lòng kiểm tra chi tiết phía trên.');

        return self::FAILURE;
    }
}
