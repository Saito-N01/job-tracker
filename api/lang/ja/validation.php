<?php

// 使っている規則だけを載せる。規則を増やしたら、ここにも追加する。
return [
    'required' => ':attributeを入力してください。',
    'string' => ':attributeは文字で入力してください。',
    'email' => ':attributeの形式が正しくありません。',
    'unique' => 'この:attributeは登録済みです。',
    'min' => ['string' => ':attributeは:min文字以上で入力してください。'],
    'max' => ['string' => ':attributeは:max文字以内で入力してください。'],

    'custom' => [
        'password' => [
            'regex' => ':attributeは半角の英数字と記号だけで入力してください。',
        ],
    ],

    'attributes' => [
        'name' => '名前',
        'email' => 'メールアドレス',
        'password' => 'パスワード',
    ],
];
