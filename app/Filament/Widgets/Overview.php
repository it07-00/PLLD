<?php

namespace App\Filament\Widgets;

use App\Models\Assessment;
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
            Stat::make('Khách hàng & Dự án', Project::count().' dự án')
                ->description(Project::distinct('company')->count('company').' doanh nghiệp')
                ->url('/admin/projects'),
            Stat::make('Phiếu cần hoàn tất', Survey::where('done', 0)->count())->url('/viec-cua-toi'),
            Stat::make('Chờ phê duyệt', Assessment::where('state', 'confirmed')->count())->url('/admin/projects?mode=review&state=confirmed'),
            Stat::make('Phiếu khảo sát hoàn tất', Survey::where('done', 1)->count()),
            Stat::make('Hồ sơ nghề đã phê duyệt', Assessment::where('state', 'approved')->count().' / '.Assessment::count()),
            Stat::make('Tài khoản hoạt động', User::where('is_active', 1)->count())->url('/admin/users'),
        ];
    }
}
