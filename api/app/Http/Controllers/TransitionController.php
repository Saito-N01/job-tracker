<?php

namespace App\Http\Controllers;

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Http\Requests\TransitionRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Services\StatusService;
use Illuminate\Http\Request;

class TransitionController extends Controller
{
    public function __construct(private readonly StatusService $service) {}

    public function store(TransitionRequest $request, Application $application): ApplicationResource
    {
        return ApplicationResource::detail($this->service->transition(
            $application,
            $request->enum('to', Status::class),
            $request->enum('closed_reason', ClosedReason::class),
            $request->integer('expected_history_id'),
        ));
    }

    public function undo(Request $request, Application $application): ApplicationResource
    {
        $request->validate(['expected_history_id' => ['required', 'integer']]);

        return ApplicationResource::detail(
            $this->service->undo($application, $request->integer('expected_history_id')),
        );
    }
}
