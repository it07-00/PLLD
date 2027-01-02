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
        $dir = (string) ($this->option('directory') ?: config('plld.backup.directory') ?: storage_path('app/private/mysql'));
        $partial = null;
        $defaultsFile = null;
        $oldMask = umask(0077);
        try {
            $public = realpath(public_path());
            $resolvedTarget = $this->resolveTargetPath($dir);
            if (! $resolvedTarget || ! $public || $this->isInsidePath($resolvedTarget, $public)) {
                $this->error('Chọn thư mục riêng, nằm ngoài thư mục web.');

                return self::FAILURE;
            }
            if (! is_dir($dir)) {
                mkdir($dir, 0700, true);
            }
            $folder = realpath($dir);
            if (! $folder || $this->isInsidePath($folder, $public)) {
                $this->error('Chọn thư mục riêng, nằm ngoài thư mục web.');

                return self::FAILURE;
            }
            $out = $folder.DIRECTORY_SEPARATOR.'plld-'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(5)).'.sql';
            $partial = $out.'.partial';
            $config = $db->getConfig();
            $defaultsFile = $folder.DIRECTORY_SEPARATOR.'.plld-cnf-'.bin2hex(random_bytes(8)).'.cnf';
            $password = str_replace(['\\', '"', "\r", "\n"], ['\\\\', '\\"', '', ''], (string) ($config['password'] ?? ''));
            file_put_contents($defaultsFile, "[client]\npassword=\"$password\"\n");
            @chmod($defaultsFile, 0600);
            $dump = new Process([
                $this->option('mysqldump') ?: config('plld.backup.binary'), '--defaults-file='.$defaultsFile,
                '--host='.$config['host'], '--port='.($config['port'] ?: 3306),
                '--user='.$config['username'], '--single-transaction', '--quick',
                '--no-tablespaces', '--hex-blob', '--default-character-set=utf8mb4',
                '--set-gtid-purged=OFF', '--skip-add-drop-table', '--result-file='.$partial,
                '--', $db->getDatabaseName(),
            ]);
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
            if ($defaultsFile && is_file($defaultsFile)) {
                unlink($defaultsFile);
            }
            if ($partial && is_file($partial)) {
                unlink($partial);
            }
            umask($oldMask);
        }
    }

    private function resolveTargetPath(string $path): ?string
    {
        $real = realpath($path);
        if ($real !== false) {
            return $real;
        }

        $tail = [];
        $cursor = $path;
        while ($cursor !== '' && $cursor !== dirname($cursor)) {
            $base = basename($cursor);
            $parent = dirname($cursor);
            if ($base === '..') {
                array_unshift($tail, $base);
            } elseif ($base !== '' && $base !== '.') {
                array_unshift($tail, $base);
            }
            $realParent = realpath($parent);
            if ($realParent !== false) {
                $parts = explode(DIRECTORY_SEPARATOR, $realParent);
                foreach ($tail as $segment) {
                    if ($segment === '..') {
                        if (count($parts) > 1) {
                            array_pop($parts);
                        }
                    } else {
                        $parts[] = $segment;
                    }
                }

                return implode(DIRECTORY_SEPARATOR, $parts);
            }
            $cursor = $parent;
        }

        return null;
    }

    private function isInsidePath(string $candidate, string $base): bool
    {
        $c = strtolower(rtrim($candidate, '/\\'));
        $b = strtolower(rtrim($base, '/\\'));

        return $c === $b || str_starts_with($c.DIRECTORY_SEPARATOR, $b.DIRECTORY_SEPARATOR);
    }
}
