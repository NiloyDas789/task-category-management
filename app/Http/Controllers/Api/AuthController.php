<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Timebox;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        try {
            $user = User::create($request->validated());
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'The email has already been taken.']);
        }

        return response()->json($this->issueToken($user), 201);
    }

    public function login(LoginRequest $request, Timebox $timebox): JsonResponse
    {
        $user = $timebox->call(function (Timebox $timebox) use ($request): User {
            $user = User::query()->where('email', $request->string('email')->lower()->toString())->first();
            $password = $request->validated('password');

            if (! $user || strlen($password) > 72 || ! Hash::check($password, $user->password)) {
                throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
            }

            $timebox->returnEarly();

            return $user;
        }, 200_000);

        return response()->json($this->issueToken($user));
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->userData($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    /** @return array{user: array{id: int, name: string, email: string}, token: string} */
    private function issueToken(User $user): array
    {
        return [
            'user' => $this->userData($user),
            'token' => $user->createToken('task-manager', expiresAt: now()->addWeek())->plainTextToken,
        ];
    }

    /** @return array{id: int, name: string, email: string} */
    private function userData(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email];
    }
}
