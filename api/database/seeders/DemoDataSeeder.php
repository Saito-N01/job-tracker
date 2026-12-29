<?php

namespace Database\Seeders;

use App\Enums\ClosedReason;
use App\Enums\EmploymentType;
use App\Enums\ReminderKind;
use App\Enums\ScheduleType;
use App\Enums\Status;
use App\Enums\WorkStyle;
use App\Models\Application;
use App\Models\Schedule;
use App\Models\User;
use App\Support\JapanDate;

/**
 * デモ利用者に架空の応募を入れる。会社はすべて実在しない。
 *
 * 通過率は、書類 2/3、面接 1/1 になる。
 */
class DemoDataSeeder
{
    public function seed(User $user): void
    {
        $this->application($user, [
            'company_name' => 'ひばりソフト株式会社', 'position' => 'フロントエンドエンジニア', 'source' => '転職サイト',
            'employee_count' => 60, 'salary_min' => 400, 'salary_max' => 500, 'location' => '福岡市博多区',
            'work_style' => WorkStyle::Remote, 'employment_type' => EmploymentType::FullTime,
            'annual_holidays' => 122, 'overtime_hours' => 18, 'tech_stack' => 'React, TypeScript', 'interest_level' => 3,
            'pros' => 'コードレビューの文化がある', 'cons' => 'バックエンドは担当外',
        ], [[Status::Screening, 25], [ClosedReason::Rejected, 18]]);

        $this->application($user, [
            'company_name' => '株式会社つばめ制作', 'position' => 'Webエンジニア', 'source' => '転職エージェント',
            'employee_count' => 25, 'salary_min' => 350, 'salary_max' => 450, 'location' => '名古屋市中区',
            'work_style' => WorkStyle::Onsite, 'employment_type' => EmploymentType::FullTime,
            'annual_holidays' => 110, 'overtime_hours' => 35, 'tech_stack' => 'PHP, WordPress', 'interest_level' => 1,
            'pros' => '制作の流れを広く経験できる', 'cons' => '残業が多い',
        ], [[Status::Considering, 22], [ClosedReason::Withdrawn, 20]]);

        $offered = $this->application($user, [
            'company_name' => '株式会社しらさぎ情報', 'position' => 'Webエンジニア', 'source' => '転職サイト',
            'employee_count' => 800, 'salary_min' => 380, 'salary_max' => 520, 'location' => '東京都港区',
            'work_style' => WorkStyle::Hybrid, 'employment_type' => EmploymentType::Contract,
            'annual_holidays' => 128, 'overtime_hours' => 15, 'tech_stack' => 'TypeScript, React', 'interest_level' => 3,
            'pros' => '休日が多い', 'cons' => '契約社員から始まる',
        ], [[Status::Screening, 30], [Status::Interviewing, 20], [Status::Offered, 2]]);

        $interviewing = $this->application($user, [
            'company_name' => '株式会社あおば開発', 'position' => 'Webエンジニア', 'source' => '転職エージェント',
            'employee_count' => 120, 'salary_min' => 400, 'salary_max' => 550, 'location' => '東京都品川区',
            'work_style' => WorkStyle::Hybrid, 'employment_type' => EmploymentType::FullTime,
            'annual_holidays' => 125, 'overtime_hours' => 20, 'tech_stack' => 'Laravel, Vue', 'interest_level' => 4,
            'pros' => '教育制度がある', 'cons' => '客先常駐の可能性がある', 'memo' => '面接で常駐の割合を確認する。',
        ], [[Status::Screening, 14], [Status::Interviewing, 4]]);

        $screening = $this->application($user, [
            'company_name' => 'みなとシステムズ株式会社', 'position' => 'バックエンドエンジニア', 'source' => '自社の採用ページ',
            'employee_count' => 45, 'salary_min' => 450, 'salary_max' => 600, 'location' => '大阪市北区',
            'work_style' => WorkStyle::Remote, 'employment_type' => EmploymentType::FullTime,
            'annual_holidays' => 120, 'overtime_hours' => 10, 'tech_stack' => 'Next.js, Go, AWS', 'interest_level' => 5,
            'pros' => '自社サービスを開発している', 'cons' => '少人数で、教わる余裕があるか分からない',
        ], [[Status::Considering, 6], [Status::Screening, 3]]);

        // 未入力の項目がある求人も入れ、比較で「-」になる様子を見せる。
        $this->application($user, [
            'company_name' => '合同会社こかげテック', 'position' => 'プログラマー', 'source' => '転職サイト',
            'employee_count' => 12, 'salary_min' => 320, 'salary_max' => 480, 'location' => '横浜市西区',
            'work_style' => WorkStyle::Onsite, 'employment_type' => EmploymentType::FullTime,
            'overtime_hours' => 30, 'tech_stack' => 'PHP, jQuery', 'interest_level' => 2,
            'pros' => '未経験を歓迎している', 'cons' => '年間休日の記載がない',
        ], [[Status::Considering, 1]]);

        $this->schedule($offered, ScheduleType::Interview, '一次面接', -10, 14, '志望動機を深く聞かれた。次は具体例を用意する。');
        $first = $this->schedule($screening, ScheduleType::Test, '適性検査', 1, 13);
        $second = $this->schedule($interviewing, ScheduleType::Interview, '一次面接', 3, 14);
        $this->schedule($offered, ScheduleType::Deadline, '内定の回答期限', 5, 18);

        foreach ([$first, $second] as $schedule) {
            $schedule->reminders()->create([
                'user_id' => $user->id,
                'kind' => ReminderKind::ThreeDays,
                'target_at' => $schedule->scheduled_at,
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  non-empty-list<array{Status|ClosedReason, int}>  $steps  進めた状態(終了は理由)と、何日前か
     */
    private function application(User $user, array $attributes, array $steps): Application
    {
        [$last, $lastDays] = $steps[array_key_last($steps)];

        $application = $user->applications()->make($attributes);
        $application->status = $last instanceof ClosedReason ? Status::Closed : $last;
        $application->closed_reason = $last instanceof ClosedReason ? $last : null;
        $application->created_at = now()->subDays($steps[0][1]);
        $application->updated_at = now()->subDays($lastDays);
        $application->save();

        $from = null;
        foreach ($steps as [$step, $days]) {
            $to = $step instanceof ClosedReason ? Status::Closed : $step;
            $application->histories()->create([
                'from_status' => $from,
                'to_status' => $to,
                'closed_reason' => $step instanceof ClosedReason ? $step : null,
                'changed_at' => now()->subDays($days),
            ]);
            $from = $to;
        }

        return $application;
    }

    /** 日本時間で今日から $days 日後の $hour 時の予定を作る。過去の予定は完了にする。 */
    private function schedule(
        Application $application, ScheduleType $type, string $title, int $days, int $hour, ?string $reviewMemo = null,
    ): Schedule {
        $scheduledAt = JapanDate::startOfDay($days)->addHours($hour);

        return $application->schedules()->create([
            'type' => $type,
            'title' => $title,
            'scheduled_at' => $scheduledAt,
            'done_at' => $days < 0 ? $scheduledAt->addHour() : null,
            'review_memo' => $reviewMemo,
        ]);
    }
}
