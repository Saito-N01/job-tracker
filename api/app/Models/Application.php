<?php

namespace App\Models;

use App\Enums\ClosedReason;
use App\Enums\EmploymentType;
use App\Enums\Status;
use App\Enums\WorkStyle;
use Database\Factories\ApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// status と closed_reason は履歴と一緒に変えるため、まとめて代入できる項目に入れない。
#[Fillable([
    'company_name', 'position', 'job_url', 'source', 'employee_count', 'salary_min', 'salary_max',
    'location', 'work_style', 'employment_type', 'annual_holidays', 'overtime_hours', 'tech_stack',
    'interest_level', 'pros', 'cons', 'memo',
])]
class Application extends Model
{
    /** @use HasFactory<ApplicationFactory> */
    use HasFactory;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'employee_count' => 'integer',
            'salary_min' => 'integer',
            'salary_max' => 'integer',
            'annual_holidays' => 'integer',
            'overtime_hours' => 'integer',
            'interest_level' => 'integer',
            'work_style' => WorkStyle::class,
            'employment_type' => EmploymentType::class,
            'status' => Status::class,
            'closed_reason' => ClosedReason::class,
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<StatusHistory, $this> */
    public function histories(): HasMany
    {
        return $this->hasMany(StatusHistory::class)->orderBy('id');
    }

    /**
     * 取り消されていない履歴。
     *
     * @return HasMany<StatusHistory, $this>
     */
    public function activeHistories(): HasMany
    {
        return $this->histories()->whereNull('reverted_at');
    }

    /** 取り消されていない履歴で到達した、最も先の段階。 */
    public function reachedStatus(): Status
    {
        return $this->activeHistories
            ->pluck('to_status')
            ->reject(fn (Status $status) => $status === Status::Closed)
            ->sortBy(fn (Status $status) => $status->stage())
            ->last();
    }
}
