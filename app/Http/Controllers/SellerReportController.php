<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\SellerReportInsights;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SellerReportController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();
        $period = SellerReportInsights::resolvePeriod($request->query('period'));

        return Inertia::render('seller/reports/index', [
            'report' => (new SellerReportInsights($seller, $period))->toArray(),
        ]);
    }
}
