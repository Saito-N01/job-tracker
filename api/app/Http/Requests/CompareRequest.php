<?php

namespace App\Http\Requests;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

class CompareRequest extends FormRequest
{
    // カンマで区切った2〜4件のID。DBの整数に収まるよう18桁までにする。
    private const IDS = '/\A[1-9]\d{0,17}(,[1-9]\d{0,17}){1,3}\z/';

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'ids' => [
                'bail', 'required', 'string', 'regex:'.self::IDS,
                function (string $attribute, string $value, Closure $fail) {
                    $ids = explode(',', $value);

                    if (count($ids) !== count(array_unique($ids))) {
                        $fail('同じ応募先は1回だけ選んでください。');
                    }
                },
            ],
        ];
    }

    /** @return list<int> */
    public function ids(): array
    {
        return array_map(intval(...), explode(',', $this->validated('ids')));
    }
}
