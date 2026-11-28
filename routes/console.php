<?php

use App\Services\Proposta\TemporaryPdfStorageService;
use Illuminate\Support\Facades\Schedule;

// Modo demonstração (DEMO_MODE): nada de importar e-mails, consultar o Mercado Pago ou
// gerar alertas e lembretes sobre a base fictícia.
if (! config('demo.enabled')) {
    // withoutOverlapping: importação IMAP e sync com o Mercado Pago podem demorar mais que o
    // intervalo; duas execuções simultâneas processariam os mesmos e-mails/boletos.
    // Leitura das caixas IMAP só duas vezes ao dia, para poupar o servidor de e-mail.
    // Fatura que chegar fora desses horários entra na leitura seguinte.
    Schedule::command('concessionaire-bills:import')->twiceDaily(7, 13)->withoutOverlapping(60);

    Schedule::command('casaverde:generate-monthly-charges')->hourly()->withoutOverlapping(60);
    Schedule::command('casaverde:mark-overdue-charges')->everyTenMinutes()->withoutOverlapping(30);
    Schedule::command('casaverde:sync-payments')->everyFiveMinutes()->withoutOverlapping(30);
    // Antes dos lembretes das 08:00, para o lembrete do dia já refletir os boletos vencidos.
    Schedule::command('casaverde:expire-payment-slips')->dailyAt('06:00')->withoutOverlapping(60);
    Schedule::command('casaverde:send-charge-reminders')->dailyAt('08:00')->withoutOverlapping(60);
    Schedule::command('casaverde:scan-operational-health')->hourlyAt(30)->withoutOverlapping(60);

    Schedule::command('queue:prune-failed', ['--hours' => 24 * 30])->daily();

    // Madrugada: fora do horário de uso e antes da importação das 07h.
    Schedule::command('casaverde:backup-database')->dailyAt('02:30')->withoutOverlapping(120);
}

// Também na demonstração: os visitantes geram PDFs temporários ao abrir propostas.
Schedule::call(fn () => app(TemporaryPdfStorageService::class)->prune())
    ->daily()
    ->name('prune-temporary-pdfs');
