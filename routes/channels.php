<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('workspace.{id}', fn (User $user, int $id): bool => $user->id === $id);
