<?php

use App\Enums\UserRole;
use App\Http\Controllers\AdminAcademicYearController;
use App\Http\Controllers\AdminCategoryController;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\AdminDeliveryFeeSettingsController;
use App\Http\Controllers\AdminDeliveryZoneController;
use App\Http\Controllers\AdminFeedbackController;
use App\Http\Controllers\AdminJurusanActivityLogController;
use App\Http\Controllers\AdminJurusanConsignmentController;
use App\Http\Controllers\AdminJurusanDashboardController;
use App\Http\Controllers\AdminJurusanOfficerController;
use App\Http\Controllers\AdminJurusanProductImportController;
use App\Http\Controllers\AdminJurusanReportController;
use App\Http\Controllers\AdminJurusanSemesterController;
use App\Http\Controllers\AdminJurusanUnitController;
use App\Http\Controllers\AdminJurusanUpJurusanController;
use App\Http\Controllers\AdminOrderController;
use App\Http\Controllers\AdminProductController;
use App\Http\Controllers\AdminProductModerationController;
use App\Http\Controllers\AdminReviewModerationController;
use App\Http\Controllers\AdminSanctionController;
use App\Http\Controllers\AdminSellerApplicationController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\BuyerCatalogController;
use App\Http\Controllers\BuyerOrderController;
use App\Http\Controllers\BuyerProductDetailController;
use App\Http\Controllers\BuyerReviewController;
use App\Http\Controllers\BuyerSearchController;
use App\Http\Controllers\BuyerSearchInputController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\ChatModerationController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\NotificationPreferencesController;
use App\Http\Controllers\OrderChatController;
use App\Http\Controllers\OrderRefundController;
use App\Http\Controllers\PicketCounterController;
use App\Http\Controllers\PicketShiftController;
use App\Http\Controllers\PicketUpJurusanConsignmentController;
use App\Http\Controllers\ProductImageController;
use App\Http\Controllers\RegistrationLookupController;
use App\Http\Controllers\SearchSuggestionController;
use App\Http\Controllers\SellerApplicationController;
use App\Http\Controllers\SellerApplicationDocumentController;
use App\Http\Controllers\SellerConsignmentController;
use App\Http\Controllers\SellerConsignorController;
use App\Http\Controllers\SellerDashboardController;
use App\Http\Controllers\SellerInventoryController;
use App\Http\Controllers\SellerOrderController;
use App\Http\Controllers\SellerProductController;
use App\Http\Controllers\SellerProductImportController;
use App\Http\Controllers\SellerReportController;
use App\Http\Controllers\SellerStockReceiptController;
use App\Http\Controllers\SellerStorePauseController;
use App\Http\Controllers\ShoppingModeController;
use App\Http\Controllers\StoreConsignmentController;
use App\Http\Controllers\StudentActivityController;
use App\Http\Controllers\WishlistController;
use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\EnsureUserIsAdminJurusan;
use App\Http\Middleware\EnsureUserIsBuyer;
use App\Http\Middleware\EnsureUserIsPicketOfficer;
use App\Http\Middleware\EnsureUserIsSeller;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', BuyerCatalogController::class)->name('home');

// Gambar produk: redirect ke presigned URL R2 (bucket privat) dengan
// fallback ke disk lokal untuk file lama sebelum migrasi R2.
Route::get('product-images/{path}', [ProductImageController::class, 'show'])
    ->where('path', '.*')
    ->middleware('throttle:product-images')
    ->name('product-images.show');
Route::get('media/{path}', [MediaController::class, 'show'])
    ->where('path', '.*')
    ->middleware('throttle:product-images')
    ->name('media.show');

Route::get('catalog', BuyerCatalogController::class)->name('catalog.index');
Route::get('catalog/{product:slug}', BuyerProductDetailController::class)->name('catalog.show');
Route::get('search', BuyerSearchController::class)->name('search.index');
Route::get('search/input', BuyerSearchInputController::class)->name('search.input');
Route::get('search/suggestions', SearchSuggestionController::class)
    ->middleware('throttle:search-suggestions')
    ->name('search.suggestions');

Route::post('register/lookup', RegistrationLookupController::class)
    ->middleware(['guest', 'throttle:register-lookup'])
    ->name('register.lookup');

