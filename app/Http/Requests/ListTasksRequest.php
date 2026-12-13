<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\TaskStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListTasksRequest extends FormRequest
{
    public function validationData(): array
    {
        return $this->query();
    }

    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'required', Rule::enum(TaskStatus::class)],
            'category_id' => ['sometimes', 'required', 'integer', Rule::exists(Category::class, 'id')],
        ];
    }
}
