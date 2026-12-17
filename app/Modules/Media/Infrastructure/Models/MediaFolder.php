<?php

namespace App\Modules\Media\Infrastructure\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $organization_id
 * @property int $library_id
 * @property int|null $parent_id
 * @property string $name
 * @property int $position
 * @property bool $inherit_access
 * @property int $created_by
 */
final class MediaFolder extends Model
{
    /** @return BelongsTo<MediaLibrary, $this> */
    public function library(): BelongsTo
    {
        return $this->belongsTo(MediaLibrary::class, 'library_id');
    }
}