// Notification routes
Route::middleware('auth')->group(function () {
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::get('/notifications/recent', [NotificationController::class, 'getRecent'])->name('notifications.recent');
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount'])->name('notifications.unread-count');
    Route::get('/notifications/preferences', [NotificationPreferencesController::class, 'index'])->name('notifications.preferences.index');
    Route::match(['put', 'patch'], '/notifications/preferences', [NotificationPreferencesController::class, 'update'])
        ->middleware('throttle:notifications-write')
        ->name('notifications.preferences.update');
    Route::post('/notifications/mark-all-as-read', [NotificationController::class, 'markAllAsRead'])
        ->middleware('throttle:notifications-write');
    Route::post('/notifications/batch-read', [NotificationController::class, 'batchMarkAsRead'])
        ->middleware('throttle:notifications-write');
    Route::post('/notifications/{key}/read', [NotificationController::class, 'markAsRead'])
        ->middleware('throttle:notifications-write');
    Route::delete('/notifications/{key}', [NotificationController::class, 'dismiss'])
        ->middleware('throttle:notifications-write')
        ->name('notifications.destroy');
    Route::put('/notifications/{key}/restore', [NotificationController::class, 'restore'])
        ->middleware('throttle:notifications-write')
        ->name('notifications.restore');

    // Feedback about the app itself
    Route::post('feedback', [FeedbackController::class, 'store'])->middleware('throttle:feedback')->name('feedback.store');
    Route::post('feedback/mute', [FeedbackController::class, 'mute'])->name('feedback.mute');

    // Seller shopping-mode toggle (UI only - the role never changes)
    Route::post('shopping-mode/buyer', [ShoppingModeController::class, 'enter'])->name('shopping-mode.enter');
    Route::post('shopping-mode/seller', [ShoppingModeController::class, 'leave'])->name('shopping-mode.leave');

    // Real-time Buyer <-> Seller order chat
    Route::get('seller-application/{application}/documents/{document}', [SellerApplicationDocumentController::class, 'show'])
        ->whereNumber('document')
        ->name('seller-application.documents.show');

    Route::get('chats', [OrderChatController::class, 'index'])->name('chats.index');
    Route::get('chats/{conversation}', [OrderChatController::class, 'show'])->name('chats.show');
    Route::get('chats/{conversation}/messages', [OrderChatController::class, 'messages'])->name('chats.messages.index');
    Route::post('chats/{conversation}/messages', [OrderChatController::class, 'storeMessage'])
        ->middleware('throttle:60,1')
        ->name('chats.messages.store');
    Route::get('chats/{conversation}/messages/{message}/photo', [OrderChatController::class, 'photo'])
        ->scopeBindings()
        ->name('chats.messages.photo');
    Route::post('chats/{conversation}/read', [OrderChatController::class, 'markRead'])->name('chats.read');
    Route::post('chats/{conversation}/mute', [ChatModerationController::class, 'mute'])->name('chats.mute');
    Route::post('chats/{conversation}/resolve', [ChatModerationController::class, 'resolve'])->name('chats.resolve');
    Route::post('chats/{conversation}/block', [ChatModerationController::class, 'block'])->name('chats.block');
    Route::post('chats/{conversation}/report', [ChatModerationController::class, 'report'])
        ->middleware('throttle:10,1')
        ->name('chats.report');
    Route::post('orders/{order}/chat/{seller}', [OrderChatController::class, 'open'])->name('orders.chat.open');
});

Route::get('struk/{sale}', [PicketUpJurusanConsignmentController::class, 'buyerReceipt'])
    ->middleware('auth')
    ->name('pos-receipts.show');

