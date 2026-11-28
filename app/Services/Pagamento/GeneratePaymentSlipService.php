<?php

namespace App\Services\Pagamento;

use App\DTOs\Payments\CreatePaymentDTO;
use App\DTOs\Payments\PaymentCustomerDTO;
use App\Exceptions\Payments\PaymentProviderException;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Cobranca\CustomerChargeHistory;
use App\Models\Endereco\Address;
use App\Models\Pagamento\PaymentSlip;
use App\Models\Users\UserAddress;
use App\Services\Cliente\ClientChargeNotificationService;
use App\Services\Cliente\ClientContactEmailResolver;
use App\Services\Config\SystemSettingService;
use App\Support\DocumentValidator;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use InvalidArgumentException;
use RuntimeException;

class GeneratePaymentSlipService
{
    public function __construct(
        private readonly PaymentProviderManager $providerManager,
        private readonly PaymentSlipExpiredAlertService $expiredAlertService,
        private readonly PaymentAlertService $paymentAlerts,
        private readonly ClientContactEmailResolver $emailResolver,
        private readonly ClientChargeNotificationService $clientNotifications,
        private readonly SystemSettingService $settings,
    ) {}

    public function handle(CustomerCharge $charge, string $provider = 'mercado_pago', string $paymentMethod = 'pix'): PaymentSlip
    {
        // Dois cliques simultâneos passavam juntos pela checagem de slip ativo abaixo e
        // emitiam dois boletos para a mesma cobrança.
        $lock = Cache::lock('payment-slip:charge:'.$charge->id, 120);

        if (! $lock->get()) {
            throw new InvalidArgumentException('Já existe uma geração de pagamento em andamento para esta cobrança. Aguarde alguns segundos.');
        }

        try {
            return $this->generate($charge, $provider, $paymentMethod);
        } finally {
            $lock->release();
        }
    }

