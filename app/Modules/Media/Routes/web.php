<?php

use App\Modules\Media\Http\Controllers\LibraryController;
use Illuminate\Support\Facades\Route;

Route::middleware(['web', 'auth', 'verified'])->prefix('media')->name('media.')->group(function () {
    Route::get('/', [LibraryController::class, 'index'])->name('index');
    Route::get('/{library}/{folder?}', [LibraryController::class, 'show'])->whereNumber(['library', 'folder'])->name('show');
    Route::post('/{library}/folders', [LibraryController::class, 'store'])->whereNumber('library')->middleware('throttle:30,1')->name('store');
});
