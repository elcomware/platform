<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

it('keeps avatars private and removes replaced files', function () {
    Storage::fake('s3');
    config(['filesystems.default' => 's3']);
    $user = User::factory()->create();
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
    $this->actingAs($user)->post('/settings/avatar', ['photo' => UploadedFile::fake()->createWithContent('avatar.png', $png)])->assertSessionHasNoErrors();
    $path = $user->refresh()->avatar_path;
    Storage::disk('s3')->assertExists($path);
    $this->get('/settings/avatar')->assertOk();
    $this->actingAs(User::factory()->create())->get('/settings/avatar')->assertNotFound();
    $this->actingAs($user)->delete('/settings/avatar')->assertRedirect();
    Storage::disk('s3')->assertMissing($path);
});
