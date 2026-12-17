<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;

final class NoteAdded implements ShouldBroadcast
{
    public function __construct(public int $userId) {}

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel('workspace.'.$this->userId);
    }

    public function broadcastAs(): string
    {
        return 'note.added';
    }
}
