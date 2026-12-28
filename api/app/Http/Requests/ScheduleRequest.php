<?php

namespace App\Http\Requests;

use App\Enums\ScheduleType;
use App\Models\Schedule;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ScheduleRequest extends FormRequest
{
    // 時差の指定（Z や +09:00）を必須にする。ないとUTCとして扱われ、9時間ずれる。
    private const DATETIME_WITH_OFFSET = '/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})\z/';

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $creating = $this->isMethod('POST');
        $required = $creating ? ['required'] : ['sometimes', 'required'];

        $rules = [
            'type' => [...$required, Rule::enum(ScheduleType::class)],
            'title' => [...$required, 'string', 'max:100'],
            // 範囲は、DBの TIMESTAMP 型に入る日時に収める。
            'scheduled_at' => [
                ...$required, 'bail', 'string', 'regex:'.self::DATETIME_WITH_OFFSET, 'date',
                'after_or_equal:2000-01-01', 'before:2038-01-01',
            ],
            'review_memo' => ['nullable', 'string', 'max:5000'],
        ];

        if (! $creating) {
            $rules['done'] = ['sometimes', 'required', 'boolean'];
        }

        return $rules;
    }

    /**
     * 検証済みの入力を、保存する形にする。
     *
     * @return array<string, mixed>
     */
    public function toAttributes(?Schedule $schedule = null): array
    {
        $attributes = $this->validated();

        // Laravel は時差を直さずに保存するため、先にUTCへ直す。
        if (isset($attributes['scheduled_at'])) {
            $attributes['scheduled_at'] = CarbonImmutable::parse($attributes['scheduled_at'])->utc();
        }

        // 完了済みの予定をもう一度完了にしても、最初の日時を残す。
        if (isset($attributes['done'])) {
            $attributes['done_at'] = $this->boolean('done') ? ($schedule?->done_at ?? now()) : null;
            unset($attributes['done']);
        }

        return $attributes;
    }
}
