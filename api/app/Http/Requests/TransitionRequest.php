<?php

namespace App\Http\Requests;

use App\Enums\ClosedReason;
use App\Enums\Status;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionRequest extends FormRequest
{
    /**
     * 値の形だけを確かめる。今の状態から変更できるかは、行をロックした後に StatusService が判定する。
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'to' => ['required', Rule::enum(Status::class)],
            'closed_reason' => ['nullable', Rule::enum(ClosedReason::class)],
            'expected_history_id' => ['required', 'integer'],
        ];
    }
}
