<?php

namespace App\Http\Controllers;

use App\Enums\Status;
use App\Http\Requests\ApplicationIndexRequest;
use App\Http\Requests\ApplicationRequest;
use App\Http\Requests\CompareRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Services\DemoQuota;
use App\Services\StatusService;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ApplicationController extends Controller
{
    private const PER_PAGE = 20;

    private const BOARD_CLOSED_LIMIT = 20;

    public function index(ApplicationIndexRequest $request): AnonymousResourceCollection
    {
        $sort = $request->validated('sort') ?? 'updated_at';

        $query = $request->user()->applications()->getQuery()
            ->with(['activeHistories', 'nextSchedule'])
            ->when($request->validated('q'), function (Builder $query, string $q) {
                // % と _ を、検索の記号ではなく文字として扱う。
                $pattern = '%'.addcslashes($q, '%_\\').'%';

                $query->where(fn (Builder $query) => $query
                    ->where('company_name', 'like', $pattern)
                    ->orWhere('position', 'like', $pattern));
            })
            ->when($request->validated('status'), fn (Builder $query, string $status) => $query->where('status', $status))
            ->orderBy($sort, $sort === 'company_name' ? 'asc' : 'desc')
            // 値が同じ行の順番を固定し、ページをまたいだ重複や抜けを防ぐ。
            ->orderByDesc('id');

        if ($request->validated('view') === 'board') {
            return ApplicationResource::collection($this->readConsistently(fn () => $this->board($query)));
        }

        $page = $this->readConsistently(fn () => $query->paginate(self::PER_PAGE));

        return ApplicationResource::collection($page->getCollection())->additional(['meta' => [
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'total' => $page->total(),
        ]]);
    }

    public function compare(CompareRequest $request): AnonymousResourceCollection
    {
        $ids = $request->ids();

        // 他人の応募か存在しない応募が1件でも混ざれば、どれかは伝えずに全体を404にする。
        $applications = $this->readConsistently(fn () => $request->user()->applications()
            ->with(['activeHistories', 'nextSchedule'])
            ->findOrFail($ids))
            // DBは指定した順では返さないため、選んだ順に並べ直す。
            ->sortBy(fn (Application $application) => array_search($application->id, $ids, true))
            ->values();

        return ApplicationResource::collection($applications);
    }

    public function store(ApplicationRequest $request, StatusService $service, DemoQuota $quota): JsonResponse
    {
        $application = $quota->application($request->user(), fn () => $service->create(
            $request->user(),
            $request->safe()->except('status'),
            Status::from($request->validated('status')),
        ));

        return ApplicationResource::detail($application)->response()->setStatusCode(201);
    }

    public function show(Application $application): ApplicationResource
    {
        return ApplicationResource::detail($application);
    }

    public function update(ApplicationRequest $request, Application $application): ApplicationResource
    {
        $application->update($request->validated());

        return ApplicationResource::detail($application);
    }

    public function destroy(Application $application): Response
    {
        $application->delete();

        return response()->noContent();
    }

    /**
     * 応募と履歴は別々のSQLで読む。その間に応募が削除されても履歴だけが欠けないよう、
     * 1つのトランザクションにまとめ、同じ時点の内容を読む(MySQL の REPEATABLE READ)。
     *
     * @template T
     *
     * @param  Closure(): T  $read
     * @return T
     */
    private function readConsistently(Closure $read): mixed
    {
        return DB::transaction($read);
    }

    /**
     * 選考中は全件、終了は増え続けるため新しい20件だけを返す。
     *
     * @param  Builder<Application>  $query
     * @return Collection<int, Application>
     */
    private function board(Builder $query): Collection
    {
        $closed = $query->clone()
            ->where('status', Status::Closed)
            ->reorder('updated_at', 'desc')
            ->orderByDesc('id')
            ->limit(self::BOARD_CLOSED_LIMIT)
            ->get();

        return $query->whereNot('status', Status::Closed)->get()->concat($closed);
    }
}
