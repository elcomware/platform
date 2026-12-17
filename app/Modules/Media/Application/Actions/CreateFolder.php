<?php

namespace App\Modules\Media\Application\Actions;

use App\Models\User;
use App\Modules\Media\Domain\DuplicateFolder;
use App\Modules\Media\Domain\FolderName;
use App\Modules\Media\Infrastructure\Models\MediaFolder;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class CreateFolder
{
    public function handle(User $actor, MediaLibrary $library, FolderName $name, ?int $parentId): MediaFolder
    {
        try {
            return DB::transaction(function () use ($actor, $library, $name, $parentId) {
                // Serialize sibling ordering and recheck ownership at write time.
                $current = MediaLibrary::query()->lockForUpdate()->findOrFail($library->id);
                DB::table('memberships')->where('id', $current->owner_id)->sharedLock()->firstOrFail();
                Gate::forUser($actor)->authorize('createFolder', $current);
                if ($parentId !== null) {
                    $current->folders()->whereNull('trashed_at')->lockForUpdate()->findOrFail($parentId);
                }
                $last = $current->folders()->where('parent_id', $parentId)->max('position');
                $folder = new MediaFolder;
                $folder->organization_id = $current->organization_id;
                $folder->library_id = $current->id;
                $folder->parent_id = $parentId;
                $folder->name = $name->value;
                $folder->created_by = $current->owner_id;
                $folder->inherit_access = true;
                $folder->position = ($last ?? -1) + 1;
                $folder->saveOrFail();

                return $folder;
            }, 3);
        } catch (UniqueConstraintViolationException $e) {
            if (! str_contains($e->getMessage(), 'media_active_folder')) {
                throw $e;
            }
            throw new DuplicateFolder('A folder with this name already exists here.', previous: $e);
        }
    }
}
