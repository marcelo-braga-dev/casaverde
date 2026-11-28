<?php

use App\Models\Alert\OperationalAlert;
use App\Services\Alert\SystemFailureAlertService;

describe('Erros não tratados viram alerta', function () {

    it('raises one alert per origin and counts the occurrences', function () {
        $service = app(SystemFailureAlertService::class);
        $make = fn () => new RuntimeException('Falha ao calcular o rateio');

        $first = $make();
        $service->unhandledException($first);
        $service->unhandledException($first);
        $service->unhandledException(new LogicException('Outro erro'));

        $alerts = OperationalAlert::query()->where('type', 'like', SystemFailureAlertService::UNHANDLED_EXCEPTION.':%')->get();
        $rateio = $alerts->first(fn ($alert) => $alert->payload['exception'] === RuntimeException::class);

        expect($alerts)->toHaveCount(2)
            ->and($rateio->module)->toBe('sistema')
            ->and($rateio->payload['count'])->toBe(2)
            ->and($rateio->message)->toContain('Falha ao calcular o rateio')
            ->and($rateio->message)->toContain('UnhandledExceptionAlertTest.php');
    });

    it('turns critical after repeated occurrences and stays silent once ignored', function () {
        $service = app(SystemFailureAlertService::class);
        $error = new RuntimeException('Instável');

        foreach (range(1, 5) as $i) {
            $service->unhandledException($error);
        }

        $alert = OperationalAlert::query()->where('type', 'like', SystemFailureAlertService::UNHANDLED_EXCEPTION.':%')->sole();
        expect($alert->severity->value ?? $alert->severity)->toBe('critical');

        $alert->update(['status' => 'ignored']);
        $service->unhandledException($error);

        expect($alert->refresh()->status->value ?? $alert->status)->toBe('ignored');
    });
});
