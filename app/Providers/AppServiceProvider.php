<?php

declare(strict_types=1);

namespace App\Providers;

use App\Http\Middleware\PortalAccess;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Livewire\Livewire;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Model::shouldBeStrict(! $this->app->isProduction());
        DB::prohibitDestructiveCommands($this->app->isProduction());

        RateLimiter::for('api', static function (Request $request): Limit {
            $actor = $request->user('sanctum')?->getAuthIdentifier() ?: $request->ip();

            return Limit::perMinute(180)->by('plld-api:'.$actor);
        });

        Livewire::addPersistentMiddleware([PortalAccess::class]);
        Gate::define('admin', static fn (User $user): bool => $user->isAdmin());
    }
}
