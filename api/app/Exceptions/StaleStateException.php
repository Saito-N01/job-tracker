<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/** 画面が見ている状態が、保存されている状態より古い。 */
class StaleStateException extends ConflictHttpException
{
    public function __construct()
    {
        parent::__construct('状態が別の画面で変更されています。最新の内容を確認してください。');
    }
}
