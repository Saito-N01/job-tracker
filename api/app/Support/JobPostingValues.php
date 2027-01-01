<?php

namespace App\Support;

use App\Http\Requests\ApplicationRequest;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * AI が読み取った値を、登録時と同じ決まりで確かめる。
 * 分かるのは形の誤りだけで、読み違いは分からない。そのため、登録の前に本人が確認する。
 */
class JobPostingValues
{
    public const FIELDS = [
        'company_name', 'position', 'employee_count', 'salary_min', 'salary_max', 'location',
        'work_style', 'employment_type', 'annual_holidays', 'overtime_hours', 'tech_stack',
    ];

    /**
     * @param  array<mixed>  $raw
     * @return array<string, string|int|null> 必ず全項目を持つ。合わない値は null
     */
    public static function clean(array $raw): array
    {
        $rules = ApplicationRequest::postingRules();
        $values = [];

        foreach (self::FIELDS as $field) {
            $value = self::normalize($field, $raw[$field] ?? null);
            $valid = Validator::make([$field => $value], [$field => $rules[$field]])->passes();
            $values[$field] = $valid ? $value : null;
        }

        // どちらが誤りか分からないため、両方とも使わない。
        if (isset($values['salary_min'], $values['salary_max']) && $values['salary_min'] > $values['salary_max']) {
            $values['salary_min'] = $values['salary_max'] = null;
        }

        return $values;
    }

    private static function normalize(string $field, mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        $value = Str::trim($value);

        // Haiku 5.5 は、選択肢の大文字と小文字を変えて返すことがある。
        if (in_array($field, ['work_style', 'employment_type'], true)) {
            $value = Str::lower($value);
        }

        return $value === '' ? null : $value;
    }
}