Route::middleware(['auth', EnsureUserIsBuyer::class])->group(function () {
    Route::get('cart', [CartController::class, 'index'])->name('cart.index');
    Route::post('cart/items/{product:slug}', [CartController::class, 'store'])->name('cart.items.store');
    Route::put('cart/items/{cartItem}', [CartController::class, 'update'])->name('cart.items.update');
    Route::delete('cart/items/{cartItem}', [CartController::class, 'destroy'])->name('cart.items.destroy');
    Route::get('wishlist', [WishlistController::class, 'index'])->name('wishlist.index');
    Route::post('wishlist/{product:slug}', [WishlistController::class, 'toggle'])->name('wishlist.toggle');

    Route::get('checkout/confirm', [CheckoutController::class, 'confirm'])->name('checkout.confirm')->middleware('buyer.not-banned:checkout');
    Route::post('checkout', CheckoutController::class)->name('checkout')->middleware(['throttle:checkout', 'buyer.not-banned:checkout']);

    Route::get('orders', [BuyerOrderController::class, 'index'])->name('orders.index');
    Route::get('orders/{order}', [BuyerOrderController::class, 'show'])->name('orders.show');
    Route::post('orders/{order}/complete', [BuyerOrderController::class, 'complete'])->name('orders.complete');
    Route::post('orders/{order}/cancel', [BuyerOrderController::class, 'cancel'])->name('orders.cancel');
    Route::post('orders/items/{orderItem}/refund', [OrderRefundController::class, 'store'])->middleware('throttle:20,1')->name('orders.refund.store');
    Route::delete('orders/items/{orderItem}/refund', [OrderRefundController::class, 'destroy'])->name('orders.refund.destroy');
    Route::post('orders/items/{orderItem}/refund/escalate', [OrderRefundController::class, 'escalate'])->name('orders.refund.escalate');
    Route::post('orders/{order}/reorder', [BuyerOrderController::class, 'reorder'])->name('orders.reorder');
    Route::post('catalog/{product:slug}/reviews', [BuyerReviewController::class, 'store'])->name('catalog.reviews.store')->middleware(['throttle:reviews', 'buyer.not-banned:review']);
    Route::put('catalog/{product:slug}/reviews', [BuyerReviewController::class, 'update'])->name('catalog.reviews.update')->middleware(['throttle:reviews', 'buyer.not-banned:review']);
    Route::get('consignments', [StoreConsignmentController::class, 'index'])->name('consignments.index');
    Route::post('consignments', [StoreConsignmentController::class, 'store'])->middleware('throttle:10,1')->name('consignments.store');
    Route::post('consignments/{consignment}/agree', [StoreConsignmentController::class, 'agree'])->name('consignments.agree');
    Route::post('consignments/{consignment}/end', [StoreConsignmentController::class, 'end'])->name('consignments.end');
    Route::post('consignments/{consignment}/refuse', [StoreConsignmentController::class, 'refuse'])->name('consignments.refuse');
    Route::get('seller-application', [SellerApplicationController::class, 'index'])->name('seller-application.index');
    Route::post('seller-application/{application}/documents', [SellerApplicationDocumentController::class, 'store'])->middleware('throttle:seller-application')->name('seller-application.documents.store');
    Route::post('seller-application', [SellerApplicationController::class, 'store'])->middleware('throttle:seller-application')->name('seller-application.store');
});

