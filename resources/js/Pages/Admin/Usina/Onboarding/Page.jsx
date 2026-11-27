import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Autocomplete, Button, Stack, TextField } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconBuildingFactory2,
    IconCircleCheck,
    IconExternalLink,
    IconMapPin,
    IconPlugConnected,
    IconPlus,
    IconSolarPanel,
    IconSun,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanBoard from '@/Components/Kanban/KanbanBoard';
import KanbanCard, { ValueHighlight } from '@/Components/Kanban/KanbanCard';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import { formatNumber } from '@/Components/Kanban/format';
import ViewToggle from '@/Components/Kanban/ViewToggle';
import { usinaViews } from '@/Pages/Consultor/Producer/Usina/Partials/usinaViews';

const sumKwp = (usinas) => usinas.reduce((sum, usina) => sum + (Number(usina.potencia_usina) || 0), 0);

export default function AdminUsinaOnboardingPage({ stages, usinas, filters = {}, consultores = [], availableUsinas = [], stalledAfterDays, completedVisibleDays }) {
    const [usinaToAdd, setUsinaToAdd] = useState(null);

    const inProgress = usinas.filter((usina) => usina.stage !== 'completed');
    const completed = usinas.filter((usina) => usina.stage === 'completed');
    const stalled = usinas.filter((usina) => usina.stalled).length;

    const addToBoard = () => {
        if (!usinaToAdd) return;
        router.patch(route('admin.usinas.onboarding.update', usinaToAdd.id), { stage: stages[0].value }, {
            preserveScroll: true,
            onSuccess: () => setUsinaToAdd(null),
        });
    };

    const confirmMove = (usina, from, to) => (to === 'completed'
        ? { message: `${usina.usina_nome} fica marcada como pronta para receber clientes no rateio.` }
        : null);

    return (
        <Layout
            titlePage="Usinas"
            menu="usinas-solar"
            subMenu="usinas-index"
            subtitle="Do aceite do produtor até a usina pronta para receber clientes no rateio. Arraste os cartões entre as etapas."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    <Button component={Link} href={route('consultor.producer.usinas.create')} variant="contained" startIcon={<IconPlus size={18} />}>
                        Nova usina
                    </Button>
                    <ViewToggle value="board" options={usinaViews(true)} />
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconSolarPanel, color: '#2563EB', label: 'Em onboarding', value: inProgress.length, hint: 'Usinas em alguma etapa' },
                        { icon: IconSun, color: '#D97706', label: 'Potência a entrar', value: formatNumber(sumKwp(inProgress), 'kWp', 1), hint: 'Soma das usinas em onboarding' },
                        { icon: IconCircleCheck, color: '#16A34A', label: 'Concluídas', value: completed.length, hint: `Nos últimos ${completedVisibleDays} dias` },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Paradas', value: stalled, hint: `Há mais de ${stalledAfterDays} dias na etapa` },
                    ]}
                />

                <KanbanFilters
                    routeName="admin.usinas.onboarding.index"
                    filters={filters}
                    searchPlaceholder="Buscar por usina ou produtor"
                    consultores={consultores}
                    countLabel={`${usinas.length} usina${usinas.length === 1 ? '' : 's'} no quadro`}
                >
                    <Stack direction="row" gap={1} sx={{ flex: { md: '0 1 420px' } }}>
                        <Autocomplete
                            size="small"
                            options={availableUsinas}
                            value={usinaToAdd}
                            onChange={(_, value) => setUsinaToAdd(value)}
                            getOptionLabel={(usina) => `#${usina.id} · ${usina.usina_nome}`}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            disabled={availableUsinas.length === 0}
                            noOptionsText="Nenhuma usina fora do quadro"
                            renderInput={(params) => <TextField {...params} label="Colocar usina existente no quadro" />}
                            sx={{ flex: 1, minWidth: 220 }}
                        />
                        <Button variant="outlined" onClick={addToBoard} disabled={!usinaToAdd}>Colocar</Button>
                    </Stack>
                </KanbanFilters>

                <KanbanBoard
                    stages={stages}
                    items={usinas}
                    statusKey="stage"
                    payloadKey="stage"
                    storageKey="kanban-usinas-onboarding-collapsed"
                    moveUrl={(usina) => route('admin.usinas.onboarding.update', usina.id)}
                    confirmMove={confirmMove}
                    emptyText="Arraste uma usina para cá"
                    columnSummary={(items) => (sumKwp(items) > 0 ? formatNumber(sumKwp(items), 'kWp', 1) : null)}
                    actions={(usina) => [
                        { label: 'Abrir usina', icon: IconExternalLink, href: route('consultor.producer.usinas.show', usina.id) },
                    ]}
                    renderCard={(usina, stage, props) => (
                        <KanbanCard
                            {...props}
                            stage={stage}
                            title={usina.usina_nome}
                            avatar={<IconSolarPanel size={18} />}
                            subtitle={usina.produtor || 'Produtor não informado'}
                            subtitleIcon={IconBuildingFactory2}
                            highlight={usina.potencia_usina ? <ValueHighlight value={formatNumber(usina.potencia_usina, 'kWp', 1)} /> : null}
                            metrics={[
                                usina.media_geracao > 0 && { icon: IconBolt, label: `${formatNumber(usina.media_geracao, 'kWh')}/mês`, title: 'Geração média' },
                                usina.concessionaria && { icon: IconPlugConnected, label: usina.concessionaria, title: 'Concessionária' },
                                usina.cidade && { icon: IconMapPin, label: usina.cidade, title: 'Localização' },
                            ]}
                            daysInStage={usina.days_in_stage}
                            stalled={usina.stalled}
                            owner={usina.consultor}
                        />
                    )}
                />
            </Stack>
        </Layout>
    );
}
