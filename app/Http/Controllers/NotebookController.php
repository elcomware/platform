<?php

namespace App\Http\Controllers;

use App\Events\NoteAdded;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class NotebookController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $start = now($user->timezone)->startOfDay()->subDays(6);
        $query = DB::table('personal_notes')->where('user_id', $user->id);
        $counts = (clone $query)->where('created_at', '>=', $start->copy()->utc())->pluck('created_at')->countBy(fn ($t) => Carbon::parse($t)->setTimezone($user->timezone)->toDateString());

        return Inertia::render('dashboard', [
            'week' => array_map(function ($i) use ($start, $counts) {
                $day = $start->copy()->addDays($i)->toDateString();

                return ['day' => $day, 'count' => $counts->get($day, 0)];
            }, range(0, 6)),
            'notes' => $query->latest('id')->limit(6)->get()->map(fn ($r) => ['id' => $r->id, 'content' => json_decode($r->content, true), 'created' => Carbon::parse($r->created_at)->toISOString()]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $raw = $request->validate(['content' => ['required', 'array:type,content'], 'content.type' => 'required|in:doc', 'content.content' => 'required|array|min:1|max:100'])['content'];
        $json = json_encode($raw, JSON_THROW_ON_ERROR);
        if (strlen($json) > 40000 || ! $this->validNode($raw, 0) || ! preg_match('/"text":"[^"]*[^\s"]/', $json)) {
            throw ValidationException::withMessages(['content' => 'Enter a note with text, up to 40 KB.']);
        }
        DB::table('personal_notes')->insert(['user_id' => $user->id, 'content' => $json, 'created_at' => now(), 'updated_at' => now()]);
        if (config('broadcasting.default') === 'reverb') {
            event(new NoteAdded($user->id));
        }

        return back();
    }

    private function validNode(mixed $node, int $depth): bool
    {
        if (! is_array($node) || $depth > 10) {
            return false;
        }
        $type = $node['type'] ?? null;
        if ($type === 'text') {
            if (! is_string($node['text'] ?? null) || ! is_array($node['marks'] ?? [])) {
                return false;
            }
            foreach ($node['marks'] ?? [] as $m) {
                if (! is_array($m) || ! in_array($m['type'] ?? null, ['bold', 'italic', 'strike', 'underline', 'code'], true)) {
                    return false;
                }
            }

            return true;
        }
        if (! in_array($type, ['doc', 'paragraph', 'bulletList', 'orderedList', 'listItem', 'hardBreak', 'heading', 'blockquote', 'horizontalRule', 'codeBlock'], true) || ! is_array($node['content'] ?? [])) {
            return false;
        }
        foreach ($node['content'] ?? [] as $child) {
            if (! $this->validNode($child, $depth + 1)) {
                return false;
            }
        }

        return true;
    }
}
