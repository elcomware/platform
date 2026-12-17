<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('locale', 35)->default('en-GB');
            $t->string('avatar_path', 255)->nullable();
            $t->string('timezone', 64)->default('Africa/Lome');
        });
        Schema::create('organizations', function (Blueprint $t) {
            $t->id();
            $t->string('name', 160);
            $t->string('slug', 80)->unique();
            $t->char('currency', 3)->default('XOF');
            $t->timestampsTz();
        });
        Schema::create('memberships', function (Blueprint $t) {
            $t->id();
            $t->foreignId('organization_id')->constrained()->restrictOnDelete();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->string('status', 24)->default('invited');
            $t->timestampsTz();
            $t->unique(['organization_id', 'user_id']);
            $t->unique(['organization_id', 'id']);
            $t->index('user_id');
        });
        Schema::create('personal_notes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->jsonb('content');
            $t->timestampsTz();
            $t->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        foreach (['personal_notes', 'memberships', 'organizations'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['locale', 'timezone', 'avatar_path']));
    }
};
