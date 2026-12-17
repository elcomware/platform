<?php

use App\Modules\Media\MediaServiceProvider;
use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;

return [
    AppServiceProvider::class,
    MediaServiceProvider::class,
    FortifyServiceProvider::class,
];
