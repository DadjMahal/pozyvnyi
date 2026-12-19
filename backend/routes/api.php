<?php

use App\Http\Controllers\Api\Admin\AdminController;
use App\Http\Controllers\Api\Admin\FinanceController;
use App\Http\Controllers\Api\Admin\ModerationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CommunityController;
use App\Http\Controllers\Api\DonationFeedController;
use App\Http\Controllers\Api\DonorController;
use App\Http\Controllers\Api\FeedController;
use App\Http\Controllers\Api\PostEngagementController;
use App\Http\Controllers\Api\FollowController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\Me\StreamController;
use App\Http\Controllers\Api\Me\UserProfileController;
use App\Http\Controllers\Api\MetaController;
use App\Http\Controllers\Api\IntentController;
use App\Http\Controllers\Api\Me\ContentController;
use App\Http\Controllers\Api\Me\MonobankController;
use App\Http\Controllers\Api\Me\ProfileController;
use App\Http\Controllers\Api\Me\SocialController;
use App\Http\Controllers\Api\OAuthController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Webhooks\MonobankWebhookController;
use Illuminate\Support\Facades\Route;

// ---------- Публічне ----------
Route::get('stats', [PublicController::class, 'stats']);
Route::get('soldiers', [PublicController::class, 'soldiers']);
Route::get('soldiers/featured', [PublicController::class, 'featured']);
        Route::get('soldiers/{slug}', [PublicController::class, 'soldier']);
Route::get('donations/recent', [DonationFeedController::class, 'recent']);
Route::get('meta', [MetaController::class, 'index']);
Route::get('users/{slug}', [UserController::class, 'show'])->middleware('public.cache:30');
Route::get('soldiers/{slug}/followers', [FollowController::class, 'followers']);
Route::get('soldiers/{slug}/following', [FollowController::class, 'following']);
Route::get('posts/{post}/comments', [PostEngagementController::class, 'comments']);
    Route::get('social-items/{item}/comments', [\App\Http\Controllers\Api\SocialCommentController::class, 'index']);
Route::post('feedback', [CommunityController::class, 'feedback'])->middleware('throttle:6,1');

Route::post('intents', [IntentController::class, 'store'])->middleware('throttle:intents');
Route::get('intents/{code}', [IntentController::class, 'show']);
Route::post('intents/{code}/opened', [IntentController::class, 'opened']);

Route::middleware('throttle:auth')->group(function () {
    Route::post('auth/quick', [AuthController::class, 'quick']);
    Route::post('auth/register', [AuthController::class, 'register']);
    Route::post('auth/login', [AuthController::class, 'login']);
});

// Вебхуки monobank (секрет у шляху — по одному на підключення)
Route::get('webhooks/monobank/{secret}', [MonobankWebhookController::class, 'ping']);
Route::post('webhooks/monobank/{secret}', [MonobankWebhookController::class, 'handle'])->name('webhooks.monobank');

// OAuth callback соцмереж
Route::get('social/{network}/callback', [SocialController::class, 'callback']);

// Вхід користувачів через Google / Дію (Дія — SANDBOX до договору з Мінцифри)
Route::get('auth/{provider}/redirect', [OAuthController::class, 'redirect'])->whereIn('provider', ['google', 'diia']);
Route::get('auth/{provider}/callback', [OAuthController::class, 'callback'])->whereIn('provider', ['google', 'diia'])->middleware('throttle:auth');
Route::post('auth/diia/sandbox', [OAuthController::class, 'diiaSandbox'])->middleware('throttle:auth');

