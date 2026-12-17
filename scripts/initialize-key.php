<?php

// Never rotate an existing application key during setup.
if (preg_match('/^APP_KEY=\s*$/m', file_get_contents(__DIR__.'/../.env'))) {
    passthru(escapeshellarg(PHP_BINARY).' artisan key:generate', $status);
    exit($status);
}
