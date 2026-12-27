<?php

namespace App\Providers;

use App\Filament\Pages\Projects;
use App\Filament\Resources\AuditResource;
use App\Filament\Resources\UserResource;
use App\Filament\Widgets\Overview;
use App\Http\Middleware\PortalAccess;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Navigation\NavigationItem;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Filament\View\PanelsRenderHook;

final class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel->default()->id('admin')->path('admin')
            ->brandName('Bảo Châu · Quản trị')->brandLogo(asset('logo.png'))->brandLogoHeight('2.25rem')
            ->font('Inter')->sidebarCollapsibleOnDesktop()->maxContentWidth('full')->userMenu(false)->darkMode(false)
            ->colors(['primary' => Color::Amber])->pages([Dashboard::class, Projects::class])
            ->resources([UserResource::class, AuditResource::class])
            ->widgets([Overview::class])
            ->renderHook(PanelsRenderHook::TOPBAR_END, fn () => view('filament.logout'))
            ->navigationItems([
                ...collect(Projects::LABELS)->map(function ($label, $mode) {
                    $icons = ['companies' => 'building-office', 'projects' => 'briefcase', 'collect' => 'clipboard-document-list', 'review' => 'calculator', 'reports' => 'document-chart-bar'];

                    return NavigationItem::make($label)->url('/admin/projects?mode='.$mode)
                        ->icon('heroicon-o-'.$icons[$mode])->sort(array_search($mode, array_keys(Projects::LABELS)) + 1)
                        ->isActiveWhen(fn () => request()->is('admin/projects') && request()->query('mode', 'projects') === $mode);
                })->values()->all(),
                NavigationItem::make('Việc của tôi')->url('/viec-cua-toi')->icon('heroicon-o-clipboard-document-check')->sort(6),
                NavigationItem::make('Tổng quan hệ thống')->url('/')->icon('heroicon-o-bolt')->sort(7),
                NavigationItem::make('Khách hàng và nhà máy')->url('/?page=customers')->icon('heroicon-o-building-office-2')->sort(8),
                NavigationItem::make('Lịch khảo sát')->url('/?page=schedule')->icon('heroicon-o-calendar-days')->sort(9),
                NavigationItem::make('Danh mục chuẩn')->url('/?page=catalog')->icon('heroicon-o-book-open')->group('Hệ thống')->sort(9),
                NavigationItem::make('Dữ liệu & Sao lưu')->url('/?page=data')->icon('heroicon-o-circle-stack')->group('Hệ thống')->sort(10),
                NavigationItem::make('Tài khoản của tôi')->url('/?page=settings')->icon('heroicon-o-user-circle')->group('Hệ thống')->sort(11),
            ])
            ->middleware(['web', DisableBladeIconComponents::class, DispatchServingFilamentEvent::class])
            ->authMiddleware([PortalAccess::class, Authenticate::class], isPersistent: true);
    }
}
