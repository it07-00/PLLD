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
            Stat::make('Dự án', Project::count())->url('/du-an'),
            Stat::make('Phiếu hoàn tất', Survey::where('done', 1)->count()),
            Stat::make('Hồ sơ đã phê duyệt', Assessment::where('state', 'approved')->count()),
            Stat::make('Tài khoản hoạt động', User::where('is_active', 1)->count())->url('/admin/users'),
        ];
    }
}
