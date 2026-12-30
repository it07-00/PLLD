<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Models\Assessment;
use App\Models\Audit;
use App\Models\Project;
use App\Models\Survey;
use App\Models\User;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

final class Overview extends StatsOverviewWidget
{
    protected function getStats(): array
    {
        return [
            Stat::make('Tài khoản hoạt động', (string) User::where('is_active', 1)->count())
                ->description('Tổng '.User::count().' tài khoản trên hệ thống')
                ->icon('heroicon-o-users')
                ->color('primary')
                ->url('/admin/users'),
            Stat::make('Nhật ký sự kiện CSDL', number_format(Audit::count(), 0, ',', '.'))
                ->description('Truy vết bất biến toàn hệ thống')
                ->icon('heroicon-o-clipboard-document-list')
                ->color('info')
                ->url('/admin/audits'),
            Stat::make('Khách hàng & Dự án', Project::count().' dự án')
                ->description(Project::distinct('company')->count('company').' doanh nghiệp')
                ->icon('heroicon-o-folder-open')
                ->color('primary')
                ->url('/?page=projects'),
            Stat::make('Hồ sơ nghề đã phê duyệt', Assessment::where('state', 'approved')->count().' / '.Assessment::count())
                ->description(Assessment::where('state', 'confirmed')->count().' hồ sơ chờ phê duyệt')
                ->icon('heroicon-o-check-badge')
                ->color('success'),
            Stat::make('Phiếu khảo sát hoàn tất', number_format(Survey::where('done', 1)->count(), 0, ',', '.'))
                ->description(number_format(Survey::where('done', 0)->count(), 0, ',', '.').' phiếu đang thu thập')
                ->icon('heroicon-o-clipboard-document-check')
                ->color('success'),
            Stat::make('Môi trường vận hành', 'PHP '.PHP_MAJOR_VERSION.'.'.PHP_MINOR_VERSION.' · Laravel 13')
                ->description('54 chỉ tiêu Thông tư 03/2025/TT-BLĐTBXH')
                ->icon('heroicon-o-cpu-chip')
                ->color('gray'),
        ];
    }
}
