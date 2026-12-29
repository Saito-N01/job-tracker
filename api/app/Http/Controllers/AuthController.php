<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\DemoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create($request->validated());

        // login() はセッションIDも作り直す（セッション固定攻撃の対策）。
        Auth::guard('web')->login($user);

        return UserResource::make($user)->response()->setStatusCode(201);
    }

    public function login(LoginRequest $request): UserResource
    {
        // attempt() は成功するとセッションIDも作り直す（セッション固定攻撃の対策）。
        if (! Auth::guard('web')->attempt($request->validated())) {
            throw ValidationException::withMessages([
                'email' => 'メールアドレスかパスワードが違います。',
            ]);
        }

        return UserResource::make(Auth::guard('web')->user());
    }

    public function demoLogin(DemoService $service): JsonResponse
    {
        $user = $service->create();

        Auth::guard('web')->login($user);

        return UserResource::make($user)->response()->setStatusCode(201);
    }

    public function logout(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function user(Request $request): UserResource
    {
        return UserResource::make($request->user());
    }
}
