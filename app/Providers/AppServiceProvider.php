<?php

namespace App\Providers;

use App\Models\Task;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Route::bind('task', function (string $id): Task {
            return request()->user()->tasks()->find($id) ?? abort(404, 'Task not found.');
        });
    }
}
