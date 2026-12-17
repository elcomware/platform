<?php

namespace App\Http\Controllers\Settings;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AvatarController
{
    public function show(Request $request): StreamedResponse
    {
        $path = $request->user()->avatar_path;
        abort_unless(is_string($path) && $path !== '', 404);

        return Storage::disk()->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate(['photo' => 'required|image|mimes:jpeg,png,webp|max:2048|dimensions:max_width=4096,max_height=4096']);
        $photo = $request->file('photo');
        abort_unless($photo instanceof UploadedFile, 422);
        $path = $photo->store('avatars/'.$request->user()->id);
        abort_unless(is_string($path), 503);

        return $this->replace($request, $path);
    }

    public function destroy(Request $request): RedirectResponse
    {
        return $this->replace($request, null);
    }

    private function replace(Request $request, ?string $path): RedirectResponse
    {
        $user = $request->user();
        $previous = $user->avatar_path;
        $user->avatar_path = $path;
        $user->saveOrFail();
        if ($previous) {
            Storage::delete($previous);
        }

        return back();
    }
}
