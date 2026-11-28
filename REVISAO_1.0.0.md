# Revisão pré-lançamento 1.0.0

> Feita em 2026-11-28 sobre `main` (`6fa1ed6`); correções no commit `47faea8`.
> Destinado a: equipe de desenvolvimento e operação (ou agente com acesso ao repositório).
> Ao concluir um item pendente, marque o checkbox e anote a data/commit. Ao corrigir código, seguir as convenções de `CLAUDE.md`.

## Resumo

Revisão de todas as funcionalidades e relacionamentos (fluxo financeiro, importação de faturas, ciclo do cliente, usinas, autorização, automações). Os bugs encontrados foram corrigidos com testes de regressão: a suíte passou de 665 para **681 testes**, todos verdes, Pint e build do frontend passando. Migrations e build já aplicados na demonstração; **a produção ainda não recebeu nada** (ver [Deploy](#deploy-em-produção)).

O que resta abaixo: **uma decisão de negócio** e **recomendações** que não foram aplicadas por exigirem decisão, medição ou mudança ampla.

---

## 1. Corrigido nesta revisão (`47faea8`)

### Faturas e cobranças

| Problema | Efeito | Correção |
|----------|--------|----------|
| Reenvio por e-mail (ou segunda via) de fatura já aprovada sobrescrevia a fatura | Voltava para "em revisão" e divergia da cobrança já emitida | Reenvio de fatura aprovada é ignorado (`skipped`) — `ImportAutomaticConcessionaireBillService` |
| Excluir fatura apagava cobrança e boleto só no banco (cascade) | Boleto/Pix seguia pagável no Mercado Pago; dinheiro entraria sem registro | Cancela no Mercado Pago antes; recusa se o provider não cancelar ou se houver cobrança paga — `DeleteConcessionaireBillService` |
| Dois cliques em "Aprovar" (ou aprovação + rotina horária) | Duas cobranças para a mesma fatura | Trava da fatura (`lockForUpdate`) — `GenerateCustomerChargeFromBillService` |
| Editar fatura que já tinha cobrança | Fatura e cobrança divergentes | Edição recusada enquanto houver cobrança não cancelada; tela mostra "Ver cobrança #" — `ReviewConcessionaireBillService` |
| Upload manual duplicado | Erro SQL cru na tela e PDF órfão no disco | Mensagem clara e PDF removido — `StoreParsedConcessionaireBillService` |
| Ajuste de valor em cobrança paga/cancelada; desconto zerando cobrança aberta | Valor de cobrança encerrada alterado; boleto impossível de emitir | Recusado — `AddCustomerChargeAdjustmentService` |
| Ajustes, emissão e cancelamento de Pix/boleto fora do histórico | Trilha de auditoria incompleta | Registrados em `CustomerChargeHistory` |
| Pix/boleto de cobrança com valor zerado | Erro genérico do Mercado Pago | Recusado antes da chamada — `GeneratePaymentSlipService` |
| Jobs recorrentes redespachados sem deduplicação | Fila acumulava com o worker atrasado (e consultas repetidas ao MP) | `ShouldBeUnique` em `GenerateChargeFromApprovedBillJob`, `SyncPaymentStatusJob`, `MarkChargeAsOverdueJob` |

### Cliente, proposta e contrato

| Problema | Efeito | Correção |
|----------|--------|----------|
| Cliente novo da proposta nascia sem consultor | Sumia da carteira de quem emitiu | Nasce na carteira de quem emitiu, com contato — `CreateCommercialProposalService` |
| Proposta não deduplicava por CPF/CNPJ e descartava e-mail/telefone | Clientes duplicados, sem contato | Usa `CreateOrFindClientProfileService`; CPF/CNPJ inválido barrado |
| `client_profile_id` da proposta sem checagem de carteira | Consultor emitia proposta para cliente de outro | Recusado |
| Editar contrato de cliente ativo | Status regredia para "contrato emitido" | Contrato só avança no funil — `IssueClientContractService` |
| Convite de acesso para cliente com contrato | Sempre recusado ("já possui acesso"): o contrato já cria o usuário | Convite assume o usuário existente — `ActivateClientAccountService` |
| `StatusUser` valia `'ativo'`/`'bloqueado'` | Usuários do contrato com status "Desconhecido"; bloqueio pela constante não funcionaria | `'1'`/`'0'` + migration `2026_11_28_100000` normaliza os dados |
| Portal do cliente mostrava rascunhos | Cliente via cobranças em conferência, até zeradas | `CustomerCharge::scopeVisivelAoCliente` |
| Excluir cliente com cobrança em andamento / produtor com usinas | Cobranças e usinas órfãs, boleto ainda pagável | Recusado — `DeleteClientProfileService`, `DeleteProducerProfileService` |

### Usinas

| Problema | Efeito | Correção |
|----------|--------|----------|
| Vínculo cliente↔usina não gravava energia alocada nem recalculava a usina | Ocupação nos quadros sempre zerada | `allocated_energy_kwh` = consumo previsto × %; recálculo ao vincular, encerrar e mudar o consumo da UC; backfill na migration `2026_11_28_110000` |
| Vínculo aceitava UC de outro cliente | Dados cruzados entre clientes | Validação da UC pelo cliente da rota |

### Segurança

| Problema | Correção |
|----------|----------|
| Qualquer consultor cancelava qualquer chamado de suporte | Só quem abriu ou quem atende |
| Prioridade/categoria/status de chamado sem validação | Valor inválido quebrava a listagem (500) para todos — validados pelo enum |
| Usuário bloqueado ainda acessava perfil e suporte | Rotas passam pelo middleware `role:`, que desloga o bloqueado |
| Configuração de importação tomava a caixa IMAP de outro cliente e não liberava a anterior | Recusado; a anterior volta ao pool |

### Limpeza

- Removidos: convite de produtor (sem tela, campos inexistentes), métodos sem tela de `fatura-import-settings`, `SyncClientUsinaLinkService` (só usado em testes).
- Teste desatualizado da Central do WhatsApp corrigido (já falhava antes).
- Pint aplicado (dois arquivos deixariam o CI vermelho).

---

## 2. Decisão de negócio pendente

### D1. Cobrança cancelada é recriada automaticamente

- [x] Resolvido em 2026-11-28 com a opção (b), em três modos. Ao cancelar uma cobrança, o popup (quadro) e o diálogo (detalhe) perguntam o que fazer com a fatura (`ChargeCancelMode`):
  - **Cancelar e gerar nova cobrança agora** (`reissue`) — gera outra na hora com os dados atuais da fatura.
  - **Cancelar para corrigir a fatura** (`correct_bill`, padrão) — a fatura fica liberada para edição; depois, "Gerar cobrança" na fatura.
  - **Cancelar definitivamente** (`waive`) — a fatura vai para a coluna "Não cobrar" do quadro de faturas e sai das pendências; gerar a cobrança depois pela fatura desfaz a marcação.
  - A rotina horária não recria mais cobrança cancelada; só gera para fatura aprovada que nunca teve cobrança.
- **Hoje:** cancelada a cobrança de uma fatura aprovada, `casaverde:generate-monthly-charges` (horária) gera outra em até 1 hora. É intencional (`tests/Feature/Services/Automation/ChargeAutomationServiceTest.php`) e sustenta o fluxo "cancelar → corrigir fatura → nova cobrança".
- **Problema:** não existe como simplesmente **não cobrar** uma fatura aprovada, a não ser excluí-la.
- **Opções:** (a) manter; (b) separar em duas ações — "Cancelar e reemitir" e "Cancelar definitivamente" (marca a fatura para a rotina pular); (c) desligar a reemissão automática e deixar só o botão "Gerar cobrança".
- **Recomendação:** (b).

---

## 3. Recomendações não aplicadas

### 🟠 Alta — antes ou logo após o lançamento

#### R1. Sincronização com o Mercado Pago não escala
- [x] Resolvido em 2026-11-28 — `payment_slips.last_synced_at`; slip das últimas 24h a cada rodada, depois de hora em hora, vencido a cada 6h. A varredura de saúde usa a mesma coluna. Com 500 slips antigos ativos: de ~144 mil para ~12 mil consultas/dia.
- **Evidência:** `PaymentAutomationService::syncPendingPayments()` consulta **todos** os Pix/boletos ativos a cada 5 minutos (`routes/console.php`). Com 500 ativos são ~144 mil chamadas/dia; o MP responde 429.
- **Ação:** confiar no webhook como caminho principal e espaçar o sync pela idade/última sincronização (ex.: a cada 5 min na primeira hora, horário até o vencimento, diário depois). Guardar `last_synced_at` em `payment_slips`.

#### R2. Backup do banco
- [x] Rotina criada em 2026-11-28 — `casaverde:backup-database` às 02:30 (`mysqldump` compactado, retenção de 14 dias, alerta crítico se falhar).
- [ ] **Pendente na operação:** configurar um disco externo (`BACKUP_REMOTE_DISK`; S3/Backblaze exigem `composer require league/flysystem-aws-s3-v3`, SFTP exige `league/flysystem-sftp-v3`) — até lá, um alerta de aviso lembra que as cópias estão só no servidor. Guardar o `APP_KEY` no cofre de senhas, incluir os PDFs de `storage/app` no backup de arquivos do servidor e testar uma restauração.
- Único risco de perda irreversível. Dump diário fora do servidor, com teste de restauração.

#### R3. Erros de produção invisíveis
- [x] Resolvido em 2026-11-28 — todo erro não tratado vira alerta no sino do admin (um por origem, com contagem e URL), além do log. Opcional no futuro: Sentry/Flare para stack trace completo e agrupamento entre servidores.
- `bootstrap/app.php` não tem nenhum tratamento em `withExceptions`. Ligar um serviço de captura (Sentry, Flare ou similar) ou ao menos alerta por e-mail para exceções não tratadas.

### 🟡 Média — qualidade e desempenho

#### R4. Carga automática global no `User`
- [ ] Pendente
- **Evidência:** `app/Models/Users/User.php` — `protected $with = ['userData', 'consultor']`. Toda carga de usuário faz 2+ consultas extras, recursivas pela cadeia de consultores (o `consultor` também carrega os dele).
- **Ação:** remover o `$with` e acrescentar `->with()` onde a tela usa esses dados. Fazer com a suíte rodando, tela a tela.

#### R5. Deduplicação do webhook pelo ID da notificação
- [ ] Verificar
- **Evidência:** `MercadoPagoWebhookController` deduplica por `event_id` = `payload.id`. Se o MP reaproveitar esse id entre ações do mesmo pedido, a segunda notificação é ignorada — o sync recupera, mas com até 5 min de atraso.
- **Ação:** conferir no painel do MP o formato real e, se preciso, compor a chave com `action` + `data.id`.

#### R6. Marca fixa em dados
- [ ] Pendente
- `IssueClientContractService` cria usuário com e-mail sintético `cliente-{id}@casaverde.local`; `ClientContactEmailResolver` filtra por esse domínio. Não é texto visível, mas aparece na tela de acesso do cliente. Trocar por um domínio neutro (ex.: `@sem-email.invalid`) com migration que converta os existentes e ajuste do resolver.

#### R7. Códigos de status de usuário legados
- [ ] Pendente
- `User::getStatusNomeAttribute()` ainda reconhece `'novo'`, `'documentacao-aprovada'` e `'assinar_contrato'`, do cadastro antigo. Confirmar no banco de produção se existem e, se não, remover.

#### R8. Badge de faturas para consultor
- [ ] Pendente
- `HandleInertiaRequests::resolveNavBadges()` calcula `pendingReviewBills` também para consultor, que não acessa mais faturas. Retornar só para admin (uma consulta a menos por página).

#### R9. Bundle do frontend
- [ ] Pendente
- O build avisa chunks acima de 500 KB. Separar bibliotecas pesadas (`@react-pdf/renderer`, `recharts`/`chart.js`) com `manualChunks` ou import dinâmico nas telas que as usam.

### 🔵 Baixa — dívida técnica (já listada no `CLAUDE.md`)

- [ ] Arquivos grandes: `Admin/Cobranca/Show/Page.jsx`, `Admin/Integracao/Page.jsx` (>1000 linhas); `ClientReportService`, `ImportAutomaticConcessionaireBillService`, `ClientProposalController`, `ScanUsinaOperationalAlertsService`, `OperationalHealthScanService`, `ClienteEconomiaRelatorioService`, `ExecutiveCockpitService` (>200 linhas).
- [ ] `new XService` em vez de injeção (ex.: `Admin/Config/ConfigController.php`); `app()` dentro de services (`CreateOrFindClientProfileService`).
- [ ] Models legados na raiz (`BaseModel`, `Concessionarias`, `Config`) e wrappers `Produtor`/`Vendedor`.
- [ ] Status de slip/cobrança como strings soltas em `app/Services/Pagamento/**`.
- [ ] Sem testes de geração de PDF (dompdf/snappy).

---

## Deploy em produção

A produção (`/www/wwwroot/casa_verde/crm`) não recebeu nenhuma mudança desta revisão. Seguir também o checklist do fim do `LANCAMENTO.md`.

```bash
cd /www/wwwroot/casa_verde/crm
git pull
composer install --no-dev --optimize-autoloader
php83 artisan migrate --force      # 2026_11_28_100000 (status de usuário), 110000 (energia alocada), 120000 (não cobrar) e 121000 (last_synced_at)
npm ci && npm run build
php83 artisan optimize:clear && php83 artisan optimize
php83 artisan queue:restart
```

Depois do deploy, conferir:
- [ ] Quadro de Usinas mostra ocupação diferente de zero nas usinas com clientes vinculados.
- [ ] Tela Acessos: usuários de clientes com status "Ativo" (não "Desconhecido").
- [ ] Uma fatura aprovada com cobrança não permite salvar correções (aviso na aba de edição).
- [ ] `php83 artisan schedule:list` mostra `casaverde:backup-database` às 02:30; rodar uma vez à mão (`php83 artisan casaverde:backup-database`) e conferir o arquivo em `storage/app/private/backups`.
- [ ] `BACKUP_REMOTE_DISK` configurado (ou alerta "Backup guardado só no próprio servidor" aceito conscientemente).
- [ ] `php83 artisan schedule:list` sem erros e worker `casa-verde-queue` ativo.
- [ ] Criar a tag: `git tag -a v1.0.0 -m "Lançamento 1.0.0" && git push origin v1.0.0`.