Route::middleware(['auth', EnsureUserIsAdmin::class])->group(function () {
    Route::get('dashboard', AdminDashboardController::class)->name('dashboard');
    Route::get('admin/products', [AdminProductController::class, 'index'])->name('admin.products.index');
    Route::get('admin/products/export', [AdminProductController::class, 'export'])->name('admin.products.export');
    Route::get('admin/products/moderation', [AdminProductModerationController::class, 'index'])->name('admin.products.moderation.index');
    Route::get('admin/reviews', [AdminReviewModerationController::class, 'index'])->name('admin.reviews.index');
    Route::post('admin/reviews/{review}/approve', [AdminReviewModerationController::class, 'approve'])->name('admin.reviews.approve');
    Route::post('admin/reviews/{review}/reject', [AdminReviewModerationController::class, 'reject'])->name('admin.reviews.reject');
    Route::post('admin/products/{product}/approve', [AdminProductModerationController::class, 'approve'])->name('admin.products.moderation.approve');
    Route::post('admin/products/{product}/reject', [AdminProductModerationController::class, 'reject'])->name('admin.products.moderation.reject');
    Route::get('admin/categories', [AdminCategoryController::class, 'index'])->name('admin.categories.index');
    Route::post('admin/categories', [AdminCategoryController::class, 'store'])->name('admin.categories.store');
    Route::put('admin/categories/{category}', [AdminCategoryController::class, 'update'])->name('admin.categories.update');
    Route::delete('admin/categories/{category}', [AdminCategoryController::class, 'destroy'])->name('admin.categories.destroy');
    Route::get('admin/users', [AdminUserController::class, 'index'])->name('admin.users.index');
    Route::get('admin/users/export', [AdminUserController::class, 'export'])->name('admin.users.export');
    Route::get('admin/users/create-admin-jurusan', [AdminUserController::class, 'createAdminJurusan'])->name('admin.users.create-admin-jurusan');
    Route::post('admin/users', [AdminUserController::class, 'store'])->name('admin.users.store');
    Route::post('admin/users/{user}/password', [AdminUserController::class, 'resetPassword'])->whereNumber('user')->middleware('throttle:20,1')->name('admin.users.password');
    Route::post('admin/users/members', [AdminUserController::class, 'storeMember'])->name('admin.users.members.store');
    Route::delete('admin/users/members/{schoolMember}', [AdminUserController::class, 'destroyMember'])->name('admin.users.members.destroy');
    Route::get('admin/users/members/template/{position}', [AdminUserController::class, 'downloadTemplate'])
        ->whereIn('position', ['student', 'teacher'])
        ->name('admin.users.members.template');
    Route::post('admin/users/members/import/preview', [AdminUserController::class, 'previewImport'])
        ->middleware('throttle:20,1')
        ->name('admin.users.members.import.preview');
    Route::post('admin/users/members/import', [AdminUserController::class, 'importMembers'])->name('admin.users.members.import');
    Route::post('admin/users/members/graduate-bulk', [AdminUserController::class, 'graduateBulk'])->name('admin.users.members.graduate-bulk');
    Route::post('admin/users/members/{schoolMember}/graduate', [AdminUserController::class, 'graduateMember'])->name('admin.users.members.graduate');
    Route::patch('admin/users/members/{schoolMember}/expiration', [AdminUserController::class, 'updateMemberExpiration'])->name('admin.users.members.expiration.update');
    Route::put('admin/users/{user}/department', [AdminUserController::class, 'updateDepartment'])->whereNumber('user')->name('admin.users.department');
    Route::get('admin/student-activity', [StudentActivityController::class, 'index'])->name('admin.student-activity.index');
    Route::get('admin/student-activity/export', [StudentActivityController::class, 'export'])->name('admin.student-activity.export');
    Route::get('admin/student-activity/{user}/export', [StudentActivityController::class, 'exportStudent'])->whereNumber('user')->name('admin.student-activity.students.export');
    Route::get('admin/student-activity/{user}', [StudentActivityController::class, 'show'])->whereNumber('user')->name('admin.student-activity.show');
    Route::get('admin/seller-applications', [AdminSellerApplicationController::class, 'index'])->name('admin.seller-applications.index');
    Route::post('admin/seller-applications/{application}/documents', [SellerApplicationDocumentController::class, 'request'])->name('admin.seller-applications.documents.request');
    Route::post('admin/seller-applications/{application}/approve', [SellerApplicationController::class, 'approve'])->name('admin.seller-applications.approve');
    Route::post('admin/seller-applications/{application}/reject', [SellerApplicationController::class, 'reject'])->name('admin.seller-applications.reject');
    Route::get('admin/orders', [AdminOrderController::class, 'index'])->name('admin.orders.index');
    Route::get('admin/orders/export', [AdminOrderController::class, 'export'])->name('admin.orders.export');
    Route::post('admin/orders/{order}/cancel', [AdminOrderController::class, 'cancel'])->name('admin.orders.cancel');
    Route::post('admin/orders/{order}/force-complete', [AdminOrderController::class, 'forceComplete'])->name('admin.orders.force-complete');
    Route::post('admin/orders/items/{orderItem}/refund/approve', [OrderRefundController::class, 'adminApprove'])->name('admin.refunds.approve');
    Route::post('admin/orders/items/{orderItem}/refund/reject', [OrderRefundController::class, 'adminReject'])->name('admin.refunds.reject');
    Route::post('admin/orders/{order}/mark-review', [AdminOrderController::class, 'markReview'])->name('admin.orders.mark-review');
    Route::get('admin/settings/delivery-fee', [AdminDeliveryFeeSettingsController::class, 'edit'])->name('admin.settings.delivery-fee.edit');
    Route::post('admin/settings/delivery-zones', [AdminDeliveryZoneController::class, 'store'])->name('admin.settings.delivery-zones.store');
    Route::put('admin/settings/delivery-zones/{zone}', [AdminDeliveryZoneController::class, 'update'])->name('admin.settings.delivery-zones.update');
    Route::patch('admin/settings/delivery-zones/{zone}', [AdminDeliveryZoneController::class, 'toggle'])->name('admin.settings.delivery-zones.toggle');
    Route::delete('admin/settings/delivery-zones/{zone}', [AdminDeliveryZoneController::class, 'destroy'])->name('admin.settings.delivery-zones.destroy');
    Route::get('admin/academic-year', [AdminAcademicYearController::class, 'show'])->name('admin.academic-year.show');
    Route::get('admin/academic-year/backup', [AdminAcademicYearController::class, 'backup'])->name('admin.academic-year.backup');
    Route::post('admin/academic-year/reset', [AdminAcademicYearController::class, 'reset'])->name('admin.academic-year.reset');
    Route::put('admin/settings/delivery-fee', [AdminDeliveryFeeSettingsController::class, 'update'])->name('admin.settings.delivery-fee.update');
    Route::get('admin/feedback', [AdminFeedbackController::class, 'index'])->name('admin.feedback.index');
    Route::get('admin/feedback/export', [AdminFeedbackController::class, 'export'])->name('admin.feedback.export');
    Route::get('admin/feedback/{feedback}/photo', [AdminFeedbackController::class, 'photo'])->whereNumber('feedback')->name('admin.feedback.photo');
    Route::put('admin/feedback/prompts', [AdminFeedbackController::class, 'prompts'])->name('admin.feedback.prompts');
    Route::get('admin/sanctions', [AdminSanctionController::class, 'index'])->name('admin.sanctions.index');
    Route::post('admin/sanctions', [AdminSanctionController::class, 'store'])->name('admin.sanctions.store');
    Route::post('admin/sanctions/{sanction}/lift', [AdminSanctionController::class, 'lift'])->name('admin.sanctions.lift');
    Route::post('admin/user-reports/{report}/close', [AdminSanctionController::class, 'closeReport'])->name('admin.user-reports.close');
    Route::put('admin/sanctions/settings', [AdminSanctionController::class, 'updateSettings'])->name('admin.sanctions.settings');
    Route::put('admin/sanctions/seller-settings', [AdminSanctionController::class, 'updateSellerSettings'])->name('admin.sanctions.seller-settings');
});

