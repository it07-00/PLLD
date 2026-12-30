<?php

declare(strict_types=1);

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
        return $panel->default()
            ->id('admin')
            ->path('admin')
            ->brandName('Bảo Châu · Quản trị Kỹ thuật')
            ->brandLogo(static fn () => view('filament.brand'))
            ->brandLogoHeight('2.35rem')
            ->favicon(asset('logo.png'))
            ->font('Inter')
            ->sidebarCollapsibleOnDesktop()
            ->maxContentWidth('full')
            ->userMenu(false)
            ->darkMode(false)
            ->colors(['primary' => Color::Amber])
            ->pages([Dashboard::class, Projects::class])
            ->navigationItems([
                NavigationItem::make('Quy chuẩn nhóm A')
                    ->icon('heroicon-o-adjustments-horizontal')
                    ->url(fn () => route('workspace', ['page' => 'catalog', 'tab' => 'standards'])),
            ])
            ->resources([UserResource::class, AuditResource::class])
            ->widgets([Overview::class])
            ->renderHook(PanelsRenderHook::HEAD_END, static fn () => view('filament.theme'))
            ->renderHook(PanelsRenderHook::TOPBAR_END, static fn () => view('filament.logout'))
            ->middleware(['web', DisableBladeIconComponents::class, DispatchServingFilamentEvent::class])
            ->authMiddleware([PortalAccess::class, Authenticate::class], isPersistent: true);
    }
}
