<?php

use App\Http\Controllers\NotebookController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [NotebookController::class, 'index'])->name('dashboard');
    Route::post('notes', [NotebookController::class, 'store'])->middleware('throttle:30,1')->name('notes.store');
});

require __DIR__.'/settings.php';
