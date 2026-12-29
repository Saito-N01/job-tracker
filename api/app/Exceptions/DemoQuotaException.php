<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/** デモ利用者が登録できる数の上限に達した。 */
class DemoQuotaException extends UnprocessableEntityHttpException {}
