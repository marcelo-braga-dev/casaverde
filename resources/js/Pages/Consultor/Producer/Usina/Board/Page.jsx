import { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Box, Button, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconBuildingFactory2,
    IconCategory,
    IconCheck,
    IconClockHour4,
    IconEdit,
    IconExternalLink,
    IconLink,
    IconMapPin,
    IconPlugConnected,
    IconPlus,
    IconSolarPanel,
    IconSolarPanel2,
    IconSun,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { CardFooterNote } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import { daysLabel, formatNumber } from '@/Components/Kanban/format';
import GroupsDialog from '../Partials/GroupsDialog';
import GenerationDialog from '../Partials/GenerationDialog';

const OPERATING = ['active', 'maintenance', 'blocked', 'inactive'];
const sumKwp = (usinas) => usinas.reduce((total, usina) => total + (Number(usina.potencia_usina) || 0), 0);

function Occupancy({ usina }) {
    const available = usina.energia_disponivel_kwh;
    const pct = available > 0 ? Math.min((usina.energia_alocada_kwh / available) * 100, 100) : 0;
    return (
        <Tooltip title={`${formatNumber(usina.energia_alocada_kwh, 'kWh')} alocados de ${formatNumber(available, 'kWh')} disponíveis`}>
            <Box>
                <Stack direction="row" justifyContent="space-between">
                    <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', fontWeight: 600 }}>Ocupação</Typography>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 800 }}>{pct.toFixed(0)}%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={pct} color={pct >= 95 ? 'error' : pct >= 80 ? 'warning' : 'success'} sx={{ height: 5, borderRadius: 3, mt: 0.25 }} />
            </Box>
        </Tooltip>
    );
}

export default function UsinaBoardPage({ stages, usinas, filters = {}, blocks = [], concessionarias = [], consultores = [], canMove, generationReference }) {
    const [groupsOpen, setGroupsOpen] = useState(false);
    const [generationFor, setGenerationFor] = useState(null);
    const [quick, setQuick] = useState('all');
    const isAdmin = canMove;
    const stageOf = (value) => stages.find((stage) => stage.value === value);

    const onboarding = usinas.filter((usina) => usina.onboarding);
    const operating = usinas.filter((usina) => usina.stage === 'active');
    const withGeneration = usinas.filter((usina) => usina.generation);
    const pendingGeneration = withGeneration.filter((usina) => !usina.generation.done);
    const attention = usinas.filter((usina) => ['maintenance', 'blocked'].includes(usina.stage) || usina.stalled);
    const available = operating.reduce((total, usina) => total + usina.energia_disponivel_kwh, 0);
    const allocated = operating.reduce((total, usina) => total + usina.energia_alocada_kwh, 0);

    const visible = useMemo(() => {
        if (quick === 'generation') return pendingGeneration;
        if (quick === 'attention') return attention;
        return usinas;
    }, [quick, usinas]);

    const confirmMove = (usina, from, to) => {
        const target = stageOf(to);
        if (['blocked', 'inactive'].includes(to)) {
            return { danger: true, message: `${usina.usina_nome} sai da operação. Os ${usina.clients} cliente(s) vinculado(s) e a energia alocada não são alterados; revise o rateio se precisar.` };
        }
        if (OPERATING.includes(from) && !OPERATING.includes(to)) {
            return { message: `${usina.usina_nome} volta para a implantação (${target?.label}) e deixa de contar como em operação.` };
        }
        if (!OPERATING.includes(from) && to === 'active') {
            return { message: `${usina.usina_nome} conclui a implantação e passa a operar, pronta para receber clientes no rateio.`, confirmLabel: 'Concluir e colocar em operação' };
        }
        return null;
    };

    const footer = (usina) => {
        if (usina.generation) {
            return usina.generation.done
                ? <CardFooterNote icon={IconCheck} tone="success">Geração {generationReference.label}: {formatNumber(usina.generation.kwh, 'kWh')}</CardFooterNote>
                : <CardFooterNote icon={IconBolt} tone="warning">Geração {generationReference.label} pendente</CardFooterNote>;
        }
        if (usina.days_in_stage === null) return <span />;
        return (
            <CardFooterNote icon={usina.stalled ? IconAlertTriangle : IconClockHour4} tone={usina.stalled ? 'warning' : 'default'}>
                {usina.stalled ? `Parada há ${daysLabel(usina.days_in_stage)}` : `${daysLabel(usina.days_in_stage)} na etapa`}
            </CardFooterNote>
        );
    };

    return (
        <Layout
            titlePage="Usinas"
            menu="usinas-solar"
            subMenu="usinas-index"
            subtitle="Cada usina da implantação à operação, numa régua só. Clique no cartão para abrir a ficha; arraste para mudar a etapa."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {isAdmin && <Button variant="outlined" startIcon={<IconCategory size={18} />} onClick={() => setGroupsOpen(true)}>Grupos</Button>}
                    <Button variant="contained" component={Link} href={route('consultor.producer.usinas.create')} startIcon={<IconPlus size={18} />}>Nova usina</Button>
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconSolarPanel, color: '#2563EB', label: 'Em implantação', value: onboarding.length, hint: `${formatNumber(sumKwp(onboarding), 'kWp', 1)} para entrar` },
                        { icon: IconSun, color: '#16A34A', label: 'Em operação', value: operating.length, hint: `Ocupação ${available > 0 ? Math.round((allocated / available) * 100) : 0}% · ${formatNumber(available - allocated, 'kWh')} livres` },
                        { icon: IconBolt, color: '#D97706', label: `Geração ${generationReference.label}`, value: `${withGeneration.length - pendingGeneration.length} de ${withGeneration.length}`, hint: pendingGeneration.length ? `${pendingGeneration.length} pendente(s)` : 'Tudo lançado' },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Em atenção', value: attention.length, hint: 'Manutenção, bloqueio ou paradas' },
                    ]}
                />

                <KanbanFilters
                    routeName="consultor.producer.usinas.index"
                    filters={filters}
                    searchPlaceholder="Usina, UC, produtor, concessionária ou consultor"
                    consultores={consultores}
                    selects={[
                        { key: 'usina_block_id', label: 'Grupo', options: [...blocks.map((block) => ({ value: block.id, label: block.nome })), { value: 'none', label: 'Sem grupo' }], allLabel: 'Todos', minWidth: 160 },
                        { key: 'concessionaria_id', label: 'Concessionária', options: concessionarias.map((item) => ({ value: item.id, label: item.nome })), allLabel: 'Todas', minWidth: 180 },
                    ]}
                    countLabel={`${visible.length} usina(s)`}
                >
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={quick}
                        onChange={(_, value) => value && setQuick(value)}
                        sx={{ '& .MuiToggleButton-root': { px: 1.5, fontWeight: 700, textTransform: 'none' } }}
                    >
                        <ToggleButton value="all">Todas</ToggleButton>
                        <Tooltip title={`Em operação sem a geração de ${generationReference.label} lançada`}><ToggleButton value="generation">Geração pendente · {pendingGeneration.length}</ToggleButton></Tooltip>
                        <ToggleButton value="attention">Em atenção · {attention.length}</ToggleButton>
                    </ToggleButtonGroup>
                </KanbanFilters>

                <KanbanBoard
                    stages={stages}
                    items={visible}
                    statusKey="stage"
                    payloadKey="stage"
                    storageKey="kanban-usinas-collapsed"
                    moveUrl={(usina) => route('consultor.producer.usinas.stage', usina.id)}
                    canMove={() => canMove}
                    confirmMove={confirmMove}
                    onItemClick={(usina) => router.visit(route('consultor.producer.usinas.show', usina.id))}
                    emptyText="Nenhuma usina aqui"
                    columnSummary={(items) => (sumKwp(items) > 0 ? formatNumber(sumKwp(items), 'kWp', 1) : null)}
                    actions={(usina) => [
                        { label: 'Abrir ficha', icon: IconExternalLink, href: route('consultor.producer.usinas.show', usina.id) },
                        { label: 'Editar cadastro', icon: IconEdit, href: route('consultor.producer.usinas.edit', usina.id) },
                    ]}
                    renderCard={(usina, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={usina.usina_nome}
                            avatar={<IconSolarPanel2 size={18} />}
                            subtitle={usina.produtor ?? 'Produtor não informado'}
                            subtitleIcon={IconBuildingFactory2}
                            highlight={(
                                <Stack gap={0.75}>
                                    <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>
                                        {formatNumber(usina.potencia_usina, 'kWp', 1)}
                                        {usina.media_geracao > 0 && (
                                            <Typography component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary', fontWeight: 600, ml: 0.75 }}>
                                                {formatNumber(usina.media_geracao, 'kWh')}/mês
                                            </Typography>
                                        )}
                                    </Typography>
                                    {!usina.onboarding && usina.energia_disponivel_kwh > 0 && <Occupancy usina={usina} />}
                                </Stack>
                            )}
                            metrics={[
                                usina.concessionaria && { icon: IconPlugConnected, label: usina.concessionaria, title: 'Concessionária' },
                                usina.onboarding && usina.cidade && { icon: IconMapPin, label: usina.cidade, title: 'Localização' },
                                !usina.onboarding && { icon: IconLink, label: `${usina.clients} cliente${usina.clients === 1 ? '' : 's'}`, title: 'Clientes vinculados no rateio' },
                                usina.block && { icon: IconCategory, label: usina.block.nome, title: 'Grupo' },
                            ]}
                            quickActions={isAdmin && usina.generation && !usina.generation.done && !props.dragging ? (
                                <Button size="small" variant="contained" color="warning" startIcon={<IconBolt size={14} />} onClick={() => setGenerationFor(usina)} sx={{ py: 0.25, px: 1, fontSize: '0.72rem', fontWeight: 700 }}>
                                    Lançar geração
                                </Button>
                            ) : null}
                            stalled={usina.stalled}
                            footer={footer(usina)}
                            owner={isAdmin ? usina.consultor : null}
                        />
                    )}
                />
            </Stack>

            {isAdmin && (
                <>
                    <GroupsDialog
                        open={groupsOpen}
                        onClose={() => setGroupsOpen(false)}
                        blocks={blocks}
                        onFilter={(id) => { setGroupsOpen(false); router.get(route('consultor.producer.usinas.index'), { usina_block_id: id }); }}
                    />
                    <GenerationDialog usina={generationFor} month={generationReference.month} year={generationReference.year} onClose={() => setGenerationFor(null)} />
                </>
            )}
        </Layout>
    );
}