Route::middleware(['auth', EnsureUserIsSeller::class])
    ->prefix('seller')
    ->name('seller.')
    ->group(function () {
        Route::get('dashboard', SellerDashboardController::class)->name('dashboard');
        Route::get('products', [SellerProductController::class, 'index'])->name('products.index');
        Route::get('products/export', [SellerProductController::class, 'export'])->name('products.export');
        Route::get('products/import', [SellerProductImportController::class, 'index'])
            ->middleware('seller.not-banned:listing')
            ->name('products.import.index');
        Route::get('products/import/template', [SellerProductImportController::class, 'downloadTemplate'])
            ->middleware('seller.not-banned:listing')
            ->name('products.import.template');
        Route::post('products/import/preview', [SellerProductImportController::class, 'preview'])
            ->middleware(['seller.not-banned:listing', 'throttle:20,1'])
            ->name('products.import.preview');
        Route::post('products/import', [SellerProductImportController::class, 'store'])
            ->middleware('seller.not-banned:listing')
            ->name('products.import.store');
        Route::post('products/import/photos', [SellerProductImportController::class, 'storePhotos'])
            ->middleware('seller.not-banned:listing')
            ->name('products.import.photos.store');
        Route::get('products/create', [SellerProductController::class, 'create'])->name('products.create')
            ->middleware('seller.not-banned:listing');
        Route::post('products', [SellerProductController::class, 'store'])->name('products.store')
            ->middleware('seller.not-banned:listing');
        Route::get('products/{product}/edit', [SellerProductController::class, 'edit'])->name('products.edit')
            ->middleware('seller.not-banned:listing');
        Route::put('products/{product}', [SellerProductController::class, 'update'])->name('products.update')
            ->middleware('seller.not-banned:listing');
        Route::delete('products/{product}', [SellerProductController::class, 'destroy'])->name('products.destroy')
            ->middleware('seller.not-banned:listing');

        Route::get('inventory', [SellerInventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventory/receipts', [SellerStockReceiptController::class, 'store'])->name('inventory.receipts.store')
            ->middleware('seller.not-banned:listing');
        Route::get('inventory/receipts/{receipt}/photo', [SellerStockReceiptController::class, 'photo'])->name('inventory.receipts.photo');
        Route::patch('inventory/{product}', [SellerInventoryController::class, 'update'])->name('inventory.update')
            ->middleware('seller.not-banned:listing');
        Route::patch('inventory/{product}/variants/{variant}', [SellerInventoryController::class, 'updateVariant'])->name('inventory.variants.update')
            ->middleware('seller.not-banned:listing')
            ->scopeBindings();

        Route::get('orders', [SellerOrderController::class, 'index'])->name('orders.index');
        Route::get('orders/export', [SellerOrderController::class, 'export'])->name('orders.export');
        Route::get('orders/offline/{movement}', [SellerOrderController::class, 'showOffline'])->name('orders.offline.show');
        Route::get('orders/{orderItem}', [SellerOrderController::class, 'show'])->name('orders.show');
        Route::post('orders/{orderItem}/payment/approve', [SellerOrderController::class, 'approvePayment'])->name('orders.payment.approve');
        Route::post('orders/{orderItem}/payment/reject', [SellerOrderController::class, 'rejectPayment'])->name('orders.payment.reject')->middleware('picket.access:refunds');
        Route::put('orders/{orderItem}/status', [SellerOrderController::class, 'updateStatus'])->name('orders.update-status');
        Route::post('orders/{orderItem}/refund', [OrderRefundController::class, 'pay'])->name('orders.refund.pay');
        Route::post('orders/{orderItem}/refund/reject', [OrderRefundController::class, 'reject'])->name('orders.refund.reject');
        Route::post('orders/{orderItem}/cancel', [SellerOrderController::class, 'cancel'])->name('orders.cancel');

        Route::post('store/pause', [SellerStorePauseController::class, 'store'])->name('store.pause');
        Route::delete('store/pause', [SellerStorePauseController::class, 'destroy'])->name('store.resume');

        Route::get('consignors/accounts', [SellerConsignorController::class, 'accounts'])->middleware('throttle:60,1')->name('consignors.accounts');
        Route::post('consignors', [SellerConsignorController::class, 'store'])->middleware('seller.not-banned:listing')->name('consignors.store');
        Route::post('consignors/{consignment}/offer', [SellerConsignorController::class, 'offer'])->middleware('seller.not-banned:listing')->name('consignors.offer');
        Route::post('consignors/{consignment}/decline', [SellerConsignorController::class, 'decline'])->name('consignors.decline');
        Route::post('consignors/{consignment}/end', [SellerConsignorController::class, 'end'])->name('consignors.end');
        Route::post('consignors/{consignment}/discount', [SellerConsignorController::class, 'discount'])->name('consignors.discount');
        Route::post('consignors/{consignment}/leftovers', [SellerConsignorController::class, 'leftovers'])->name('consignors.leftovers');
        Route::post('consignors/{consignment}/pay', [SellerConsignorController::class, 'pay'])->name('consignors.pay');

        Route::get('consignments', [SellerConsignmentController::class, 'index'])->name('consignments.index');
        Route::post('consignments/{consignment}/resubmit', [SellerConsignmentController::class, 'resubmit'])->name('consignments.resubmit');

        Route::get('reports', [SellerReportController::class, 'index'])->name('reports.index');
    });

Route::middleware(['auth', EnsureUserIsAdminJurusan::class])
    ->prefix('admin-jurusan')
    ->name('admin-jurusan.')
    ->group(function () {
        Route::get('dashboard', AdminJurusanDashboardController::class)->name('dashboard');
        Route::get('up-jurusan', [AdminJurusanUpJurusanController::class, 'index'])->name('up-jurusan.index');
        Route::get('up-jurusan/{upJurusan}', [AdminJurusanUpJurusanController::class, 'show'])->name('up-jurusan.show');
        Route::post('up-jurusan', [AdminJurusanUpJurusanController::class, 'store'])->name('up-jurusan.store');
        Route::delete('up-jurusan/{upJurusan}', [AdminJurusanUpJurusanController::class, 'destroy'])->name('up-jurusan.destroy');
        Route::get('picket-officer/create', [AdminJurusanUpJurusanController::class, 'createPicket'])->name('picket-officer.create');
        Route::post('up-jurusan/{upJurusan}/assign-picket', [AdminJurusanUpJurusanController::class, 'assignPicket'])->name('up-jurusan.assign-picket');
        Route::post('up-jurusan/{upJurusan}/unassign-picket', [AdminJurusanUpJurusanController::class, 'unassignPicket'])->name('up-jurusan.unassign-picket');
        Route::post('up-jurusan/{upJurusan}/pickets', [AdminJurusanUpJurusanController::class, 'storePicket'])
            ->middleware('throttle:picket-create')
            ->name('up-jurusan.pickets.store');
        Route::post('products', [AdminJurusanUpJurusanController::class, 'storeProduct'])->name('products.store');
        Route::get('up-jurusan/{upJurusan}/products/import', [AdminJurusanProductImportController::class, 'index'])
            ->name('up-jurusan.products.import.index');
        Route::get('up-jurusan/{upJurusan}/products/import/template', [AdminJurusanProductImportController::class, 'downloadTemplate'])
            ->name('up-jurusan.products.import.template');
        Route::post('up-jurusan/{upJurusan}/products/import', [AdminJurusanProductImportController::class, 'store'])
            ->name('up-jurusan.products.import.store');
        Route::post('up-jurusan/{upJurusan}/products/import/photos', [AdminJurusanProductImportController::class, 'storePhotos'])
            ->name('up-jurusan.products.import.photos.store');
        Route::get('up-jurusan/{upJurusan}/products/export', [AdminJurusanUpJurusanController::class, 'exportProducts'])
            ->name('up-jurusan.products.export');
        Route::get('consignments', [AdminJurusanConsignmentController::class, 'index'])->name('consignments.index');
        Route::get('consignments/{consignment}', [AdminJurusanConsignmentController::class, 'show'])->name('consignments.show');
        Route::get('reports', [AdminJurusanReportController::class, 'index'])->name('reports.index');
        Route::get('reports/{report}', [AdminJurusanReportController::class, 'show'])->name('reports.show');
        Route::post('reports/remind', [AdminJurusanReportController::class, 'remind'])
            ->middleware('throttle:10,1')
            ->name('reports.remind');
        Route::post('unit', [AdminJurusanUnitController::class, 'update'])->name('unit.update');
        Route::put('unit/hours', [AdminJurusanUnitController::class, 'hours'])->name('unit.hours');
        Route::post('unit/pause', [AdminJurusanUnitController::class, 'pause'])->name('unit.pause');
        Route::delete('unit/pause', [AdminJurusanUnitController::class, 'resume'])->name('unit.resume');
        Route::put('officers/{officer}', [AdminJurusanOfficerController::class, 'update'])->name('officers.update');
        Route::post('officers/{officer}/deactivate', [AdminJurusanOfficerController::class, 'deactivate'])->name('officers.deactivate');
        Route::post('officers/{officer}/password', [AdminJurusanOfficerController::class, 'resetPassword'])
            ->middleware('throttle:10,1')
            ->name('officers.password');
        Route::put('officers/{officer}/schedule', [AdminJurusanOfficerController::class, 'schedule'])->name('officers.schedule');
        Route::get('officers/{officer}/sessions', [AdminJurusanOfficerController::class, 'sessions'])->name('officers.sessions');
        Route::delete('officers/{officer}/sessions', [AdminJurusanOfficerController::class, 'signOut'])->name('officers.sign-out');
        Route::get('semester', [AdminJurusanSemesterController::class, 'show'])->name('semester.show');
        Route::get('semester/download/{semester?}', [AdminJurusanSemesterController::class, 'download'])->name('semester.download');
        Route::post('semester/close', [AdminJurusanSemesterController::class, 'close'])->name('semester.close');
        Route::post('consignments/{consignment}/changes', [AdminJurusanConsignmentController::class, 'askChanges'])->name('consignments.changes');
        Route::get('student-activity', [StudentActivityController::class, 'index'])->name('student-activity.index');
        Route::get('student-activity/export', [StudentActivityController::class, 'export'])->name('student-activity.export');
        Route::get('student-activity/{user}/export', [StudentActivityController::class, 'exportStudent'])->whereNumber('user')->name('student-activity.students.export');
        Route::get('student-activity/{user}', [StudentActivityController::class, 'show'])->whereNumber('user')->name('student-activity.show');
        Route::get('activity-log', [AdminJurusanActivityLogController::class, 'index'])->name('activity-log.index');
        Route::get('activity-log/export', [AdminJurusanActivityLogController::class, 'export'])->name('activity-log.export');
        Route::post('consignments/{consignment}/approve', [AdminJurusanConsignmentController::class, 'approve'])->name('consignments.approve');
        Route::post('consignments/{consignment}/reject', [AdminJurusanConsignmentController::class, 'reject'])->name('consignments.reject');
        Route::post('consignments/{consignment}/cancel', [AdminJurusanConsignmentController::class, 'cancel'])->name('consignments.cancel');
        Route::post('consignments/{consignment}/payout', [AdminJurusanConsignmentController::class, 'payout'])
            ->name('consignments.payout')
            ->middleware('throttle:payout');
    });

Route::middleware('auth')
    ->get('picket/unassigned', function () {
        $user = request()->user();

        abort_unless($user?->role === UserRole::PicketOfficer, 403);

        if ($user->up_jurusan_id !== null) {
            return to_route('picket.dashboard');
        }

        return Inertia::render('picket/unassigned');
    })
    ->name('picket.unassigned');

Route::middleware(['auth', EnsureUserIsPicketOfficer::class])
    ->prefix('picket')
    ->name('picket.')
    ->group(function () {
        Route::get('dashboard', [PicketUpJurusanConsignmentController::class, 'dashboard'])->name('dashboard');
        Route::get('receiving', [PicketUpJurusanConsignmentController::class, 'receiving'])->name('receiving')->middleware('picket.access:receiving');
        Route::get('pos', [PicketUpJurusanConsignmentController::class, 'pos'])->name('pos')->middleware('picket.access:pos');
        Route::get('pos/sales/{sale}/receipt', [PicketUpJurusanConsignmentController::class, 'receipt'])->name('pos.receipt');
        Route::get('orders', [PicketUpJurusanConsignmentController::class, 'orders'])->name('orders');
        Route::get('reports', [PicketUpJurusanConsignmentController::class, 'reports'])->name('reports');
        Route::post('orders/{orderItem}/payment/approve', [PicketUpJurusanConsignmentController::class, 'approveOrderPayment'])->name('orders.payment.approve');
        Route::post('orders/{orderItem}/payment/reject', [PicketUpJurusanConsignmentController::class, 'rejectOrderPayment'])->name('orders.payment.reject');
        Route::put('orders/{orderItem}/status', [PicketUpJurusanConsignmentController::class, 'updateOrderStatus'])->name('orders.update-status');
        Route::post('orders/{orderItem}/refund', [OrderRefundController::class, 'pay'])->name('orders.refund.pay')->middleware('picket.access:refunds');
        Route::post('orders/{orderItem}/refund/reject', [OrderRefundController::class, 'reject'])->name('orders.refund.reject')->middleware('picket.access:refunds');
        Route::post('orders/{orderItem}/cancel', [PicketUpJurusanConsignmentController::class, 'cancelOrderItem'])->name('orders.cancel')->middleware('picket.access:refunds');
        Route::get('up-jurusan/consignments', [PicketUpJurusanConsignmentController::class, 'index'])->name('up-jurusan.consignments.index')->middleware('picket.access:pos');
        Route::post('up-jurusan/consignments/{consignment}/receive', [PicketUpJurusanConsignmentController::class, 'receive'])->name('up-jurusan.consignments.receive')->middleware('picket.access:receiving');
        Route::post('up-jurusan/consignments/{consignment}/release', [PicketUpJurusanConsignmentController::class, 'release'])->name('up-jurusan.consignments.release')->middleware('picket.access:pos');
        Route::post('up-jurusan/sales', [PicketUpJurusanConsignmentController::class, 'storeSale'])->name('up-jurusan.sales.store')->middleware('picket.access:pos');
        Route::get('buyers', [PicketCounterController::class, 'buyers'])->middleware('throttle:60,1')->name('buyers.search');
        Route::post('sales-pause', [PicketCounterController::class, 'pause'])->name('sales.pause');
        Route::delete('sales-pause', [PicketCounterController::class, 'resume'])->name('sales.resume');
        Route::post('up-jurusan/consignments/{consignment}/return', [PicketCounterController::class, 'returnGoods'])->name('up-jurusan.consignments.return')->middleware('picket.access:receiving');
        Route::get('shift', [PicketShiftController::class, 'show'])->name('shift.show');
        Route::post('shift/end', [PicketShiftController::class, 'end'])->name('shift.end');
        Route::post('up-jurusan/report', [PicketUpJurusanConsignmentController::class, 'storeReport'])->name('up-jurusan.report.store');
    });

require __DIR__.'/settings.php';
