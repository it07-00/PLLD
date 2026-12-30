<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;
use Throwable;

final class BackupCommand extends Command
{
    protected $signature = 'plld:backup {--directory= : Thư mục riêng ngoài vùng web} {--mysqldump= : Đường dẫn mysqldump MySQL 8}';

    protected $description = 'Sao lưu toàn bộ cơ sở dữ liệu PLLĐ vào tệp SQL riêng trên máy chủ';

    public function handle(): int
    {
        $db = DB::connection();
        if ($db->getDriverName() !== 'mysql') {
            $this->error('Lệnh này yêu cầu MySQL 8.');

            return self::FAILURE;
        }
        $dir = $this->option('directory') ?: storage_path('app/private/mysql');
        $partial = null;
        $oldMask = umask(0077);
        try {
            if (! is_dir($dir)) {
                mkdir($dir, 0700, true);
            }
            $folder = realpath($dir);
            $public = realpath(public_path());
            if (! $folder || ! $public || str_starts_with(strtolower($folder.DIRECTORY_SEPARATOR), strtolower($public.DIRECTORY_SEPARATOR))) {
                $this->error('Chọn thư mục riêng, nằm ngoài thư mục web.');

                return self::FAILURE;
            }
            $out = $folder.DIRECTORY_SEPARATOR.'plld-'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(5)).'.sql';
            $partial = $out.'.partial';
            $config = $db->getConfig();
            $dump = new Process([
                $this->option('mysqldump') ?: 'mysqldump', '--no-defaults',
                '--host='.$config['host'], '--port='.($config['port'] ?: 3306),
                '--user='.$config['username'], '--single-transaction', '--quick',
                '--no-tablespaces', '--hex-blob', '--default-character-set=utf8mb4',
                '--set-gtid-purged=OFF', '--skip-add-drop-table', '--result-file='.$partial,
                '--', $db->getDatabaseName(),
            ], null, ['MYSQL_PWD' => (string) $config['password']]);
            $dump->setTimeout(1800);
            $dump->mustRun();
            if (! is_file($partial) || ! filesize($partial) || ! rename($partial, $out)) {
                $this->error('Không tạo được tệp sao lưu đầy đủ.');

                return self::FAILURE;
            }
            $this->info('Đã tạo bản sao MySQL tại '.$out);

            return self::SUCCESS;
        } catch (Throwable $exception) {
            $this->error('Sao lưu thất bại. Kiểm tra đường dẫn mysqldump, quyền MySQL và thư mục đích.');
            $this->line($exception->getMessage());

            return self::FAILURE;
        } finally {
            if ($partial && is_file($partial)) {
                unlink($partial);
            }
            umask($oldMask);
        }
    }
}
