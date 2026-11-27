import { Link } from '@inertiajs/react';
import { Button, Stack, Typography } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconBrandWhatsapp,
    IconBuildingSkyscraper,
    IconExternalLink,
    IconList,
    IconSolarPanel,
    IconSolarPanel2,
    IconSun,
    IconUser,
    IconUserBolt,
    IconUserPlus,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { ValueHighlight } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import { formatCurrency, formatNumber, whatsappUrl } from '@/Components/Kanban/format';

const FUNNEL = ['lead', 'prospect', 'proposta_emitida', 'em_integracao'];

const sumKwp = (producers) => producers.reduce((sum, producer) => sum + (Number(producer.potencia_kwp) || 0), 0);

export default function ProducerPipelinePage({ stages, producers, filters = {}, consultores = [], stalledAfterDays, closedVisibleDays }) {
    const showConsultor = consultores.length > 0;
    const funnel = producers.filter((producer) => FUNNEL.includes(producer.status));
    const active = producers.filter((producer) => producer.status === 'ativo');

    const confirmMove = (producer, from, to) => {
        const target = stages.find((stage) => stage.value === to);
        if (target?.closed) {
            return { danger: true, message: `${producer.name} deixa de contar como produtor ativo. As usinas dele não são alteradas.` };
        }
        if (from === 'ativo') {
            return { message: `${producer.name} volta para o funil e deixa de contar como produtor ativo.` };
        }
        return null;
    };

    return (
        <Layout
            titlePage="Quadro de Produtores"
            menu="produtores"
            subMenu="produtores-quadro"
            subtitle="Do primeiro contato à usina gerando para a carteira. Arraste os cartões para mudar o status."
            actions={(
                <Stack direction="row" gap={1}>
                    <Button component={Link} href={route('consultor.producer.profiles.index')} variant="outlined" startIcon={<IconList size={18} />}>Lista</Button>
                    <Button component={Link} href={route('consultor.producer.profiles.create')} variant="contained" startIcon={<IconUserPlus size={18} />}>Novo produtor</Button>
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconUserBolt, color: '#2563EB', label: 'Em negociação', value: funnel.length, hint: 'Lead até em integração' },
                        { icon: IconSun, color: '#D97706', label: 'Potência no funil', value: formatNumber(sumKwp(funnel), 'kWp'), hint: 'Usinas e propostas em negociação' },
                        { icon: IconSolarPanel2, color: '#16A34A', label: 'Produtores ativos', value: active.length, hint: `${formatNumber(sumKwp(active), 'kWp')} em operação` },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Parados', value: producers.filter((producer) => producer.stalled).length, hint: `Há mais de ${stalledAfterDays} dias na etapa` },
                    ]}
                />

                <KanbanFilters
                    routeName="consultor.producer.quadro.index"
                    filters={filters}
                    searchPlaceholder="Buscar por nome, documento ou usina"
                    showTipoPessoa
                    consultores={consultores}
                    countLabel={`${producers.length} produtor${producers.length === 1 ? '' : 'es'} no quadro`}
                />

                <KanbanBoard
                    stages={stages}
                    items={producers}
                    storageKey="kanban-produtores-collapsed"
                    moveUrl={(producer) => route('consultor.producer.quadro.update', producer.id)}
                    confirmMove={confirmMove}
                    emptyText="Arraste um produtor para cá"
                    columnSummary={(items) => (sumKwp(items) > 0 ? formatNumber(sumKwp(items), 'kWp', 1) : null)}
                    actions={(producer) => [
                        { label: 'Abrir cadastro', icon: IconExternalLink, href: route('consultor.producer.profiles.show', producer.id) },
                        whatsappUrl(producer.phone) && { label: 'Chamar no WhatsApp', icon: IconBrandWhatsapp, href: whatsappUrl(producer.phone), external: true },
                    ]}
                    renderCard={(producer, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={producer.name}
                            subtitle={`${producer.code}${producer.documento ? ` · ${producer.documento}` : ''}`}
                            subtitleIcon={producer.tipo_pessoa === 'pj' ? IconBuildingSkyscraper : IconUser}
                            highlight={producer.potencia_kwp ? (
                                <ValueHighlight
                                    value={formatNumber(producer.potencia_kwp, 'kWp', 1)}
                                    badge={producer.valor_investimento ? formatCurrency(producer.valor_investimento) : null}
                                />
                            ) : null}
                            metrics={[
                                producer.geracao_kwh && { icon: IconBolt, label: `${formatNumber(producer.geracao_kwh, 'kWh')}/mês`, title: 'Geração média' },
                                { icon: IconSolarPanel, label: `${producer.usinas_count} usina${producer.usinas_count === 1 ? '' : 's'}`, title: producer.usinas_count ? 'Usinas cadastradas' : 'Potência e geração vêm da última proposta' },
                            ]}
                            daysInStage={producer.days_in_stage}
                            stalled={producer.stalled}
                            owner={showConsultor ? producer.consultor : null}
                        />
                    )}
                />

                <Typography variant="caption" color="text.secondary">
                    Só o status Ativo conta como produtor ativo. Sem usina cadastrada, potência e geração vêm da última proposta. Inativos e cancelados ficam no quadro por {closedVisibleDays} dias.
                </Typography>
            </Stack>
        </Layout>
    );
}
