<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /**
     * RefreshDatabase が表を消す前に、接続先がテスト用のDBかを確かめる。
     */
    protected function setUpTraits()
    {
        $database = config('database.connections.'.config('database.default').'.database');

        if ($database !== 'app_test') {
            throw new RuntimeException("テストの接続先が app_test ではありません: {$database}");
        }

        return parent::setUpTraits();
    }
}
