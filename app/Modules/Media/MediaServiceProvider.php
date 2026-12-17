<?php

namespace App\Modules\Media;

use App\Modules\Media\Console\CreateDemoLibrary;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use App\Modules\Media\Policies\MediaLibraryPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

final class MediaServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->loadMigrationsFrom(__DIR__.'/Infrastructure/Database/Migrations');
        $this->loadRoutesFrom(__DIR__.'/Routes/web.php');
        Gate::policy(MediaLibrary::class, MediaLibraryPolicy::class);

        if ($this->app->runningInConsole() && $this->app->environment('local', 'testing')) {
            $this->commands([CreateDemoLibrary::class]);
        }
    }
}
