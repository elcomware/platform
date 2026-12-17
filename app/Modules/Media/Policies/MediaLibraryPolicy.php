<?php

namespace App\Modules\Media\Policies;

use App\Models\User;
use App\Modules\Media\Application\Queries\OwnedLibraries;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use Illuminate\Auth\Access\Response;

final class MediaLibraryPolicy
{
    public function __construct(private OwnedLibraries $libraries) {}

    public function view(User $actor, MediaLibrary $library): Response
    {
        return $actor->hasVerifiedEmail() && $this->libraries->forUser($actor)->whereKey($library->id)->exists()
            ? Response::allow() : Response::denyAsNotFound();
    }

    public function createFolder(User $actor, MediaLibrary $library): Response
    {
        return $this->view($actor, $library);
    }
}
