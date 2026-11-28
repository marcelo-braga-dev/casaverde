<?php

namespace App\Services\Alert;

use App\Enums\Alert\OperationalAlertStatus;
use App\Models\Alert\OperationalAlert;
use Illuminate\Console\Events\ScheduledTaskFailed;
use Illuminate\Console\Events\ScheduledTaskFinished;
use Illuminate\Console\Scheduling\Event as ScheduledEvent;
use Illuminate\Queue\Events\JobFailed;
use Throwable;

/**
 * Falhas de infraestrutura que param rotinas sem ninguém perceber: job que esgotou as
 * tentativas na fila e tarefa agendada que terminou com erro.
 */
class SystemFailureAlertService
{
    public const QUEUE_JOB_FAILED = 'queue_job_failed';

    public const SCHEDULED_TASK_FAILED = 'scheduled_task_failed';

    public const UNHANDLED_EXCEPTION = 'unhandled_exception';

    private static bool $reporting = false;

    public function __construct(
        private readonly OperationalAlertNotifier $notifier,
    ) {}

    public function jobFailed(JobFailed $event): void
    {
        $name = $event->job->resolveName();

        $this->notifier->raise(
            OperationalAlertNotifier::MODULE_SISTEMA,
            self::QUEUE_JOB_FAILED,
            'error',
            'Tarefa em segundo plano falhou',
            sprintf('%s esgotou as tentativas: %s. Confira a tabela failed_jobs e reprocesse com "php artisan queue:retry".', class_basename($name), $event->exception->getMessage()),
            context: ['payload' => ['job' => $name, 'error' => $event->exception->getMessage(), 'failed_at' => now()->toDateTimeString()]],
        );
    }

    public function scheduledTaskFailed(ScheduledTaskFailed $event): void
    {
        $command = $this->commandName($event->task);

        $this->notifier->raise(
            OperationalAlertNotifier::MODULE_SISTEMA,
            self::SCHEDULED_TASK_FAILED,
            'critical',
            'Rotina agendada falhou',
            sprintf('A rotina "%s" terminou com erro: %s. Enquanto não for corrigida, o que ela automatiza (importação, sincronização de pagamentos, vencimentos, lembretes) fica parado.', $command, $event->exception->getMessage()),
            context: ['payload' => ['command' => $command, 'error' => $event->exception->getMessage(), 'failed_at' => now()->toDateTimeString()]],
        );
    }

    // O alerta é um só para todas as rotinas: só resolve quando a rotina que falhou volta a rodar.
    public function scheduledTaskFinished(ScheduledTaskFinished $event): void
    {
        if ((int) $event->task->exitCode !== 0) {
            return;
        }

        OperationalAlert::query()
            ->where('module', OperationalAlertNotifier::MODULE_SISTEMA)
            ->where('type', self::SCHEDULED_TASK_FAILED)
            ->whereIn('status', [OperationalAlertStatus::Open->value, OperationalAlertStatus::InProgress->value])
            ->where('payload->command', $this->commandName($event->task))
            ->update([
                'status' => OperationalAlertStatus::Resolved->value,
                'resolved_at' => now(),
                'resolution_notes' => 'Resolvido automaticamente: a rotina voltou a rodar sem erro.',
            ]);
    }

    /**
     * Erro não tratado (tela com erro 500, job ou comando que estourou): antes só ia para o
     * log, que ninguém lê. Vira um alerta por origem (classe + arquivo + linha), com a contagem
     * de ocorrências; ignorar o alerta silencia aquela origem.
     */
    public function unhandledException(Throwable $e): void
    {
        // Se gravar o alerta também falhar (banco fora do ar), o report() do notifier volta
        // para cá: a trava impede o laço.
        if (self::$reporting) {
            return;
        }

        self::$reporting = true;

        try {
            $origin = str_replace(base_path().DIRECTORY_SEPARATOR, '', $e->getFile()).':'.$e->getLine();
            $type = self::UNHANDLED_EXCEPTION.':'.substr(md5($e::class.'|'.$origin), 0, 12);

            $previous = OperationalAlert::query()
                ->where('module', OperationalAlertNotifier::MODULE_SISTEMA)
                ->where('type', $type)
                ->whereIn('status', [OperationalAlertStatus::Open->value, OperationalAlertStatus::InProgress->value])
                ->value('payload');

            $count = (int) ($previous['count'] ?? 0) + 1;
            $request = app()->runningInConsole() ? null : request();

            $this->notifier->raise(
                OperationalAlertNotifier::MODULE_SISTEMA,
                $type,
                $count >= 5 ? 'critical' : 'error',
                'Erro no sistema: '.class_basename($e),
                sprintf(
                    '%s (em %s)%s. Ocorreu %d vez(es) desde o último aviso. Detalhes completos no log (storage/logs).',
                    mb_strimwidth($e->getMessage() ?: 'sem mensagem', 0, 300, '…'),
                    $origin,
                    $request ? ' ao abrir '.$request->method().' /'.ltrim($request->path(), '/') : '',
                    $count,
                ),
                context: ['payload' => [
                    'exception' => $e::class,
                    'origin' => $origin,
                    'count' => $count,
                    'url' => $request?->fullUrl(),
                    'user_id' => $request?->user()?->id,
                    'last_seen_at' => now()->toDateTimeString(),
                ]],
                respectIgnored: true,
            );
        } catch (Throwable) {
            // Nunca deixar o aviso de erro derrubar a resposta.
        } finally {
            self::$reporting = false;
        }
    }

    private function commandName(ScheduledEvent $task): string
    {
        $command = $task->command ?? $task->description ?? 'tarefa agendada';

        return trim(preg_replace("/^.*artisan'?\s*/", '', (string) $command));
    }
}
