<?php

namespace App\Http\Requests;

use App\Enums\EmploymentType;
use App\Enums\Status;
use App\Enums\WorkStyle;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ApplicationRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $creating = $this->isMethod('POST');
        // 編集では、送られた項目だけを確かめる。
        $required = $creating ? ['required'] : ['sometimes', 'required'];

        $posting = self::postingRules();

        $rules = [
            ...$posting,
            'company_name' => [...$required, ...$posting['company_name']],
            'position' => [...$required, ...$posting['position']],
            'job_url' => ['nullable', 'string', 'max:2000', 'url:http,https'],
            'source' => ['nullable', 'string', 'max:50'],
            'interest_level' => ['nullable', 'integer', 'between:1,5'],
            'pros' => ['nullable', 'string', 'max:5000'],
            'cons' => ['nullable', 'string', 'max:5000'],
            'memo' => ['nullable', 'string', 'max:5000'],
        ];

        // 編集では状態を受け取らない。状態は専用の操作で、履歴と一緒に変える。
        if ($creating) {
            $rules['status'] = [
                'required',
                Rule::enum(Status::class)->only([Status::Considering, Status::Screening]),
            ];
        }

        return $rules;
    }

    /**
     * 求人ページに書かれている項目の決まり。AI が読み取った値の検査にも使う。
     *
     * @return array<string, list<mixed>>
     */
    public static function postingRules(): array
    {
        return [
            'company_name' => ['string', 'max:100'],
            'position' => ['string', 'max:100'],
            'employee_count' => ['nullable', 'integer', 'between:0,10000000'],
            'salary_min' => ['nullable', 'integer', 'between:0,100000'],
            'salary_max' => ['nullable', 'integer', 'between:0,100000'],
            'location' => ['nullable', 'string', 'max:100'],
            'work_style' => ['nullable', Rule::enum(WorkStyle::class)],
            'employment_type' => ['nullable', Rule::enum(EmploymentType::class)],
            'annual_holidays' => ['nullable', 'integer', 'between:0,366'],
            'overtime_hours' => ['nullable', 'integer', 'between:0,744'],
            'tech_stack' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /** @return list<callable> */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->hasAny(['salary_min', 'salary_max'])) {
                    return;
                }

                // 片方だけの編集では、もう片方に保存済みの値を使う。
                $application = $this->route('application');
                $min = $this->input('salary_min', $this->has('salary_min') ? null : $application?->salary_min);
                $max = $this->input('salary_max', $this->has('salary_max') ? null : $application?->salary_max);

                if ($min !== null && $max !== null && (int) $min > (int) $max) {
                    $validator->errors()->add('salary_max', '年収の上限は、下限以上にしてください。');
                }
            },
        ];
    }
}
