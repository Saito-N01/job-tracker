<?php

namespace App\Http\Controllers;

use App\Exceptions\JobPostingException;
use App\Services\JobPostingQuota;
use App\Services\JobPostingReader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobPostingController extends Controller
{
    /** 貼り付けた文章から、入力欄に入れる値を読み取る。何も保存しない。 */
    public function extract(Request $request, JobPostingQuota $quota, JobPostingReader $reader): JsonResponse
    {
        $text = $request->validate(['text' => ['required', 'string', 'max:20000']])['text'];

        if (blank(config('services.anthropic.key'))) {
            throw JobPostingException::notConfigured();
        }

        $values = $quota->run($request->user(), fn () => $reader->read($text));

        return response()->json(['data' => $values])->header('Cache-Control', 'no-store');
    }
}
