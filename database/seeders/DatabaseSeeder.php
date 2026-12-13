<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\User;
use App\TaskStatus;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $categories = collect(['Work', 'Personal', 'Urgent', 'Errands'])->mapWithKeys(
            fn (string $name): array => [$name => Category::firstOrCreate(['name' => $name])->id],
        );

        if (! app()->environment('local')) {
            return;
        }

        $demo = User::firstOrCreate(
            ['email' => 'demo@example.com'],
            ['name' => 'Demo User', 'password' => 'TaskDemo2026!'],
        );

        $examples = [
            ['Plan weekend trip', 'Compare train times and book a place to stay.', 'Personal', TaskStatus::Completed, 7],
            ['Deploy the latest update', 'Review release notes and run the final checks.', 'Urgent', TaskStatus::InProgress, 1],
            ['Book a doctor appointment', 'Schedule the annual checkup.', 'Personal', TaskStatus::Completed, 4],
            ['Buy groceries', 'Pick up milk, bread, and fruit.', 'Errands', TaskStatus::Pending, 2],
            ['Finish project proposal', 'Prepare the final proposal for the client meeting.', 'Work', TaskStatus::Pending, 5],
        ];

        foreach ($examples as [$title, $description, $category, $status, $days]) {
            $demo->tasks()->firstOrCreate(['title' => $title], [
                'description' => $description,
                'category_id' => $categories[$category],
                'status' => $status,
                'due_date' => today()->addDays($days)->toDateString(),
            ]);
        }
    }
}
