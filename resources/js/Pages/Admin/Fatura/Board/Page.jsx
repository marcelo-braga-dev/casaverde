import { Link, router } from '@inertiajs/react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconCalendarDue,
    IconCheck,
    IconCircleCheck,
    IconClockHour4,
    IconExternalLink,
    IconFileDollar,
    IconFileInvoice,
    IconPlugConnected,
    IconReceipt,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { CardFooterNote, ValueHighlight } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import StatusChip from '@/Components/UI/StatusChip';
import { MONTH_OPTIONS, formatMoney, formatNumber, yearOptions } from '@/Components/Kanban/format';
import ViewToggle from '@/Components/Kanban/ViewToggle';

const todayIso = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

// Aprovar (pendente → cobrança gerada) e gerar a cobrança que faltou (sem cobrança ou marcada
// para não cobrar → cobrança gerada).
const TRANSITIONS = {
    blocked: ['charged'],
    ready: ['charged'],
    no_charge: ['charged'],
    waived: ['charged'],
    charged: [],
};

const sum = (bills, key) => bills.reduce((total, bill) => total + (Number(bill[key]) || 0), 0);

function dueField(bill) {
    if (!bill.vencimento_passed) return [];
    return [{
        name: 'charge_due_date',
        label: 'Vencimento da cobrança',
        type: 'date',
        min: todayIso(),
        helperText: `A fatura venceu em ${bill.vencimento}. Sem uma nova data, a cobrança nasce em rascunho.`,
    }];
}

function Blockers({ bill }) {
    const issueMessages = bill.open_issues.length > 0;
    const fieldBlockers = bill.blockers.filter((blocker) => !/pendência\(s\) em aberto/.test(blocker));

    return (
        <Stack gap={1.5}>
            {bill.open_issues.length > 0 && (
                <Box>
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em', mb: 0.75 }}>
                        Divergências em aberto
                    </Typography>
                    <Stack gap={0.75}>
                        {bill.open_issues.map((issue) => (
                            <Alert
                                key={issue.id}
                                severity="error"
                                sx={{ py: 0.25, alignItems: 'center' }}
                                action={(
                                    <Button
                                        size="small"
                                        color="inherit"
                                        startIcon={<IconCheck size={16} />}
                                        onClick={() => router.post(route('consultor.cliente.faturas.issues.resolve', issue.id), {}, { preserveScroll: true, preserveState: true })}
                                    >
                                        Resolver
                                    </Button>
                                )}
                            >
                                {issue.message}
                            </Alert>
                        ))}
                    </Stack>
                </Box>
            )}
            {fieldBlockers.length > 0 && (
                <Alert
                    severity="warning"
                    action={(
                        <Button size="small" color="inherit" component={Link} href={route('consultor.cliente.faturas.show', bill.id)} endIcon={<IconExternalLink size={16} />}>
                            Corrigir
                        </Button>
                    )}
                >
                    <Typography sx={{ fontSize: '0.85rem', fontWeight: 700 }}>Dados da fatura a corrigir</Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2.25, fontSize: '0.82rem' }}>
                        {fieldBlockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
                    </Box>
                </Alert>
            )}
            {!issueMessages && fieldBlockers.length === 0 && (
                <Alert severity="success">Pendências resolvidas. A fatura já pode ser aprovada.</Alert>
            )}
        </Stack>
    );
}

