import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { Box, Button, Chip, IconButton, Stack, TableCell, TableRow, Tooltip, Typography, alpha } from '@mui/material';
import {
    IconAlertTriangle,
    IconBarcode,
    IconBuildingBank,
    IconCheck,
    IconClockHour4,
    IconCopy,
    IconFileText,
    IconQrcode,
    IconReceipt2,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import useAuthUser from '@/Hooks/useAuthUser';
import DataTableCard from '@/Components/DataDisplay/DataTableCard';
import DataTablePagination from '@/Components/DataDisplay/DataTablePagination';
import DataTableEmpty from '@/Components/DataDisplay/DataTableEmpty';
import ClickableTableRow from '@/Components/DataDisplay/ClickableTableRow';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import ViewToggle from '@/Components/Kanban/ViewToggle';
import ChargePanelDrawer from '@/Components/Cobranca/ChargePanelDrawer';
import { MONTH_OPTIONS, formatMoney, yearOptions } from '@/Components/Kanban/format';

// Status técnicos do Mercado Pago em linguagem de quem cobra.
const STATUS = {
    pending: { label: 'Aguardando pagamento', color: '#2563EB' },
    generated: { label: 'Aguardando pagamento', color: '#2563EB' },
    paid: { label: 'Pago', color: '#16A34A' },
    expired: { label: 'Vencido', color: '#DC2626' },
    failed: { label: 'Falhou ao gerar', color: '#DC2626' },
    cancelled: { label: 'Cancelado', color: '#64748B' },
    refunded: { label: 'Estornado', color: '#9333EA' },
};

const STATUS_FILTER = [
    { value: 'active', label: 'Aguardando pagamento' },
    { value: 'paid', label: 'Pago' },
    { value: 'expired', label: 'Vencido' },
    { value: 'failed', label: 'Falhou ao gerar' },
    { value: 'cancelled', label: 'Cancelado' },
    { value: 'refunded', label: 'Estornado' },
];

const clientName = (payment) => payment.charge?.client_profile?.display_name
    || payment.charge?.client_profile?.nome
    || payment.charge?.client_profile?.razao_social
    || `Cliente #${payment.charge?.client_profile_id ?? '—'}`;

export default function PaymentSlipsPage({ payments, filters = {}, summary }) {
    const isAdmin = Number(useAuthUser()?.role_id) === 1;
    const [panelId, setPanelId] = useState(null);
    const [copied, setCopied] = useState(null);
    const items = payments?.data ?? [];
    const receivedTotal = summary.received_pix + summary.received_boleto;
    const month = new Date().toLocaleDateString('pt-BR', { month: 'long' });

    const copy = async (payment) => {
        try {
            await navigator.clipboard.writeText(payment.pix_copy_paste);
            setCopied(payment.id);
            setTimeout(() => setCopied(null), 2000);
        } catch { /* navegador sem permissão */ }
    };

    return (
        <Layout
            titlePage="Cobranças"
            menu="financeiro"
            subMenu="financeiro-cobrancas"
            subtitle="Boletos e Pix gerados no Mercado Pago. Clique na linha para ver a cobrança completa."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {isAdmin && (
                        <Button variant="outlined" component={Link} href={route('admin.financeiro.payment-provider-accounts.index')} startIcon={<IconBuildingBank size={18} />}>
                            Contas de pagamento
                        </Button>
                    )}
                    <ViewToggle
                        value="slips"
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
                        { icon: IconCheck, color: '#16A34A', label: `Recebido em ${month}`, value: formatMoney(receivedTotal), hint: `${summary.received_pix_count + summary.received_boleto_count} pagamento(s)` },
                        { icon: IconQrcode, color: '#0891B2', label: 'Recebido por Pix', value: formatMoney(summary.received_pix), hint: `Por boleto: ${formatMoney(summary.received_boleto)}` },
                        { icon: IconClockHour4, color: '#2563EB', label: 'Aguardando pagamento', value: formatMoney(summary.awaiting_amount), hint: `${summary.awaiting_count} boleto(s)/Pix em aberto` },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Precisam de novo', value: summary.needs_new_slip, hint: 'Cobranças com boleto/Pix vencido ou com falha' },
                    ]}
                />

                <DataTableCard
                    title="Boletos e Pix"
                    icon={IconReceipt2}
                    filters={(
                        <KanbanFilters
                            routeName="admin.financeiro.pagamentos.index"
                            filters={filters}
                            searchKey="client_name"
                            searchPlaceholder="Buscar por cliente"
                            selects={[
                                { key: 'status', label: 'Situação', options: STATUS_FILTER, allLabel: 'Todas', minWidth: 200 },
                                { key: 'payment_method', label: 'Forma', options: [{ value: 'pix', label: 'Pix' }, { value: 'boleto', label: 'Boleto' }], allLabel: 'Todas', minWidth: 120 },
                                { key: 'due_month', label: 'Vencimento', options: MONTH_OPTIONS, allLabel: 'Todos os meses' },
                                { key: 'due_year', label: 'Ano', options: yearOptions(), allLabel: 'Todos', minWidth: 100 },
                            ]}
                            countLabel={`${payments?.total ?? items.length} registro(s)`}
                        />
                    )}
                    isEmpty={items.length === 0}
                    empty={<DataTableEmpty title="Nenhum boleto ou Pix encontrado" description="Ajuste os filtros ou gere um Pix pelo quadro de cobranças." icon={IconReceipt2} />}
                    head={(
                        <TableRow>
                            <TableCell>Cliente</TableCell>
                            <TableCell>Forma</TableCell>
                            <TableCell align="right">Valor</TableCell>
                            <TableCell>Vencimento</TableCell>
                            <TableCell>Situação</TableCell>
                            <TableCell>Gerado em</TableCell>
                            <TableCell align="right">Ações</TableCell>
                        </TableRow>
                    )}
                    pagination={<DataTablePagination links={payments?.links} meta={{ from: payments?.from, to: payments?.to, total: payments?.total }} />}
                >
                    {items.map((payment) => {
                        const status = STATUS[payment.status] ?? { label: payment.status, color: '#64748B' };
                        const active = ['pending', 'generated'].includes(payment.status);
                        const hasPdf = payment.provider === 'mercado_pago' && payment.barcode && payment.digitable_line;
                        return (
                            <ClickableTableRow key={payment.id} onOpen={() => setPanelId(payment.customer_charge_id)}>
                                <TableCell>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{clientName(payment)}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Cobrança #{payment.customer_charge_id}{payment.charge?.reference_label ? ` · ${payment.charge.reference_label}` : ''}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Stack direction="row" alignItems="center" gap={0.75}>
                                        {payment.payment_method === 'boleto' ? <IconBarcode size={17} /> : <IconQrcode size={17} />}
                                        <Typography variant="body2">{payment.payment_method === 'boleto' ? 'Boleto' : 'Pix'}</Typography>
                                    </Stack>
                                </TableCell>
                                <TableCell align="right"><Typography variant="body2" sx={{ fontWeight: 800 }}>{formatMoney(payment.amount)}</Typography></TableCell>
                                <TableCell>{payment.due_date || '—'}</TableCell>
                                <TableCell>
                                    <Tooltip title={payment.error_message ?? ''} disableHoverListener={!payment.error_message}>
                                        <Chip size="small" label={status.label} sx={{ fontWeight: 700, bgcolor: alpha(status.color, 0.12), color: status.color }} />
                                    </Tooltip>
                                </TableCell>
                                <TableCell><Typography variant="body2" color="text.secondary">{payment.generated_at || '—'}</Typography></TableCell>
                                <TableCell align="right">
                                    <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
                                        {active && payment.pix_copy_paste && (
                                            <Tooltip title={copied === payment.id ? 'Copiado!' : 'Copiar Pix copia e cola'}>
                                                <IconButton size="small" color={copied === payment.id ? 'success' : 'default'} onClick={() => copy(payment)}>
                                                    {copied === payment.id ? <IconCheck size={17} /> : <IconCopy size={17} />}
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                        {hasPdf && (
                                            <Tooltip title="Boleto (PDF)">
                                                <IconButton size="small" component="a" href={route('admin.financeiro.pagamentos.boleto-pdf', payment.id)} target="_blank" rel="noopener">
                                                    <IconFileText size={17} />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </Box>
                                </TableCell>
                            </ClickableTableRow>
                        );
                    })}
                </DataTableCard>
            </Stack>

            <ChargePanelDrawer chargeId={panelId} onClose={() => setPanelId(null)} />
        </Layout>
    );
}
