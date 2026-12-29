<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

/** 回数か人数の上限で、今はデモを作れない。 */
class DemoUnavailableException extends TooManyRequestsHttpException
{
    public const MESSAGE = '時間をおいて試してください。';

    public function __construct()
    {
        parent::__construct(message: self::MESSAGE);
    }
}
