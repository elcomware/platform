<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia;

it('isolates notes and totals by signed-in user', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $payload = ['content' => ['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Call the design team']]]]]];
    $this->post('/notes', $payload)->assertRedirect('/login');
    $this->actingAs($owner)->post('/notes', $payload + ['user_id' => $other->id])->assertRedirect();
    $this->get('/dashboard')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->has('notes', 1)->where('week.6.count', 1));
    $this->actingAs($other)->get('/dashboard')->assertInertia(fn (AssertableInertia $page) => $page->has('notes', 0)->where('week.6.count', 0));
});
it('rejects unsafe editor nodes', function () {
    $this->actingAs(User::factory()->create())->postJson('/notes', ['content' => ['type' => 'doc', 'content' => [['type' => 'script', 'text' => 'no']]]])->assertUnprocessable();
});
