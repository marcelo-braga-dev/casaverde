import { useMemo, useState } from 'react';
import { Button, Stack, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import {
    IconAlertTriangle,
    IconCheck,
    IconCopy,
    IconFileText,
    IconQrcode,
    IconSparkles,
    IconBrandWhatsapp,
    IconCalendarDue,
    IconCircleCheck,
    IconClockHour4,
    IconExternalLink,
    IconFileDollar,
    IconFileInvoice,
    IconPencil,
    IconReceipt,
    IconWallet,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { CardFooterNote, ValueHighlight } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import { MONTH_OPTIONS, formatMoney, yearOptions } from '@/Components/Kanban/format';
import ViewToggle from '@/Components/Kanban/ViewToggle';
import ChargePanelDrawer from '@/Components/Cobranca/ChargePanelDrawer';
import BatchGenerateDialog from '@/Components/Cobranca/BatchGenerateDialog';

const PAYABLE = ['open', 'overdue'];

// Transições que têm endpoint próprio; o resto (ex.: vencida → aberta) depende de mudar o vencimento.
const TRANSITIONS = {
    draft: ['open', 'cancelled'],
    open: ['overdue', 'paid', 'cancelled'],
    overdue: ['open', 'paid', 'cancelled'],
    paid: [],
    cancelled: [],
};

const todayIso = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const DUE_FIELD = { name: 'due_date', label: 'Novo vencimento', type: 'date', required: true };

const sum = (charges) => charges.reduce((total, charge) => total + (Number(charge.final_amount) || 0), 0);

function dueFooter(charge) {
    if (charge.status === 'paid') {
        return <CardFooterNote icon={IconCircleCheck} tone="success">Paga em {charge.paid_at ?? '—'}</CardFooterNote>;
    }
    if (charge.status === 'cancelled' || !charge.due_date) {
        return charge.due_date ? <CardFooterNote icon={IconCalendarDue}>Vencimento {charge.due_date}</CardFooterNote> : <span />;
    }
    if (charge.due_passed) {
        const days = Math.abs(charge.days_to_due);
        return <CardFooterNote icon={IconAlertTriangle} tone="error">Venceu {charge.due_date} · há {days} dia{days === 1 ? '' : 's'}</CardFooterNote>;
    }
    if (charge.days_to_due <= 5) {
        return <CardFooterNote icon={IconClockHour4} tone="warning">Vence {charge.due_date} · {charge.days_to_due === 0 ? 'hoje' : `em ${charge.days_to_due} dia${charge.days_to_due === 1 ? '' : 's'}`}</CardFooterNote>;
    }
    return <CardFooterNote icon={IconCalendarDue}>Vence {charge.due_date}</CardFooterNote>;
}

const hasQuickAction = (charge) => PAYABLE.includes(charge.status) && charge.slip
    && (charge.slip.state !== 'active' || charge.slip.pix_copy_paste || charge.slip.has_pdf);

// Botões do próprio cartão para o que mais se faz no dia a dia; o resto fica no painel lateral.
function QuickActions({ charge, onGenerate, copied, onCopy }) {
    const btn = { size: 'small', variant: 'outlined', sx: { py: 0.25, px: 1, minWidth: 0, fontSize: '0.72rem', fontWeight: 700 } };
    if (!PAYABLE.includes(charge.status) || !charge.slip) return null;

    if (charge.slip.state !== 'active') {
        return (
            <Button {...btn} variant="contained" color={charge.slip.state === 'expired' ? 'error' : 'primary'} startIcon={<IconQrcode size={14} />} onClick={() => onGenerate(charge)}>
                {charge.slip.state === 'expired' ? 'Gerar novo Pix' : 'Gerar Pix'}
            </Button>
        );
    }

    return (
        <>
            {charge.slip.pix_copy_paste && (
                <Button {...btn} color={copied === charge.id ? 'success' : 'primary'} startIcon={copied === charge.id ? <IconCheck size={14} /> : <IconCopy size={14} />} onClick={() => onCopy(charge)}>
                    {copied === charge.id ? 'Copiado' : 'Copiar Pix'}
                </Button>
            )}
            {charge.slip.has_pdf && (
                <Button {...btn} component="a" href={route('admin.financeiro.pagamentos.boleto-pdf', charge.slip.id)} target="_blank" rel="noopener" startIcon={<IconFileText size={14} />}>
                    PDF
                </Button>
            )}
        </>
    );
}

export default function ChargeBoardPage({ stages, charges, filters = {}, consultores = [], closedVisibleDays, cancelModes = [] }) {
    const showConsultor = consultores.length > 0;
    const [panel, setPanel] = useState(null);
    const [batchOpen, setBatchOpen] = useState(false);
    const [paymentFilter, setPaymentFilter] = useState('all');
    const [copied, setCopied] = useState(null);

    const copyPix = async (charge) => {
        try {
            await navigator.clipboard.writeText(charge.slip.pix_copy_paste);
            setCopied(charge.id);
            setTimeout(() => setCopied(null), 2000);
        } catch { /* navegador sem permissão */ }
    };

    const visibleCharges = useMemo(() => {
        if (paymentFilter === 'all') return charges;
        return charges.filter((charge) => PAYABLE.includes(charge.status) && charge.slip?.state === paymentFilter);
    }, [charges, paymentFilter]);
    const receivable = charges.filter((charge) => PAYABLE.includes(charge.status));
    const overdue = charges.filter((charge) => charge.status === 'overdue');
    const withoutSlip = receivable.filter((charge) => charge.slip && charge.slip.state !== 'active');
    const expiredSlip = withoutSlip.filter((charge) => charge.slip.state === 'expired');
    const drafts = charges.filter((charge) => charge.status === 'draft');

    const confirmMove = (charge, from, to) => {
        const who = `${charge.client_name} · ${charge.reference_label ?? `#${charge.id}`} (${formatMoney(charge.final_amount)})`;
        switch (to) {
        case 'open': {
            if (from === 'overdue') {
                return {
                    title: 'Reabrir com novo vencimento',
                    message: `Para voltar a ficar em aberto, a cobrança de ${who} precisa de um vencimento futuro. O boleto/Pix já emitido é atualizado para a nova data.`,
                    confirmLabel: 'Salvar e reabrir',
                    fields: [{ ...DUE_FIELD, min: todayIso() }],
                };
            }
            const zero = Number(charge.final_amount) <= 0;
            const fields = [];
            const notes = [];
            if (zero) {
                notes.push('está com valor zerado: informe o valor a cobrar (entra como acréscimo manual, registrado no histórico)');
                fields.push(
                    { name: 'amount', label: 'Valor a cobrar (R$)', type: 'number', required: true, min: 0.01, step: 0.01 },
                    { name: 'description', label: 'Motivo do acréscimo', type: 'text' },
                );
            }
            if (charge.due_passed) {
                notes.push(`venceu em ${charge.due_date}: escolha um novo vencimento`);
                fields.push({ ...DUE_FIELD, min: todayIso() });
            }
            return {
                title: 'Abrir cobrança',
                message: notes.length
                    ? `A cobrança de ${who} ${notes.join(' e ')}.`
                    : `Abrir a cobrança de ${who}? Ela passa a aceitar boleto/Pix.`,
                confirmLabel: 'Abrir cobrança',
                fields,
            };
        }
        case 'overdue':
            return { message: `Marcar a cobrança de ${who} como vencida? Os lembretes de cobrança vencida passam a valer para ela.`, confirmLabel: 'Marcar vencida' };
        case 'paid':
            return {
                message: `Registrar pagamento manual de ${who}? Use para pagamento por fora (transferência, dinheiro). O boleto/Pix ativo é cancelado no Mercado Pago.`,
                confirmLabel: 'Marcar como paga',
                field: { name: 'note', label: 'Como foi pago? (opcional)', type: 'textarea' },
            };
        case 'cancelled':
            return {
                danger: true,
                message: `Cancelar a cobrança de ${who}? Não é possível desfazer, e o boleto/Pix ativo é cancelado.`,
                confirmLabel: 'Cancelar cobrança',
                fields: [
                    // Cobrança de fatura: escolher o que fazer com a fatura (ChargeCancelMode).
                    charge.bill_id && { name: 'mode', label: 'E a fatura de concessionária?', type: 'radio', options: cancelModes, default: 'correct_bill', required: true },
                    { name: 'reason', label: 'Motivo do cancelamento', type: 'textarea', required: true },
                ].filter(Boolean),
            };
        default:
            return null;
        }
    };

    const moveRequest = (charge, to, values) => {
        if (to === 'open' && charge.status === 'overdue') {
            return { method: 'put', url: route('admin.financeiro.cobrancas.update-due-date', charge.id), data: { due_date: values.due_date } };
        }
        if (to === 'open') {
            const requests = [];
            if (values.amount) {
                requests.push({
                    method: 'post',
                    url: route('admin.financeiro.cobrancas.adjustments.store', charge.id),
                    data: { type: 'addition', amount: values.amount, description: values.description || 'Valor informado ao abrir a cobrança pelo quadro' },
                });
            }
            // A abertura em lote aceita o novo vencimento e só o aplica se o atual já passou.
            requests.push({ method: 'post', url: route('admin.financeiro.cobrancas.open-batch'), data: { ids: [charge.id], due_date: values.due_date ?? null } });
            return requests;
        }
        const routes = {
            overdue: 'admin.financeiro.cobrancas.mark-overdue',
            paid: 'admin.financeiro.cobrancas.mark-paid',
            cancelled: 'admin.financeiro.cobrancas.cancel',
        };
        return { method: 'post', url: route(routes[to], charge.id), data: to === 'cancelled' ? { ...values, stay: true } : values };
    };

    return (
        <Layout
            titlePage="Cobranças"
            menu="financeiro"
            subMenu="financeiro-cobrancas"
            subtitle="Do rascunho ao pagamento. Clique no cartão para ver o boleto/Pix e cobrar; arraste para mudar o status."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {withoutSlip.length > 0 && (
                        <Button variant="contained" startIcon={<IconSparkles size={18} />} onClick={() => setBatchOpen(true)}>
                            Gerar Pix em lote ({withoutSlip.length})
                        </Button>
                    )}
                    <ViewToggle
                        value="board"
                        boardHref={route('admin.financeiro.cobrancas.quadro')}
                        listHref={route('admin.financeiro.cobrancas.index')}
                        slipsHref={route('admin.financeiro.pagamentos.index')}
                    />
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconWallet, color: '#2563EB', label: 'A receber', value: formatMoney(sum(receivable)), hint: `${receivable.length} cobrança${receivable.length === 1 ? '' : 's'} em aberto` },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Vencidas', value: formatMoney(sum(overdue)), hint: `${overdue.length} cobrança${overdue.length === 1 ? '' : 's'}` },
                        { icon: IconReceipt, color: '#D97706', label: 'Sem boleto/Pix', value: withoutSlip.length, hint: 'Em aberto, sem forma de pagar' },
                        { icon: IconPencil, color: '#64748B', label: 'Rascunhos', value: drafts.length, hint: formatMoney(sum(drafts)) },
                    ]}
                />

                <KanbanFilters
                    routeName="admin.financeiro.cobrancas.quadro"
                    filters={filters}
                    searchKey="client_name"
                    searchPlaceholder="Buscar por cliente"
                    consultores={consultores}
                    selects={[
                        { key: 'reference_month', label: 'Mês', options: MONTH_OPTIONS, allLabel: 'Todos os meses' },
                        { key: 'reference_year', label: 'Ano', options: yearOptions(), allLabel: 'Todos', minWidth: 110 },
                    ]}
                    countLabel={`${visibleCharges.length} cobrança${visibleCharges.length === 1 ? '' : 's'} no quadro`}
                >
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={paymentFilter}
                        onChange={(_, value) => value && setPaymentFilter(value)}
                        sx={{ '& .MuiToggleButton-root': { px: 1.5, fontWeight: 700, textTransform: 'none' } }}
                    >
                        <ToggleButton value="all">Todas</ToggleButton>
                        <Tooltip title="Em aberto ou vencidas, sem boleto/Pix gerado"><ToggleButton value="missing">Sem boleto/Pix · {withoutSlip.length - expiredSlip.length}</ToggleButton></Tooltip>
                        <Tooltip title="O boleto/Pix venceu e precisa de um novo"><ToggleButton value="expired">Boleto vencido · {expiredSlip.length}</ToggleButton></Tooltip>
                    </ToggleButtonGroup>
                </KanbanFilters>

                <KanbanBoard
                    stages={stages}
                    items={visibleCharges}
                    onItemClick={(charge) => setPanel({ id: charge.id })}
                    storageKey="kanban-cobrancas-collapsed"
                    canMove={(charge, from, to) => (TRANSITIONS[from] ?? []).includes(to)}
                    moveRequest={moveRequest}
                    confirmMove={confirmMove}
                    emptyText="Nenhuma cobrança aqui"
                    columnSummary={(items) => (items.length ? formatMoney(sum(items)) : null)}
                    actions={(charge) => [
                        { label: 'Página da cobrança', icon: IconExternalLink, href: route('admin.financeiro.cobrancas.show', charge.id) },
                        charge.status !== 'cancelled' && {
                            label: 'Mensagem no WhatsApp',
                            icon: IconBrandWhatsapp,
                            href: route('auth.ferramentas.whatsapp.envios.index', { item: `charge-${charge.id}`, contato: `cliente-${charge.client_profile_id}` }),
                        },
                    ]}
                    renderCard={(charge, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={charge.client_name}
                            avatar={<IconFileDollar size={18} />}
                            subtitle={`#${charge.id}${charge.reference_label ? ` · Competência ${charge.reference_label}` : ''}`}
                            subtitleIcon={IconFileInvoice}
                            highlight={<ValueHighlight value={formatMoney(charge.final_amount)} />}
                            metrics={[
                                charge.slip && {
                                    icon: charge.slip.state === 'active' ? IconCircleCheck : IconAlertTriangle,
                                    label: charge.slip.label,
                                    title: charge.slip.state === 'active' ? 'Cliente já tem como pagar' : 'Gere o Pix ou boleto pelo botão do cartão',
                                },
                            ]}
                            quickActions={props.dragging || !hasQuickAction(charge) ? null : <QuickActions charge={charge} onGenerate={(item) => setPanel({ id: item.id, intent: 'pix' })} copied={copied} onCopy={copyPix} />}
                            stalled={charge.stalled}
                            footer={dueFooter(charge)}
                            owner={showConsultor ? charge.consultor : null}
                        />
                    )}
                />
            </Stack>

            <ChargePanelDrawer chargeId={panel?.id ?? null} intent={panel?.intent ?? null} onClose={() => setPanel(null)} />
            <BatchGenerateDialog open={batchOpen} charges={withoutSlip} onClose={() => setBatchOpen(false)} />
        </Layout>
    );
}
