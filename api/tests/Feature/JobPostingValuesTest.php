<?php

use App\Support\JobPostingValues;

const FULL_POSTING = [
    'company_name' => '株式会社青空',
    'position' => 'Webエンジニア',
    'employee_count' => 80,
    'salary_min' => 400,
    'salary_max' => 600,
    'location' => '東京都渋谷区',
    'work_style' => 'hybrid',
    'employment_type' => 'full_time',
    'annual_holidays' => 125,
    'overtime_hours' => 0,
    'tech_stack' => 'PHP、Laravel',
];

it('範囲の中の値は、そのまま返す', function () {
    expect(JobPostingValues::clean(FULL_POSTING))->toBe(FULL_POSTING);
});

it('合わない値は、その項目だけ空欄にする', function (string $field, mixed $value) {
    expect(JobPostingValues::clean([...FULL_POSTING, $field => $value]))
        ->toBe([...FULL_POSTING, $field => null]);
})->with([
    '長すぎる会社名' => ['company_name', str_repeat('あ', 101)],
    '文字列でない' => ['position', ['配列']],
    '空白だけ' => ['position', " \u{3000}\n"],
    '負の数' => ['employee_count', -1],
    '年収の範囲外' => ['salary_min', 100001],
    '数でない年収' => ['salary_max', '高い'],
    '1年より多い休日' => ['annual_holidays', 367],
    '1か月より長い残業' => ['overtime_hours', 745],
    '選択肢にない働き方' => ['work_style', 'office'],
    '選択肢にない雇用形態' => ['employment_type', '正社員'],
    '長すぎる使用技術' => ['tech_stack', str_repeat('a', 5001)],
]);

it('届かなかった項目も、空欄として返す', function () {
    expect(JobPostingValues::clean([]))->toBe(array_fill_keys(JobPostingValues::FIELDS, null));
});

it('年収の下限が上限を超えたら、どちらが正しいか分からないため両方とも空欄にする', function () {
    expect(JobPostingValues::clean([...FULL_POSTING, 'salary_min' => 600, 'salary_max' => 400]))
        ->toBe([...FULL_POSTING, 'salary_min' => null, 'salary_max' => null]);
    expect(JobPostingValues::clean([...FULL_POSTING, 'salary_max' => null]))
        ->toBe([...FULL_POSTING, 'salary_max' => null]);
});

it('選択肢の大文字と小文字の違いを受け入れる', function () {
    expect(JobPostingValues::clean([...FULL_POSTING, 'work_style' => 'Hybrid', 'employment_type' => 'Full_Time']))
        ->toBe(FULL_POSTING);
});

it('前後の空白を除く', function () {
    expect(JobPostingValues::clean([...FULL_POSTING, 'company_name' => "\u{3000}株式会社青空 \n"]))->toBe(FULL_POSTING);
});

it('頼んでいない項目は捨てる', function () {
    expect(JobPostingValues::clean([...FULL_POSTING, 'interest_level' => 5, 'memo' => 'x']))->toBe(FULL_POSTING);
});
