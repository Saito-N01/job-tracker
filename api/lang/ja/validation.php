<?php

// 使っている規則だけを載せる。規則を増やしたら、ここにも追加する。
return [
    'required' => ':attributeを入力してください。',
    'string' => ':attributeは文字で入力してください。',
    'email' => ':attributeの形式が正しくありません。',
    'unique' => 'この:attributeは登録済みです。',
    'min' => ['string' => ':attributeは:min文字以上で入力してください。'],
    'max' => ['string' => ':attributeは:max文字以内で入力してください。'],

    'integer' => ':attributeは整数で入力してください。',
    'between' => ['numeric' => ':attributeは:min〜:maxの範囲で入力してください。'],
    'url' => ':attributeは http:// か https:// で始まるURLを入力してください。',
    'enum' => ':attributeの選択が正しくありません。',
    'in' => ':attributeの選択が正しくありません。',

    'boolean' => ':attributeの値が正しくありません。',
    'date' => ':attributeは実際にある日時を入力してください。',
    'after_or_equal' => ':attributeは2000年以降の日時を入力してください。',
    'before' => ':attributeは2037年までの日時を入力してください。',

    'custom' => [
        'ids' => [
            'required' => '比較する応募先を2〜4件選んでください。',
            'string' => '比較する応募先を2〜4件選んでください。',
            'regex' => '比較する応募先を2〜4件選んでください。',
        ],
        'scheduled_at' => [
            'regex' => ':attributeの形式が正しくありません。',
        ],
        'password' => [
            'regex' => ':attributeは半角の英数字と記号だけで入力してください。',
        ],
    ],

    'attributes' => [
        'name' => '名前',
        'email' => 'メールアドレス',
        'password' => 'パスワード',
        'company_name' => '会社名',
        'position' => '職種',
        'job_url' => '求人URL',
        'source' => '応募経路',
        'employee_count' => '従業員数',
        'salary_min' => '年収の下限',
        'salary_max' => '年収の上限',
        'location' => '勤務地',
        'work_style' => '働き方',
        'employment_type' => '雇用形態',
        'annual_holidays' => '年間休日',
        'overtime_hours' => '平均残業時間',
        'tech_stack' => '使用技術',
        'interest_level' => '志望度',
        'pros' => '良い点',
        'cons' => '気になる点',
        'memo' => 'メモ',
        'status' => '状態',
        'text' => '文章',
        'to' => '変更後の状態',
        'closed_reason' => '終了理由',
        'expected_history_id' => '最新の履歴のID',
        'type' => '種類',
        'title' => '予定名',
        'scheduled_at' => '日時',
        'review_memo' => '振り返り',
        'done' => '完了',
        'q' => '検索する言葉',
        'sort' => '並べ替え',
        'view' => '表示方法',
        'page' => 'ページ',
    ],
];
