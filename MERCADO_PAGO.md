# Integração Mercado Pago — Tutorial de configuração

Este guia explica onde conseguir as credenciais do Mercado Pago, como configurá-las na
plataforma e quais regras operacionais o sistema aplica aos pagamentos. A implementação
está em `app/Services/Pagamento/Providers/MercadoPago/` (provider) e
`app/Services/Pagamento/` (geração, cancelamento, sincronização e expiração). O Mercado
Pago é o **único** provider: a integração Cora foi removida em 2026-10-03.

---

## 1. Criar a aplicação no painel de desenvolvedores

1. Acesse https://www.mercadopago.com.br/developers/panel e faça login com a conta
   Mercado Pago da cooperativa (ou crie uma conta caso ainda não exista).
2. No menu lateral, vá em **Suas integrações** → **Criar aplicação**.
3. Dê um nome (ex.: o nome da plataforma) e selecione o produto **Pagamentos online**.
4. Confirme a criação. Você cairá na tela de detalhes da aplicação, onde ficam as chaves.

## 2. Pegar as credenciais (Public Key e Access Token)

Dentro da aplicação criada, vá na aba **Credenciais de teste** (URL no formato
`.../app/{app_id}/credentials/sandbox`) — é de lá que saem as credenciais para testar sem
mover dinheiro real.

| Campo no painel MP     | Onde entra no sistema                          |
|-------------------------|------------------------------------------------|
| **Public Key**          | `PaymentProviderAccount.client_id`             |
| **Access Token**        | `PaymentProviderAccount.client_secret`          |

> O Access Token é a única credencial que a API realmente usa para autenticar as chamadas
> (`MercadoPagoAuthService` simplesmente devolve esse valor como Bearer token — o Mercado
> Pago não usa OAuth client_credentials). O Public Key não é usado nas chamadas
> de backend feitas por este sistema, mas fica salvo para referência/futuro uso em
> componentes de checkout no frontend.

> **Atenção ao prefixo:** dependendo de quando sua aplicação foi criada, a credencial de
> teste pode vir no formato antigo `TEST-...` ou no formato novo `APP_USR-...` — o Mercado
> Pago migrou o modelo de sandbox para "usuários de teste", que têm token com a mesma cara
> de produção. **O prefixo não é confiável para saber se é teste ou produção.** O sinal
> real é a aba de onde você copiou (Credenciais de teste vs Credenciais de produção); se
> quiser confirmar por API, um `GET /users/me` com o token retorna um array `tags` contendo
> `"test_user"` quando é realmente uma credencial de sandbox.

## 3. Configurar o webhook (Notification URL + assinatura secreta)

1. Ainda na tela da aplicação, vá em **Webhooks** → **Configurar notificações**.
2. Em **URL de produção** (e/ou teste), informe:
   ```
   https://SEU-DOMINIO/webhooks/payments/mercado-pago
   ```
   Essa rota já existe no sistema (`routes/web.php`, `MercadoPagoWebhookController`).
3. Marque o evento **Order (Mercado Pago)** — o sistema usa a Orders API e só processa notificações de pedido (`type: order`). Não marque "Pagamentos" (`payment`): essas notificações trazem o id do pagamento, não o do pedido, e são ignoradas.
4. Salve. O Mercado Pago vai gerar uma **Chave secreta de assinatura** (assinatura webhook /
   `x-signature`). Copie esse valor: ele vai para `PaymentProviderAccount.webhook_secret`.
   - **Obrigatório em qualquer ambiente:** sem `webhook_secret` o
     `MercadoPagoWebhookSignatureValidator` recusa todas as notificações (401) — não há
     modo "sem assinatura". A varredura operacional abre alerta para conta sem secret.

### Testando o webhook localmente

O Mercado Pago precisa de uma URL pública para enviar as notificações. Em desenvolvimento
local, use um túnel (ex. `ngrok http 8000`) e cadastre a URL gerada
(`https://xxxx.ngrok.io/webhooks/payments/mercado-pago`) na tela de Webhooks em modo teste.

## 4. Preencher o `.env`

```env
MERCADOPAGO_ENVIRONMENT=sandbox
MERCADOPAGO_BASE_URL=https://api.mercadopago.com
MERCADOPAGO_PUBLIC_KEY=TEST-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
MERCADOPAGO_WEBHOOK_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

> `MERCADOPAGO_BASE_URL` é sempre `https://api.mercadopago.com`, tanto em sandbox quanto em
> produção — o que muda entre ambientes é qual Access Token você usa (`TEST-...` vs
> `APP_USR-...`), não a URL base.

