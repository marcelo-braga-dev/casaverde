<?php

namespace App\Http\Controllers\Admin\Fatura;

use App\Http\Controllers\Controller;
use App\Models\Importacao\ClientEmailImportSetting;
use App\Models\Importacao\ImportEmailAccount;
use App\Services\Config\SystemSettingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

// Configuração da importação de faturas por e-mail de um cliente, salva pela aba
// Integração da ficha do cliente (consultor.user.cliente.email-import-setting.store).
class ClientEmailImportSettingController extends Controller
{
    public function __construct(
        private readonly SystemSettingService $settings,
    ) {}

    public function store(Request $request)
    {
        $data = $request->validate([
            'client_profile_id' => ['required', 'integer', 'exists:client_profiles,id'],
            'import_email_account_id' => ['nullable', 'integer', 'exists:import_email_accounts,id'],
            'concessionaria_id' => ['nullable', 'integer', 'exists:concessionarias,id'],
            'pdf_password' => ['nullable', 'string', 'max:255'],
            'sender_filter' => ['nullable', 'string', 'max:255'],
            'subject_filter' => ['nullable', 'string', 'max:255'],
            'is_active' => ['required', 'boolean'],
        ]);

        $clientId = (int) $data['client_profile_id'];
        $accountId = $data['import_email_account_id'] ?? null;
        $emailAccount = $accountId ? ImportEmailAccount::find($accountId) : null;

        // A caixa de outro cliente não pode ser tomada: as faturas dele passariam a ser
        // importadas para este.
        if ($emailAccount && $emailAccount->client_profile_id && (int) $emailAccount->client_profile_id !== $clientId) {
            throw ValidationException::withMessages([
                'import_email_account_id' => 'Esta caixa de e-mail já está vinculada a outro cliente.',
            ]);
        }

        DB::transaction(function () use ($data, $clientId, $accountId, $emailAccount) {
            $existing = ClientEmailImportSetting::query()->where('client_profile_id', $clientId)->first();

            // Ao trocar de caixa, a anterior volta ao pool; antes ficava presa a este cliente.
            if ($existing?->import_email_account_id && (int) $existing->import_email_account_id !== (int) $accountId) {
                ImportEmailAccount::query()
                    ->whereKey($existing->import_email_account_id)
                    ->where('client_profile_id', $clientId)
                    ->update(['client_profile_id' => null, 'assigned_at' => null]);
            }

            if ($emailAccount && (int) $emailAccount->client_profile_id !== $clientId) {
                $emailAccount->update(['client_profile_id' => $clientId, 'assigned_at' => now()]);
            }

            $upsert = [
                'import_email_account_id' => $accountId,
                'concessionaria_id' => $data['concessionaria_id'] ?? null,
                'is_active' => (bool) $data['is_active'],
                'user_id' => auth()->id(),
                'imap_host' => $this->settings->get('imap_default_host', $existing?->imap_host ?? ''),
                'imap_port' => $this->settings->get('imap_default_port', 993),
                'imap_encryption' => $this->settings->get('imap_default_encryption', 'ssl'),
                // Colunas NOT NULL legadas: o valor usado de fato vem dos atributos effective_*
                // do model, que leem a conta do pool.
                'imap_email' => $emailAccount?->email ?? '',
                'imap_password' => $emailAccount?->imap_password ?? '',
                'sender_filter' => $data['sender_filter'] ?? null,
                'subject_filter' => $data['subject_filter'] ?? null,
            ];

            // Senha do PDF em branco mantém a atual (o campo nunca volta preenchido na tela).
            $pdfPassword = trim((string) ($data['pdf_password'] ?? ''));

            if ($pdfPassword !== '') {
                $upsert['pdf_password'] = $pdfPassword;
            }

            ClientEmailImportSetting::updateOrCreate(['client_profile_id' => $clientId], $upsert);
        });

        return back()->with('success', 'Configuração de importação salva com sucesso.');
    }
}
