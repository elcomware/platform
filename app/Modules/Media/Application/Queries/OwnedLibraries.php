<?php

namespace App\Modules\Media\Application\Queries;

use App\Models\User;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

final class OwnedLibraries
{
    /** @return Builder<MediaLibrary> */
    public function forUser(User $actor): Builder
    {
        $memberships = DB::table('memberships')->select('id')
            ->where('user_id', $actor->id)->where('status', 'active')
            ->whereColumn('memberships.organization_id', 'media_libraries.organization_id');

        return MediaLibrary::query()->whereIn('owner_id', $memberships);
    }
}