Depois de preencher, rode o seeder para criar/atualizar o registro em
`payment_provider_accounts`:

```bash
php83 artisan db:seed --class=PaymentProviderAccountSeeder
```

Isso cria a conta com `provider=mercado_pago`, `is_active=true`, `is_default=true` — é essa
conta "padrão ativa" que o `PaymentProviderManager::defaultAccount('mercado_pago')` busca ao
gerar um pagamento.

Também dá para cadastrar/editar pela interface, em
**Financeiro → Contas de Pagamento** (`admin.financeiro.payment-provider-accounts.*`),
sem precisar mexer no `.env`/seeder — os mesmos campos (Public Key, Access Token, Webhook
Secret) aparecem no formulário.

## 5. Indo para produção

Quando for trocar de sandbox para produção:

1. Troque `MERCADOPAGO_ENVIRONMENT=production`.
2. Troque `MERCADOPAGO_PUBLIC_KEY` e `MERCADOPAGO_ACCESS_TOKEN` pelas credenciais da aba
   **Credenciais de produção** (prefixo `APP_USR-`).
3. Cadastre a URL de webhook de **produção** (não a de teste) apontando para o domínio real.
4. Gere a chave secreta de assinatura de produção e atualize `MERCADOPAGO_WEBHOOK_SECRET`.
   **Obrigatório:** sem `webhook_secret` na conta, o endpoint
   `/webhooks/payments/mercado-pago` recusa todas as notificações (401). Nesse caso a
   confirmação de pagamento depende só do sync automático (a cada 5 minutos nas primeiras
   24h do boleto/Pix, depois de hora em hora — a baixa pode atrasar até 1 hora).
5. Rode o seeder de novo (ou atualize pela tela de Contas de Pagamento).

## 6. Qual API o sistema usa (importante)

A integração usa a **Orders API** (`/v1/orders`), não a Payments API clássica
(`/v1/payments`). Isso não é escolha de design — é exigência do Mercado Pago: contas de
teste criadas a partir de 2025+ (as com tag `test_user`, ver seção 2) são **rejeitadas**
pela Payments API com `401 Unauthorized use of live credentials`, mesmo sendo credenciais
de sandbox legítimas. A Orders API é o único caminho documentado e funcional para testar
Pix/Boleto com esse tipo de credencial — confirmado empiricamente rodando os dois
endpoints lado a lado contra a mesma conta de teste.

Reflexos práticos disso:

- **E-mail do pagador em sandbox precisa terminar em `@testuser.com`** (ex.:
  `test_user_br@testuser.com`). Qualquer outro domínio faz o Mercado Pago rejeitar a
  criação da order em modo teste.
- **Pix**: usar `first_name: "APRO"` no pagador simula aprovação automática — a order
  nasce com `status: action_required` / `status_detail: waiting_transfer` e muda sozinha
  para `status: processed` / `status_detail: accredited` depois de alguns minutos.
- **Boleto exige endereço completo do pagador** (`zip_code`, `street_name`,
  `street_number`, `neighborhood`, `city`, `state`) — sem isso a Orders API recusa a
  criação com `required_properties`. O sistema busca esse endereço em
  `UserAddress` (via `ClientProfile.platform_user_id`) automaticamente; se o cliente não
  tiver endereço cadastrado, a geração do boleto falha com a mensagem de validação do
  próprio Mercado Pago.
- O documento oficial de teste do Mercado Pago também observa que o Boleto em sandbox só
  permite verificar se o fluxo de criação está correto — não é possível simular a
  liquidação/pagamento final do jeito que dá para simular o Pix.
- O ticket/boleto (`ticket_url`, `barcode_content`, `digitable_line`) pode não vir pronto
  na resposta de criação — ele é gerado de forma assíncrona; uma consulta (`sync`) alguns
  segundos depois já traz os campos preenchidos.

## 7. Testando o fluxo completo

> O pagamento **nunca é gerado automaticamente** (decisão de negócio): é sempre o
> consultor/admin que clica em gerar na tela da cobrança. A varredura operacional avisa o
> consultor sobre cobranças que vencem em 5 dias sem boleto/Pix.

