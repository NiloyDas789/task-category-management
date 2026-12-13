<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_returns_a_token_and_an_empty_task_list(): void
    {
        $registration = $this->postJson('/api/register', [
            'name' => 'Alex Morgan',
            'email' => 'Alex@Example.com',
            'password' => 'Example!123',
            'password_confirmation' => 'Example!123',
        ])->assertCreated()->assertJsonPath('user.email', 'alex@example.com');

        $user = User::query()->firstOrFail();
        $this->assertTrue(Hash::check('Example!123', $user->password));
        $this->withToken($registration->json('token'))->getJson('/api/me')
            ->assertOk()
            ->assertExactJson(['user' => ['id' => $user->id, 'name' => 'Alex Morgan', 'email' => 'alex@example.com']]);
        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_registration_validates_duplicate_email_and_password_confirmation(): void
    {
        User::factory()->create(['email' => 'alex@example.com']);

        $this->postJson('/api/register', [
            'name' => 'Alex Morgan',
            'email' => 'ALEX@EXAMPLE.COM',
            'password' => 'Example!123',
            'password_confirmation' => 'Different!123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_login_and_logout_revoke_only_the_current_token(): void
    {
        $user = User::factory()->create();
        $other = $user->createToken('other client')->plainTextToken;

        $login = $this->postJson('/api/login', [
            'email' => strtoupper($user->email),
            'password' => 'password',
        ])->assertOk()->assertJsonPath('user.id', $user->id);

        $this->withToken($login->json('token'))->postJson('/api/logout')
            ->assertOk()
            ->assertExactJson(['message' => 'Signed out.']);

        Auth::forgetGuards();
        $this->getJson('/api/me')->assertUnauthorized();

        Auth::forgetGuards();
        $this->withToken($other)->getJson('/api/me')->assertOk()->assertJsonPath('user.id', $user->id);
    }

    public function test_bad_credentials_return_a_field_error_without_creating_a_token(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'incorrect'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'These credentials do not match our records.');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_an_expired_token_cannot_access_protected_routes(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('expired', expiresAt: now()->subMinute())->plainTextToken;

        $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
    }
}
