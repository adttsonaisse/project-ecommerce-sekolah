<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Http\Responses\Auth\LoginResponse;
use App\Http\Responses\Auth\PasswordConfirmedResponse;
use App\Http\Responses\Auth\PasswordResetResponse;
use App\Http\Responses\Auth\RedirectAsIntended;
use App\Http\Responses\Auth\RegisterResponse;
use App\Http\Responses\Auth\TwoFactorLoginResponse;
use App\Models\Position;
use App\Models\Sanction;
use App\Models\SchoolMember;
use App\Models\User;
use App\Services\StudentExpirationService;
use App\Support\SystemActor;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\PasswordConfirmedResponse as PasswordConfirmedResponseContract;
use Laravel\Fortify\Contracts\PasswordResetResponse as PasswordResetResponseContract;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse as TwoFactorLoginResponseContract;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Responses\RedirectAsIntended as FortifyRedirectAsIntended;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(LoginResponseContract::class, LoginResponse::class);
        $this->app->singleton(TwoFactorLoginResponseContract::class, TwoFactorLoginResponse::class);
        $this->app->singleton(RegisterResponseContract::class, RegisterResponse::class);
        $this->app->singleton(PasswordConfirmedResponseContract::class, PasswordConfirmedResponse::class);
        $this->app->bind(PasswordResetResponseContract::class, PasswordResetResponse::class);
        $this->app->bind(FortifyRedirectAsIntended::class, RedirectAsIntended::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);

        Fortify::authenticateUsing(function (Request $request): ?User {
            $identifier = trim((string) $request->input(Fortify::username(), ''));
            $password = (string) $request->input('password', '');

            if ($identifier === '') {
                return null;
            }

            /** @var User|null $user */
            $user = null;

            if (str_contains($identifier, '@')) {
                $email = Str::lower($identifier);

                if ($email === SystemActor::email()) {
                    return null;
                }

                $candidate = User::query()->where('email', $email)->first();

                if ($candidate !== null && Hash::check($password, $candidate->password)) {
                    $user = $candidate;
                }
            } else {
                $normalizedIdentity = SchoolMember::normalizeIdentityNumber($identifier);

                if ($normalizedIdentity === '') {
                    return null;
                }

                $members = SchoolMember::query()
                    ->with('user')
                    ->whereNotNull('user_id')
                    ->where('identity_number', $normalizedIdentity)
                    ->get();

                foreach ($members as $member) {
                    $candidate = $member->user;

                    if (
                        $candidate !== null
                        && strtolower((string) $candidate->email) !== SystemActor::email()
                        && Hash::check($password, $candidate->password)
                    ) {
                        $user = $candidate;
                        break;
                    }
                }
            }

            if ($user === null) {
                return null;
            }

            $isPermanentlyBanned = Sanction::query()
                ->where('user_id', $user->id)
                ->where('type', SanctionType::PermanentBan->value)
                ->where('status', SanctionStatus::Active->value)
                ->where(fn ($query) => $query
                    ->whereNull('starts_at')
                    ->orWhere('starts_at', '<=', now()))
                ->where(fn ($query) => $query
                    ->whereNull('ends_at')
                    ->orWhere('ends_at', '>', now()))
                ->exists();

            if ($isPermanentlyBanned) {
                throw ValidationException::withMessages([
                    Fortify::username() => 'Akun Anda telah diblokir permanen oleh admin.',
                ]);
            }

            if ($user->isExpired()) {
                throw ValidationException::withMessages([
                    Fortify::username() => StudentExpirationService::EXPIRED_MESSAGE,
                ]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'status' => $request->session()->get('status'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
            'positions' => Position::query()
                ->select(['id', 'code', 'name'])
                ->orderBy('name')
                ->get(),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return [
                Limit::perMinute(5)->by($throttleKey),
                Limit::perMinute(30)->by('login-ip|'.$request->ip()),
            ];
        });

        RateLimiter::for('payout', function (Request $request) {
            return Limit::perMinute(5)->by('payout|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('feedback', function (Request $request) {
            return Limit::perMinutes(10, 10)->by('feedback|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('checkout', function (Request $request) {
            return Limit::perMinute(10)->by('checkout|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('product-images', function (Request $request) {
            return Limit::perMinute(120)->by('product-images|'.$request->ip());
        });

        RateLimiter::for('reviews', function (Request $request) {
            return Limit::perMinute(10)->by('reviews|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('seller-application', function (Request $request) {
            return Limit::perMinute(5)->by('seller-app|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('notifications-write', function (Request $request) {
            return Limit::perMinute(60)->by('notif-write|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('picket-create', function (Request $request) {
            return Limit::perMinute(10)->by('picket-create|'.$this->rateLimitSubject($request));
        });

        RateLimiter::for('register-lookup', function (Request $request) {
            return Limit::perMinute(15)->by('register-lookup|'.(string) $request->ip());
        });

        RateLimiter::for('search-suggestions', function (Request $request) {
            return Limit::perMinute(60)->by('search-suggestions|'.(string) $request->ip());
        });
    }

    private function rateLimitSubject(Request $request): string
    {
        $user = $request->user();

        return $user !== null ? (string) $user->id : (string) $request->ip();
    }
}