1. Abra uma cobrança (`CustomerCharge`) com status `open`, `waiting_payment` ou `overdue`.
2. Clique em **Gerar pagamento** → **Mercado Pago — Pix** (ou **Boleto**).
3. Isso chama `POST /v1/orders` com `transactions.payments[0].payment_method.id = pix`
   (ou `bolbradesco`). O Mercado Pago não permite gerar boleto **e** Pix na mesma order —
   por isso são duas opções separadas no menu.
4. Para simular em sandbox, use um pagador de teste (e-mail `@testuser.com`,
   `first_name: APRO` para aprovação automática de Pix) — ver seção 6.
5. Confirmação de pagamento chega por dois caminhos:
   - **Webhook**: o Mercado Pago envia o evento (`type: order`, `data.id` = id da order)
     assim que o status muda; o sistema então consulta `GET /v1/orders/{id}` para
     confirmar o status real antes de marcar como pago (o payload do webhook não traz o
     status, só o id da order).
   - **Sincronização manual**: botão **Sincronizar** na tela do pagamento
     (`admin.financeiro.pagamentos.sync`), que chama a mesma consulta sob demanda.
6. Acompanhe os eventos recebidos em **Financeiro → Webhooks de Pagamento** (só admin;
   permite reprocessar um evento). O webhook grava o evento (dedup por `event_id`) e o
   processa na fila (`ProcessPaymentWebhookJob`) — sem worker ativo, os eventos ficam em
   `received`.
7. Ao gerar o pagamento, o cliente recebe o e-mail `ChargePaymentMail` (pela fila, para o
   e-mail real de contato, nunca o sintético `@casaverde.local`) e passa a ver Pix copia e
   cola, linha digitável e PDF no portal (**Cobranças → detalhe**). Três dias antes do
   vencimento, se o boleto ainda estiver pagável, recebe o lembrete por e-mail.

## 8. Regras operacionais (produção)

- **Vencimento do boleto/Pix:** o vencimento da cobrança é enviado em
  `transactions.payments[].expiration_time` (duração ISO 8601, de 1 a 30 dias; cobrança já
  vencida recebe 3 dias). Sem isso o Mercado Pago aplica o padrão (boleto: 3 dias úteis;
  Pix: 24h). O MP joga datas de fim de semana para o próximo dia útil e não devolve a data
  na resposta, então o sistema grava em `payment_slips.due_date` a data **lida do código de
  barras** (`App\Support\BoletoDueDate`) — é a que o banco aceita e a que sai no PDF.
- **Boleto vencido:** pagamento após o vencimento é devolvido pelo MP ao pagador. A rotina
  `casaverde:expire-payment-slips` (diária, 06:00) marca o slip como `expired`, alerta o
  consultor ("gere um novo boleto e envie ao cliente", renovado a cada 5 dias) e bloqueia o
  PDF. O pedido **não** é cancelado no MP: um boleto pago no último dia pode levar até 3
  dias úteis para compensar. O slip vencido segue sincronizado por 10 dias; se o pagamento
  cair, a cobrança é baixada e o boleto substituto é cancelado automaticamente.
- **Mudança de vencimento ou valor da cobrança:** o boleto ativo é cancelado no MP e
  reemitido com os dados novos. Cancelar ou baixar manualmente a cobrança também cancela o
  boleto no MP (se o MP recusar porque já foi pago, o pagamento é registrado).
- **Estorno:** status `refunded` no MP vira `refunded` no slip; a cobrança continua paga e
  o caso fica no histórico para revisão humana.
- **Idempotência:** cada tentativa usa `X-Idempotency-Key = charge-{id}-{método}-{n}`; um
  timeout não registra tentativa, então tentar de novo reaproveita o mesmo pedido.
- **Falhas viram alertas** (`PaymentAlertService`): recusa ao gerar (alerta ao consultor),
  credencial recusada (401/403, crítico), pagamento que não sincroniza há 2h, webhook que
  falha, conta Mercado Pago ausente e conta sem `webhook_secret`. Os alertas se resolvem
  sozinhos quando a operação volta a funcionar.
- **Status do slip** (`PaymentSlipStatus`): `pending`, `generated`, `paid`, `cancelled`,
  `expired`, `failed`, `refunded`.
- **Credenciais:** `client_secret` (Access Token) e `webhook_secret` ficam criptografados e
  nunca são enviados ao navegador; só admin acessa **Contas de Pagamento**.

