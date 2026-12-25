<?php

namespace App\Providers;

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

final class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel->default()->id('admin')->path('admin')
            ->brandName('Bảo Châu · Quản trị')->brandLogo(asset('logo.png'))->brandLogoHeight('2.25rem')
            ->font('Inter')->sidebarCollapsibleOnDesktop()->maxContentWidth('full')->userMenu(false)
            ->colors(['primary' => Color::Amber])->pages([Dashboard::class])
            ->resources([UserResource::class, AuditResource::class])
            ->widgets([Overview::class])
            ->navigationItems([
                NavigationItem::make('Quản lý dự án')->url('/du-an')->icon('heroicon-o-briefcase')->sort(10),
                NavigationItem::make('Về ứng dụng')->url('/')->icon('heroicon-o-arrow-left')->sort(11),
            ])
            ->middleware(['web', DisableBladeIconComponents::class, DispatchServingFilamentEvent::class])
            ->authMiddleware([PortalAccess::class, Authenticate::class], isPersistent: true);
    }
}
