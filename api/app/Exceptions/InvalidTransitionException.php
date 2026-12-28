<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/** 選考状況のルールにない変更。 */
class InvalidTransitionException extends UnprocessableEntityHttpException {}