export default function BillBoardPage({ stages, bills, filters = {}, concessionarias = [] }) {
    const pending = bills.filter((bill) => ['blocked', 'ready'].includes(bill.stage));
    const ready = bills.filter((bill) => bill.stage === 'ready');
    const blocked = bills.filter((bill) => bill.stage === 'blocked');
    const noCharge = bills.filter((bill) => bill.stage === 'no_charge');

    const confirmMove = (bill, from) => {
        const who = `${bill.client_name} · ${bill.reference_label ?? `fatura #${bill.id}`}`;
        if (from === 'no_charge' || from === 'waived') {
            return {
                title: 'Gerar cobrança',
                message: from === 'waived'
                    ? `A fatura de ${who} foi marcada para não ser cobrada${bill.waived_at ? ` em ${bill.waived_at}` : ''}. Gerar a cobrança mesmo assim (${formatMoney(bill.charge_estimate)})?`
                    : `A fatura de ${who} foi aprovada e está sem cobrança. Gerar agora (${formatMoney(bill.charge_estimate)})?`,
                confirmLabel: 'Gerar cobrança',
                fields: dueField(bill),
            };
        }
        const hasBlockers = bill.blockers.length > 0;
        return {
            title: hasBlockers ? 'Resolver pendências para aprovar' : 'Aprovar fatura',
            message: hasBlockers
                ? `A fatura de ${who} tem pendências que impedem a aprovação. Resolva as divergências aqui mesmo; dados faltando são corrigidos na fatura.`
                : `Aprovar a fatura de ${who}? A cobrança de ${formatMoney(bill.charge_estimate)} é gerada em seguida.`,
            body: hasBlockers ? <Blockers bill={bill} /> : null,
            confirmLabel: 'Aprovar e gerar cobrança',
            confirmDisabled: hasBlockers,
            fields: hasBlockers ? [] : dueField(bill),
        };
    };

    const moveRequest = (bill, to, values) => (['no_charge', 'waived'].includes(bill.stage)
        ? { method: 'post', url: route('admin.financeiro.cobrancas.generate-from-bill', bill.id), data: { stay: true, charge_due_date: values.charge_due_date } }
        : { method: 'post', url: route('consultor.cliente.faturas.approve', bill.id), data: { charge_due_date: values.charge_due_date } });

    return (
        <Layout
            titlePage="Faturas de Concessionárias"
            menu="financeiro"
            subMenu="financeiro-faturas"
            subtitle="Da fatura importada à cobrança gerada. Arraste para aprovar; pendências se resolvem no próprio popup."
            actions={(
                <ViewToggle value="board" boardHref={route('admin.relatorios.faturas.quadro')} listHref={route('admin.relatorios.faturas')} />
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconFileInvoice, color: '#2563EB', label: 'Para aprovar', value: pending.length, hint: `${ready.length} pronta${ready.length === 1 ? '' : 's'} · ${blocked.length} com pendência` },
                        { icon: IconFileDollar, color: '#7C3AED', label: 'Cobrança prevista', value: formatMoney(sum(pending, 'charge_estimate')), hint: 'Das faturas aguardando aprovação' },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Com pendências', value: blocked.length, hint: 'Bloqueiam a aprovação' },
                        { icon: IconReceipt, color: '#D97706', label: 'Aprovadas sem cobrança', value: noCharge.length, hint: 'Gere a cobrança pelo quadro' },
                    ]}
                />

                <KanbanFilters
                    routeName="admin.relatorios.faturas.quadro"
                    filters={filters}
                    searchKey="client_name"
                    searchPlaceholder="Buscar por cliente"
                    selects={[
                        { key: 'reference_month', label: 'Mês', options: MONTH_OPTIONS, allLabel: 'Todos os meses' },
                        { key: 'reference_year', label: 'Ano', options: yearOptions(), allLabel: 'Todos', minWidth: 110 },
                        { key: 'concessionaria_id', label: 'Concessionária', options: concessionarias.map((item) => ({ value: item.id, label: item.nome })), allLabel: 'Todas', minWidth: 200 },
                    ]}
                    countLabel={`${bills.length} fatura${bills.length === 1 ? '' : 's'} no quadro`}
                />

                <KanbanBoard
                    stages={stages}
                    items={bills}
                    statusKey="stage"
                    storageKey="kanban-faturas-collapsed"
                    canMove={(bill, from, to) => (TRANSITIONS[from] ?? []).includes(to)}
                    moveRequest={moveRequest}
                    confirmMove={confirmMove}
                    emptyText="Nenhuma fatura aqui"
                    columnSummary={(items) => (items.length ? formatMoney(sum(items, 'charge_estimate')) : null)}
                    actions={(bill) => [
                        { label: 'Abrir fatura', icon: IconExternalLink, href: route('consultor.cliente.faturas.show', bill.id) },
                        bill.charge && { label: `Abrir cobrança #${bill.charge.id}`, icon: IconFileDollar, href: route('admin.financeiro.cobrancas.show', bill.charge.id) },
                    ]}
                    renderCard={(bill, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={bill.client_name}
                            avatar={<IconFileInvoice size={18} />}
                            subtitle={`#${bill.id}${bill.reference_label ? ` · Competência ${bill.reference_label}` : ''}`}
                            subtitleIcon={IconCalendarDue}
                            highlight={(
                                <Stack gap={0.75}>
                                    <ValueHighlight value={formatMoney(bill.charge ? bill.charge.final_amount : bill.charge_estimate)} suffix={bill.charge ? 'cobrança' : 'a cobrar'} />
                                    {bill.charge && <Box><StatusChip status={bill.charge.status} /></Box>}
                                    {bill.stage === 'blocked' && (
                                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'error.main' }}>
                                            {bill.blockers.length} pendência{bill.blockers.length === 1 ? '' : 's'}: {bill.blockers[0]}{bill.blockers.length > 1 ? '…' : ''}
                                        </Typography>
                                    )}
                                </Stack>
                            )}
                            metrics={[
                                bill.consumo_kwh > 0 && { icon: IconBolt, label: formatNumber(bill.consumo_kwh, 'kWh'), title: 'Consumo da fatura' },
                                bill.unidade_consumidora && { icon: IconPlugConnected, label: `UC ${bill.unidade_consumidora}`, title: bill.concessionaria ?? 'Unidade consumidora' },
                            ]}
                            stalled={bill.stalled}
                            footer={bill.stage === 'charged'
                                ? <CardFooterNote icon={IconCircleCheck} tone="success">Fatura de {formatMoney(bill.valor_total)}</CardFooterNote>
                                : bill.stage === 'waived'
                                ? <CardFooterNote icon={IconCircleCheck} tone="default">Não cobrar{bill.waived_at ? ` desde ${bill.waived_at}` : ''}</CardFooterNote>
                                : (
                                    <CardFooterNote icon={bill.stalled ? IconAlertTriangle : IconClockHour4} tone={bill.stalled ? 'warning' : 'default'}>
                                        {bill.days_in_stage === 0 ? 'Hoje' : `Há ${bill.days_in_stage} dia${bill.days_in_stage === 1 ? '' : 's'}`}
                                        {bill.vencimento ? ` · vence ${bill.vencimento}` : ''}
                                    </CardFooterNote>
                                )}
                        />
                    )}
                />

            </Stack>
        </Layout>
    );
}