    private function generate(CustomerCharge $charge, string $provider, string $paymentMethod): PaymentSlip
    {
        // "overdue" incluído: cobrança atrasada com boleto vencido precisa de um novo boleto.
        if (! $charge->canReceivePayment()) {
            throw new InvalidArgumentException('A cobrança precisa estar aberta ou atrasada para gerar pagamento.');
        }

        if ((float) $charge->final_amount <= 0) {
            throw new InvalidArgumentException('A cobrança está com valor zerado: não há o que cobrar.');
        }

        $existingSlip = PaymentSlip::query()
            ->where('customer_charge_id', $charge->id)
            ->active()
            ->first();

        if ($existingSlip) {
            throw new InvalidArgumentException('Já existe um pagamento ativo para esta cobrança.');
        }

        $charge->loadMissing([
            'clientProfile.contacts',
            'clientProfile.proposals.address',
            'platformUser',
            'bill.consumerUnit.address',
        ]);

        $account = $this->providerManager->defaultAccount($provider);
        $providerInstance = $this->providerManager->make($provider, $account);

        $address = $this->resolveAddress($charge);

        // A Orders API do Mercado Pago exige payer.address para boleto (ticket); sem
        // isso o provider rejeita com "missing properties: address" e a tentativa fica
        // registrada como falha sem dar nenhuma pista acionável para o admin. Bloqueamos
        // antes de gastar uma chamada ao provider.
        if ($provider === 'mercado_pago' && $paymentMethod === 'boleto' && ! $address) {
            throw new InvalidArgumentException('Não é possível gerar boleto via Mercado Pago: o cliente não possui endereço cadastrado (nem no portal, nem na unidade consumidora, nem na proposta comercial).');
        }

        // cpf vazio ("") não pode mascarar o cnpj de clientes PJ.
        $document = $charge->clientProfile?->cpf ?: $charge->clientProfile?->cnpj ?: null;

        // O Mercado Pago responde a CPF/CNPJ com dígito verificador errado com um genérico
        // "processing_error" (HTTP 402), sem indicar o campo — o admin não tem como agir.
        if ($document && ! DocumentValidator::isValid($document)) {
            throw new InvalidArgumentException('Não é possível gerar o pagamento: o CPF/CNPJ cadastrado para o cliente é inválido. Corrija o cadastro do cliente e tente novamente.');
        }

        $customer = new PaymentCustomerDTO(
            name: $charge->clientProfile?->display_name
            ?? $charge->clientProfile?->nome
            ?? $charge->clientProfile?->razao_social
            ?? 'Cliente',
            email: $this->emailResolver->forCharge($charge),
            document: $document,
            phone: $charge->clientProfile?->contacts?->celular ?? $charge->clientProfile?->contacts?->telefone ?? null,
            address: $address,
        );

        $dto = new CreatePaymentDTO(
            externalId: 'charge-'.$charge->id,
            amount: (float) $charge->final_amount,
            dueDate: $charge->due_date?->format('Y-m-d'),
            description: 'Cobrança '.$this->settings->brandName().' '.($charge->reference_label ?? '#'.$charge->id),
            paymentMethod: $paymentMethod,
            customer: $customer,
            metadata: [
                'customer_charge_id' => $charge->id,
                'client_profile_id' => $charge->client_profile_id,
                'reference_label' => $charge->reference_label,
            ],
            // Cada slip registrado (pago, cancelado ou falho) avança a tentativa; um timeout
            // não registra slip, então a retentativa reusa a chave e recebe o mesmo pedido.
            idempotencyKey: sprintf(
                'charge-%d-%s-%d',
                $charge->id,
                $paymentMethod,
                PaymentSlip::query()->where('customer_charge_id', $charge->id)->count() + 1,
            ),
        );

        $requestPayload = [
            'external_id' => $dto->externalId,
            'amount' => $dto->amount,
            'due_date' => $dto->dueDate,
            'payment_method' => $dto->paymentMethod,
            'customer' => [
                'name' => $dto->customer->name,
                'email' => $dto->customer->email,
                'document' => $dto->customer->document,
                'phone' => $dto->customer->phone,
                'address' => $dto->customer->address,
            ],
            'metadata' => $dto->metadata,
        ];

        try {
            $response = $providerInstance->createPayment($dto);
        } catch (ConnectionException) {
            // O pedido pode ter sido criado no provider mesmo sem resposta: não registra
            // tentativa falha, para a próxima tentativa reusar a chave de idempotência.
            throw new RuntimeException('O provedor de pagamento não respondeu a tempo. Tente novamente em instantes — a nova tentativa não gera um pagamento duplicado.');
        } catch (PaymentProviderException $e) {
            // Persiste a tentativa falha para dar visibilidade histórica (tela de
            // Pagamentos) mesmo quando o provider rejeita a cobrança; a mensagem
            // real do provider fica só no registro, nunca é repassada ao usuário.
            PaymentSlip::create([
                'customer_charge_id' => $charge->id,
                'payment_provider_account_id' => $account->id,
                'provider' => $provider,
                'provider_status' => 'failed',
                'payment_method' => $paymentMethod,
                'status' => 'failed',
                'amount' => $charge->final_amount,
                'due_date' => $charge->due_date,
                'request_payload' => $requestPayload,
                'response_payload' => $e->responsePayload,
                'error_message' => $e->getMessage(),
                'generated_at' => now(),
            ]);

            $this->paymentAlerts->generationFailed($charge, $e, $account);

            throw $e;
        }

        $slip = PaymentSlip::create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => $account->id,
            'provider' => $response->provider,
            'provider_payment_id' => $response->providerPaymentId,
            'provider_status' => $response->providerStatus,
            'payment_method' => $paymentMethod,
            'status' => $response->status,
            'amount' => $charge->final_amount,
            'due_date' => $response->dueDate ?? $charge->due_date,
            'barcode' => $response->barcode,
            'digitable_line' => $response->digitableLine,
            'pix_qr_code' => $response->pixQrCode,
            'pix_copy_paste' => $response->pixCopyPaste,
            'checkout_url' => $response->checkoutUrl,
            'pdf_url' => $response->pdfUrl,
            'request_payload' => $requestPayload,
            'response_payload' => $response->rawPayload,
            'generated_at' => now(),
        ]);

        CustomerChargeHistory::log(
            $charge,
            'payment_generated',
            sprintf(
                '%s #%d gerado: R$ %s, vencimento %s.',
                $paymentMethod === 'boleto' ? 'Boleto' : 'Pix',
                $slip->id,
                number_format((float) $slip->amount, 2, ',', '.'),
                $slip->due_date?->format('d/m/Y') ?? '—',
            ),
        );

        $this->expiredAlertService->resolveFor($charge, "Novo boleto/Pix #{$slip->id} emitido.");
        $this->paymentAlerts->generationOk($charge, $account);
        $this->clientNotifications->paymentAvailable($slip);

        return $slip;
    }

    // Público: o painel da cobrança usa para avisar, antes de tentar, se o boleto é possível.
    public function resolveAddress(CustomerCharge $charge): ?array
    {
        $userId = $charge->clientProfile?->platform_user_id;

        if ($userId) {
            $address = UserAddress::query()->where('user_id', $userId)->first();

            if ($address && $address->cep) {
                return $this->mapAddress($address);
            }
        }

        $unitAddress = $charge->bill?->consumerUnit?->address;

        if ($unitAddress && $unitAddress->cep) {
            return $this->mapAddress($unitAddress);
        }

        $proposalAddress = $charge->clientProfile?->proposals
            ->sortByDesc('id')
            ->pluck('address')
            ->first(fn (?Address $address) => $address && $address->cep);

        if ($proposalAddress) {
            return $this->mapAddress($proposalAddress);
        }

        return null;
    }

    private function mapAddress(UserAddress|Address $address): array
    {
        return [
            'zip_code' => $address->cep,
            'street_name' => $address->rua,
            'street_number' => $address->numero ?: 'S/N',
            'neighborhood' => $address->bairro,
            'city' => $address->cidade,
            'state' => $address->estado,
        ];
    }
}