// ---------- Авторизовані ----------
Route::middleware(['auth:sanctum', 'role'])->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::post('auth/onboard', [AuthController::class, 'onboard']);

    Route::post('posts/{post}/like', [CommunityController::class, 'like']);
    Route::post('posts/{post}/comments', [PostEngagementController::class, 'store'])->middleware('throttle:30,1');
    Route::post('social-items/{item}/comments', [\App\Http\Controllers\Api\SocialCommentController::class, 'store'])->middleware('throttle:30,1');
    Route::delete('comments/{comment}', [PostEngagementController::class, 'destroyComment']);
    Route::delete('social-comments/{comment}', [\App\Http\Controllers\Api\SocialCommentController::class, 'destroy']);
    Route::post('posts/{post}/repost', [PostEngagementController::class, 'repost']);
    Route::post('posts/{post}/save', [PostEngagementController::class, 'save']);
    Route::post('posts/{post}/share', [PostEngagementController::class, 'share']);
    Route::patch('posts/{post}', [PostEngagementController::class, 'update']);
    Route::get('posts/{post}/history', [PostEngagementController::class, 'history']);
    Route::get('me/saved', [PostEngagementController::class, 'saved']);
    Route::post('reports/{report}/confirm', [CommunityController::class, 'confirmReport']);
    Route::post('complaints', [CommunityController::class, 'complain']);
    Route::get('me/donor', [DonorController::class, 'index']);

    // стеження і стрічка (будь-яка роль: стежити можуть і військові, і донатери)
    Route::post('soldiers/{slug}/follow', [FollowController::class, 'store'])->middleware('throttle:60,1');
    Route::delete('soldiers/{slug}/follow', [FollowController::class, 'destroy'])->middleware('throttle:60,1');
    Route::get('me/following', [FollowController::class, 'mine']);
    Route::get('me/feed', [FeedController::class, 'index']);

    // особистий профіль акаунта (донатер і військовий)
    Route::get('me/profile', [UserProfileController::class, 'show']);
    Route::patch('me/profile', [UserProfileController::class, 'update']);
    Route::post('me/avatar', [UserProfileController::class, 'uploadAvatar']);
    Route::delete('me/avatar', [UserProfileController::class, 'deleteAvatar']);

    // чат: однакові маршрути для донатера і військового
    Route::get('notify', [CommunityController::class, 'notify']);
    Route::get('threads', [CommunityController::class, 'threads']);
    Route::post('chats/{slug}', [CommunityController::class, 'open']);
    Route::get('threads/{thread}/messages', [CommunityController::class, 'messages']);
    Route::get('threads/{thread}/stream', [CommunityController::class, 'stream']);
    Route::post('threads/{thread}/typing', [CommunityController::class, 'typing'])->middleware('throttle:240,1');
    Route::post('threads/{thread}/messages', [CommunityController::class, 'send'])->middleware('throttle:chat');

    // ---------- Кабінет військового ----------
    Route::prefix('me')->middleware(['role:soldier', 'bust'])->group(function () {
        Route::get('soldier', [ProfileController::class, 'show']);
        Route::patch('soldier', [ProfileController::class, 'update']);
        Route::put('design', [ProfileController::class, 'design']);
        Route::post('media/{kind}', [ProfileController::class, 'uploadMedia']);
        Route::delete('media/{kind}', [ProfileController::class, 'deleteMedia']);
        Route::get('verification', [ProfileController::class, 'verification']);
        Route::post('verification', [ProfileController::class, 'submitVerification']);
        Route::get('stats', [ProfileController::class, 'stats']);
        Route::get('donations', [ProfileController::class, 'donations']);

        // анонс стріму
        Route::put('stream', [StreamController::class, 'update']);
        Route::delete('stream', [StreamController::class, 'destroy']);

        Route::post('fun-items', [ContentController::class, 'storeFun']);
        Route::delete('fun-items/{item}', [ContentController::class, 'destroyFun']);
        Route::post('goals', [ContentController::class, 'storeGoal']);
        Route::patch('goals/{goal}', [ContentController::class, 'updateGoal']);
        Route::post('goals/{goal}/close', [ContentController::class, 'closeGoal']);
        Route::post('links', [ContentController::class, 'storeLink']);
        Route::delete('links/{link}', [ContentController::class, 'destroyLink']);
        Route::post('posts', [ContentController::class, 'storePost']);
        Route::delete('posts/{post}', [ContentController::class, 'destroyPost']);
        Route::post('reports', [ContentController::class, 'storeReport']);

        Route::get('monobank', [MonobankController::class, 'show']);
        Route::post('monobank/token', [MonobankController::class, 'token']);
        Route::post('monobank/jars', [MonobankController::class, 'jars']);
        Route::post('monobank/lite', [MonobankController::class, 'lite']);
        Route::post('monobank/jars/{jar}/primary', [MonobankController::class, 'primary']);
        Route::patch('monobank/jars/{jar}', [MonobankController::class, 'rename']);
        Route::delete('monobank', [MonobankController::class, 'destroy']);

        Route::get('social', [SocialController::class, 'index']);
        Route::get('social/{network}/connect', [SocialController::class, 'connect']);
        Route::post('social/{network}/sync', [SocialController::class, 'syncNow']);
        Route::patch('social/{network}', [SocialController::class, 'updateAccount']);
        Route::delete('social/{network}', [SocialController::class, 'disconnect']);
        Route::patch('social-items/{item}', [SocialController::class, 'updateItem']);
    });

    // ---------- Адмінка ----------
    Route::prefix('admin')->middleware('role:moderator,admin')->group(function () {
        Route::get('dashboard', [AdminController::class, 'dashboard']);
        Route::get('verifications', [AdminController::class, 'verifications']);
        Route::get('verifications/{verification}/file/{kind}', [AdminController::class, 'verificationFile']);
        Route::post('verifications/{verification}/approve', [AdminController::class, 'approve']);
        Route::post('verifications/{verification}/reject', [AdminController::class, 'reject']);

        Route::get('soldiers', [AdminController::class, 'soldiers']);
        Route::get('soldiers/{soldier}', [AdminController::class, 'soldier']);
        Route::patch('soldiers/{soldier}', [AdminController::class, 'updateSoldier']);
        Route::post('soldiers/{soldier}/recalc-trust', [AdminController::class, 'recalcTrust']);

        Route::get('donations', [FinanceController::class, 'donations']);
        Route::get('donations/{donation}/candidates', [FinanceController::class, 'candidates']);
        Route::post('donations/{donation}/match', [FinanceController::class, 'match']);
        Route::post('donations/{donation}/unmatch', [FinanceController::class, 'unmatch']);
        Route::get('intents', [FinanceController::class, 'intents']);
        Route::get('monobank', [FinanceController::class, 'connections']);
        Route::post('monobank/{connection}/resubscribe', [FinanceController::class, 'resubscribe']);

        Route::get('reports', [ModerationController::class, 'reports']);
        Route::patch('reports/{report}', [ModerationController::class, 'updateReport']);
        Route::get('complaints', [ModerationController::class, 'complaints']);
        Route::post('complaints/{complaint}/resolve', [ModerationController::class, 'resolveComplaint']);

        Route::get('audit', [AdminController::class, 'audit']);

        Route::middleware('role:admin')->group(function () {
            Route::get('users', [AdminController::class, 'users']);
            Route::patch('users/{user}', [AdminController::class, 'updateUser']);
            Route::get('settings', [AdminController::class, 'settings']);
            Route::put('settings', [AdminController::class, 'saveSettings']);
        });
    });
});
