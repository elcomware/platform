<?php

namespace App\Modules\Media\Infrastructure\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $owner_id
 * @property int $organization_id
 * @property string $title
 */
final class MediaLibrary extends Model
{
    /** @return HasMany<MediaFolder, $this> */
    public function folders(): HasMany
    {
        return $this->hasMany(MediaFolder::class, 'library_id');
    }
}
