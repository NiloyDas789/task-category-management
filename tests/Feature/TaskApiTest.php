<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Task;
use App\Models\User;
use App\TaskStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaskApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_categories_are_public_and_sorted_by_name(): void
    {
        $work = Category::factory()->create(['name' => 'Work']);
        $errands = Category::factory()->create(['name' => 'Errands']);

        $this->getJson('/api/categories')->assertOk()->assertExactJson(['data' => [
            ['id' => $errands->id, 'name' => 'Errands'],
            ['id' => $work->id, 'name' => 'Work'],
        ]]);
    }

    public function test_task_routes_require_a_valid_bearer_token(): void
    {
        $this->get('/api/tasks')->assertUnauthorized()->assertJsonPath('message', 'Unauthenticated.');
        $this->postJson('/api/tasks')->assertUnauthorized();
        $this->putJson('/api/tasks/1')->assertUnauthorized();
        $this->deleteJson('/api/tasks/1')->assertUnauthorized();
        $this->withToken('invalid')->getJson('/api/tasks')->assertUnauthorized();
    }

    public function test_task_filters_combine_and_preserve_newest_first_order(): void
    {
        $user = User::factory()->create();
        $work = Category::factory()->create(['name' => 'Work']);
        $personal = Category::factory()->create(['name' => 'Personal']);
        $oldest = Task::factory()->for($user)->for($work)->create();
        $personalTask = Task::factory()->for($user)->for($personal)->create();
        $completed = Task::factory()->for($user)->for($work)->create(['status' => TaskStatus::Completed]);
        $newest = Task::factory()->for($user)->for($work)->create();
        Task::factory()->for($work)->create();

        $this->withToken($user->createToken('test')->plainTextToken);
        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(4, 'data');
        $this->getJson('/api/tasks?status=pending')
            ->assertOk()->assertJsonPath('data.1.id', $personalTask->id)->assertJsonCount(3, 'data');
        $this->getJson("/api/tasks?category_id={$work->id}")
            ->assertOk()->assertJsonPath('data.1.id', $completed->id)->assertJsonCount(3, 'data');
        $this->getJson("/api/tasks?status=pending&category_id={$work->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $newest->id)
            ->assertJsonPath('data.0.category', ['id' => $work->id, 'name' => 'Work'])
            ->assertJsonPath('data.1.id', $oldest->id);
    }

    public function test_owner_can_create_edit_complete_clear_and_delete_a_task(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $category = Category::factory()->create();
        $this->withToken($user->createToken('test')->plainTextToken);

        $task = $this->postJson('/api/tasks', [
            'title' => 'Review proposal',
            'category_id' => (string) $category->id,
            'description' => 'Read the updated draft.',
            'status' => 'pending',
            'due_date' => '2027-01-12',
            'user_id' => $other->id,
        ])->assertCreated()
            ->assertJsonPath('data.category_id', $category->id)
            ->assertJsonPath('data.due_date', '2027-01-12')
            ->json('data.id');

        $this->assertDatabaseHas('tasks', ['id' => $task, 'user_id' => $user->id]);

        $this->putJson("/api/tasks/{$task}", ['status' => 'completed'])
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.description', 'Read the updated draft.')
            ->assertJsonPath('data.due_date', '2027-01-12');

        $this->putJson("/api/tasks/{$task}", ['title' => 'Review final proposal', 'description' => null, 'due_date' => null])
            ->assertOk()
            ->assertJsonPath('data.title', 'Review final proposal')
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.due_date', null);

        $this->deleteJson("/api/tasks/{$task}")->assertOk()->assertExactJson(['message' => 'Task deleted.']);
        $this->assertModelMissing(Task::make()->forceFill(['id' => $task]));
        $this->deleteJson("/api/tasks/{$task}")->assertNotFound();
    }

    public function test_invalid_task_fields_and_filters_return_validation_errors(): void
    {
        $user = User::factory()->create();
        $task = Task::factory()->for($user)->create();
        $this->withToken($user->createToken('test')->plainTextToken);

        $this->postJson('/api/tasks')->assertUnprocessable()->assertJsonValidationErrors(['title', 'category_id', 'status']);
        $this->postJson('/api/tasks', [
            'title' => str_repeat('x', 256),
            'category_id' => 99999,
            'status' => 'archived',
            'due_date' => '2026-02-31',
        ])->assertUnprocessable()->assertJsonValidationErrors(['title', 'category_id', 'status', 'due_date']);
        $this->putJson("/api/tasks/{$task->id}", ['title' => null, 'due_date' => '0999-01-01'])
            ->assertUnprocessable()->assertJsonValidationErrors(['title', 'due_date']);
        $this->getJson('/api/tasks?status=archived&category_id=99999')
            ->assertUnprocessable()->assertJsonValidationErrors(['status', 'category_id']);

        $this->assertDatabaseCount('tasks', 1);
    }

    public function test_another_users_task_is_hidden_from_mutations_even_with_invalid_input(): void
    {
        $user = User::factory()->create();
        $foreignTask = Task::factory()->create();

        $this->withToken($user->createToken('test')->plainTextToken);
        $this->putJson("/api/tasks/{$foreignTask->id}", ['status' => 'completed'])->assertNotFound();
        $this->putJson("/api/tasks/{$foreignTask->id}", ['title' => null])->assertNotFound();
        $this->deleteJson("/api/tasks/{$foreignTask->id}")->assertNotFound();
        $this->assertDatabaseHas('tasks', ['id' => $foreignTask->id, 'status' => 'pending']);
    }
}
