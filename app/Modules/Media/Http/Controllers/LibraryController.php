<?php

namespace App\Modules\Media\Http\Controllers;

use App\Modules\Media\Application\Actions\CreateFolder;
use App\Modules\Media\Application\Queries\BrowseFolders;
use App\Modules\Media\Application\Queries\OwnedLibraries;
use App\Modules\Media\Domain\DuplicateFolder;
use App\Modules\Media\Domain\FolderName;
use App\Modules\Media\Http\Requests\StoreFolderRequest;
use App\Modules\Media\Infrastructure\Models\MediaLibrary;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

final class LibraryController
{
    public function index(Request $request, OwnedLibraries $libraries): Response
    {
        return Inertia::render('media/index', [
            'libraries' => $libraries->forUser($request->user())->orderBy('title')->orderBy('id')->get(['id', 'title']),
        ]);
    }

    public function show(Request $request, BrowseFolders $query, MediaLibrary $library, ?int $folder = null): Response
    {
        return Inertia::render('media/show', $query->handle($request->user(), $library, $folder));
    }

    public function store(StoreFolderRequest $request, CreateFolder $action, MediaLibrary $library): RedirectResponse
    {
        $parent = $request->filled('parent_id') ? $request->integer('parent_id') : null;
        try {
            $folder = $action->handle($request->user(), $library, new FolderName($request->string('name')->toString()), $parent);
        } catch (InvalidArgumentException|DuplicateFolder $error) {
            throw ValidationException::withMessages(['name' => $error->getMessage()]);
        }

        return to_route('media.show', ['library' => $library, 'folder' => $folder->id]);
    }
}
