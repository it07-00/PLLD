<?php

namespace App\Filament\Pages;

use Filament\Pages\Page;
use Livewire\Attributes\Url;

class Projects extends Page
{
    protected static bool $shouldRegisterNavigation = false;

    protected string $view = 'filament.pages.projects';

    #[Url]
    public string $mode = 'projects';

    public const LABELS = [
        'companies' => 'Doanh nghiệp',
        'projects' => 'Dự án',
        'collect' => 'Thu thập dữ liệu',
        'review' => 'Phân loại',
        'reports' => 'Báo cáo',
    ];

    public function getTitle(): string
    {
        return self::LABELS[$this->mode] ?? 'Dự án';
    }
}
