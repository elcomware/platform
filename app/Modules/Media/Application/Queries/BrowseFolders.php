<?php

namespace App\Modules\Media\Application\Queries;

use App\Models\User;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use Illuminate\Support\Facades\Gate;

final class BrowseFolders
{
    /** @return array<string, mixed> */
    public function handle(User $actor, MediaLibrary $library, ?int $parentId): array
    {
        Gate::forUser($actor)->authorize('view', $library);
        $parent = $parentId === null ? null : $library->folders()->whereNull('trashed_at')->findOrFail($parentId);
        $folders = $library->folders()->whereNull('trashed_at')->where('parent_id', $parentId)
            ->orderBy('position')->orderBy('id')->paginate(24, ['id', 'name']);

        return [
            'library' => $library->only('id', 'title'),
            'parent' => $parent?->only('id', 'name', 'parent_id'),
            'folders' => $folders,
            'canCreate' => Gate::forUser($actor)->allows('createFolder', $library),
        ];
    }
}
