import { Link } from '@inertiajs/react';
import { Button, Stack, Typography } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconBrandWhatsapp,
    IconBuildingSkyscraper,
    IconCurrencyReal,
    IconExternalLink,
    IconList,
    IconPlugConnected,
    IconSolarPanel,
    IconTrendingUp,
    IconUser,
    IconUserPlus,
    IconUsers,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { ValueHighlight } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import { formatCurrency, formatKwh, whatsappUrl } from '@/Components/Kanban/format';

const FUNNEL = ['prospect', 'proposta_emitida', 'contrato_emitido'];
const ACTIVE = ['contrato_assinado', 'cliente_ativo'];

const sumValor = (clients) => clients.reduce((sum, client) => sum + (Number(client.valor_medio) || 0), 0);

export default function ClientPipelinePage({ stages, clients, filters = {}, consultores = [], stalledAfterDays, closedVisibleDays }) {
    const showConsultor = consultores.length > 0;
    const funnel = clients.filter((client) => FUNNEL.includes(client.status));
    const won = clients.filter((client) => ACTIVE.includes(client.status));
    const conversion = funnel.length + won.length > 0 ? Math.round((won.length / (funnel.length + won.length)) * 100) : 0;

    const confirmMove = (client, from, to) => {
        const target = stages.find((stage) => stage.value === to);
        if (target?.closed) {
            return { danger: true, message: `${client.name} deixa de contar como cliente ativo nos painéis e relatórios. Vínculos com usina e cobranças não são alterados.` };
        }
        if (ACTIVE.includes(from) && !ACTIVE.includes(to)) {
            return { message: `${client.name} volta para o funil e deixa de contar como cliente ativo.` };
        }
        return null;
    };

    return (
        <Layout
            titlePage="Quadro de Clientes"
            menu="clientes"
            subMenu="cliente-quadro"
            subtitle="Acompanhe cada cliente da prospecção até a operação. Arraste os cartões para mudar o status."
            actions={(
                <Stack direction="row" gap={1}>
                    <Button component={Link} href={route('consultor.user.cliente.index')} variant="outlined" startIcon={<IconList size={18} />}>Lista</Button>
                    <Button component={Link} href={route('consultor.user.cliente.create')} variant="contained" startIcon={<IconUserPlus size={18} />}>Cadastrar cliente</Button>
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconUsers, color: '#2563EB', label: 'Em negociação', value: funnel.length, hint: 'Prospecção até contrato emitido' },
                        { icon: IconCurrencyReal, color: '#7C3AED', label: 'Potencial mensal', value: formatCurrency(sumValor(funnel)), hint: 'Conta média das propostas' },
                        { icon: IconTrendingUp, color: '#16A34A', label: 'Conversão', value: `${conversion}%`, hint: `${won.length} com contrato assinado` },
                        { icon: IconAlertTriangle, color: '#D97706', label: 'Parados', value: clients.filter((client) => client.stalled).length, hint: `Há mais de ${stalledAfterDays} dias na etapa` },
                    ]}
                />

                <KanbanFilters
                    routeName="consultor.user.cliente-quadro.index"
                    filters={filters}
                    searchPlaceholder="Buscar por nome, código ou documento"
                    showTipoPessoa
                    consultores={consultores}
                    countLabel={`${clients.length} cliente${clients.length === 1 ? '' : 's'} no quadro`}
                />

                <KanbanBoard
                    stages={stages}
                    items={clients}
                    storageKey="kanban-clientes-collapsed"
                    moveUrl={(client) => route('consultor.user.cliente-quadro.update', client.id)}
                    confirmMove={confirmMove}
                    emptyText="Arraste um cliente para cá"
                    columnSummary={(items) => (sumValor(items) > 0 ? `${formatCurrency(sumValor(items))}/mês` : null)}
                    actions={(client) => [
                        { label: 'Abrir cadastro', icon: IconExternalLink, href: route('consultor.user.cliente.show', client.id) },
                        whatsappUrl(client.phone) && { label: 'Chamar no WhatsApp', icon: IconBrandWhatsapp, href: whatsappUrl(client.phone), external: true },
                    ]}
                    renderCard={(client, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={client.name}
                            subtitle={`${client.client_code}${client.documento ? ` · ${client.documento}` : ''}`}
                            subtitleIcon={client.tipo_pessoa === 'pj' ? IconBuildingSkyscraper : IconUser}
                            highlight={client.valor_medio ? (
                                <ValueHighlight
                                    value={formatCurrency(client.valor_medio)}
                                    suffix="/mês"
                                    badge={client.discount_percent !== null ? `-${Number(client.discount_percent).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : null}
                                />
                            ) : null}
                            metrics={[
                                client.media_consumo && { icon: IconBolt, label: formatKwh(client.media_consumo), title: 'Consumo médio da proposta' },
                                { icon: IconPlugConnected, label: `${client.consumer_units_count} UC${client.consumer_units_count === 1 ? '' : 's'}`, title: 'Unidades consumidoras' },
                                { icon: IconSolarPanel, label: client.active_usina_links_count ? 'Com usina' : 'Sem usina', title: client.active_usina_links_count ? 'Vinculado a usina' : 'Sem usina vinculada' },
                            ]}
                            daysInStage={client.days_in_stage}
                            stalled={client.stalled}
                            owner={showConsultor ? client.consultor : null}
                        />
                    )}
                />

                <Typography variant="caption" color="text.secondary">
                    Contrato assinado e Cliente ativo contam como clientes ativos. Inativos e cancelados ficam no quadro por {closedVisibleDays} dias.
                    {' '}No celular, toque e segure o cartão para arrastar, ou use o menu ⋮ para mover.
                </Typography>
            </Stack>
        </Layout>
    );
}
