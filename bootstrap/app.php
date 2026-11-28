<?php

use App\Http\Middleware\DemoMode;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RedirectUserByRole;
use App\Http\Middleware\SecurityHeaders;
use App\Services\Alert\SystemFailureAlertService;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {

        $middleware->web(append: [
            HandleInertiaRequests::class,
            SecurityHeaders::class,
            DemoMode::class,
        ]);

        // O Roundcube precisa receber seu próprio ID de sessão e o token de
        // "session auth" sem alterações; se o Laravel criptografar esses
        // cookies, o Roundcube não consegue validar a sessão e exibe
        // "sessão inválida ou expirada" mesmo com o sessid correto.
        $middleware->encryptCookies(except: [
            'roundcube_sessid',
            'roundcube_sessauth',
        ]);

        // Webhooks de pagamento são chamados pelo provider (Cora, Mercado Pago), que não
        // tem sessão/token CSRF do Laravel — sem essa exclusão, toda notificação de
        // pagamento externa recebe 419 e o sistema nunca fica sabendo do pagamento.
        $middleware->validateCsrfTokens(except: [
            'webhooks/payments/*',
        ]);

        // Atrás do Cloudflare + nginx: sem isso o Laravel vê HTTP (sem HSTS, cookies
        // não-secure) e o IP do proxy no lugar do usuário (limite de login, logs).
        $middleware->trustProxies(at: '*');

        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'redirect.role' => RedirectUserByRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Erros não tratados viram alerta operacional (sino do admin), além do log. Exceções
        // esperadas (validação, 403/404, sessão expirada) o Laravel já não reporta.
        $exceptions->report(function (Throwable $e) {
            if (! app()->runningUnitTests()) {
                app(SystemFailureAlertService::class)->unhandledException($e);
            }
        });
    })
    ->create();
