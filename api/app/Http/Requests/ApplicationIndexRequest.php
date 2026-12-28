<?php

namespace App\Http\Requests;

use App\Enums\Status;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ApplicationIndexRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(Status::class)],
            'sort' => ['nullable', Rule::in(['updated_at', 'created_at', 'company_name'])],
            'view' => ['nullable', Rule::in(['board'])],
            'page' => ['nullable', 'integer', 'between:1,1000000'],
        ];
    }
}
