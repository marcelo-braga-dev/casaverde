import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Box, Button, Chip, LinearProgress, Stack, TableCell, TableRow, Tooltip, Typography, alpha } from '@mui/material';
import {
    IconAlertTriangle,
    IconBolt,
    IconCategory,
    IconLink,
    IconPlus,
    IconSolarPanel2,
    IconSun,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import useAuthUser from '@/Hooks/useAuthUser';
import DataTableCard from '@/Components/DataDisplay/DataTableCard';
import DataTableEmpty from '@/Components/DataDisplay/DataTableEmpty';
import DataTablePagination from '@/Components/DataDisplay/DataTablePagination';
import ClickableTableRow from '@/Components/DataDisplay/ClickableTableRow';
import KanbanFilters from '@/Components/Kanban/KanbanFilters';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import ViewToggle from '@/Components/Kanban/ViewToggle';
import UsinaStatusChip from '@/Pages/Admin/Usina/Components/UsinaStatusChip';
import { formatNumber } from '@/Components/Kanban/format';
import GroupsDialog from '../Partials/GroupsDialog';
import { usinaViews } from '../Partials/usinaViews';

const kwh = (value) => formatNumber(value, 'kWh');

function Occupancy({ allocated, available }) {
    const pct = available > 0 ? Math.min((allocated / available) * 100, 100) : 0;
    const color = pct >= 95 ? 'error' : pct >= 80 ? 'warning' : 'primary';
    return (
        <Tooltip title={`${kwh(allocated)} alocados de ${kwh(available)} disponíveis`}>
            <Box sx={{ minWidth: 140 }}>
                <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">{kwh(available)}</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 800 }}>{pct.toFixed(0)}%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={pct} color={color} sx={{ height: 6, borderRadius: 3, mt: 0.25 }} />
            </Box>
        </Tooltip>
    );
}

export default function UsinasPage({ usinas, filters = {}, summary, blocks = [], concessionarias = [], operationalStatusOptions = [], onboardingStages = [] }) {
    const isAdmin = Number(useAuthUser()?.role_id) === 1;
    const [groupsOpen, setGroupsOpen] = useState(false);
    const items = usinas?.data ?? [];
    const stageOf = (value) => onboardingStages.find((stage) => stage.value === value);

    return (
        <Layout
            titlePage="Usinas"
            menu="usinas-solar"
            subMenu="usinas-index"
            subtitle="Todas as usinas, com energia, ocupação e situação. Clique na linha para abrir a ficha."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {isAdmin && (
                        <Button variant="outlined" startIcon={<IconCategory size={18} />} onClick={() => setGroupsOpen(true)}>Grupos</Button>
                    )}
                    <Button variant="contained" component={Link} href={route('consultor.producer.usinas.create')} startIcon={<IconPlus size={18} />}>Nova usina</Button>
                    <ViewToggle value="list" options={usinaViews(isAdmin)} />
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconSolarPanel2, color: '#2563EB', label: 'Usinas', value: summary.usinas, hint: `${formatNumber(summary.potencia_kwp, 'kWp', 1)} instalados` },
                        { icon: IconSun, color: '#D97706', label: 'Energia disponível', value: kwh(summary.available_kwh), hint: `Saldo livre: ${kwh(summary.remaining_kwh)}` },
                        { icon: IconBolt, color: '#16A34A', label: 'Ocupação', value: `${summary.occupancy}%`, hint: `${kwh(summary.allocated_kwh)} alocados · ${summary.active_links} vínculo(s)` },
                        { icon: IconAlertTriangle, color: '#DC2626', label: 'Em atenção', value: summary.attention, hint: 'Manutenção, bloqueio ou documentação' },
                    ]}
                />

                <DataTableCard
                    title="Usinas"
                    icon={IconSolarPanel2}
                    filters={(
                        <KanbanFilters
                            routeName="consultor.producer.usinas.index"
                            filters={filters}
                            searchPlaceholder="Usina, UC, produtor, concessionária ou consultor"
                            selects={[
                                { key: 'operational_status', label: 'Situação', options: operationalStatusOptions, allLabel: 'Todas', minWidth: 190 },
                                { key: 'usina_block_id', label: 'Grupo', options: [...blocks.map((block) => ({ value: block.id, label: block.nome })), { value: 'none', label: 'Sem grupo' }], allLabel: 'Todos', minWidth: 170 },
                                { key: 'concessionaria_id', label: 'Concessionária', options: concessionarias.map((item) => ({ value: item.id, label: item.nome })), allLabel: 'Todas', minWidth: 190 },
                            ]}
                            countLabel={`${usinas?.total ?? items.length} usina(s)`}
                        />
                    )}
                    isEmpty={items.length === 0}
                    empty={(
                        <DataTableEmpty
                            title="Nenhuma usina encontrada"
                            description="Ajuste os filtros ou cadastre uma nova usina."
                            icon={IconSolarPanel2}
                            actionLabel="Nova usina"
                            actionHref={route('consultor.producer.usinas.create')}
                        />
                    )}
                    head={(
                        <TableRow>
                            <TableCell>Usina</TableCell>
                            <TableCell>Produtor</TableCell>
                            <TableCell>Grupo</TableCell>
                            <TableCell align="right">Potência</TableCell>
                            <TableCell>Energia e ocupação</TableCell>
                            <TableCell align="center">Clientes</TableCell>
                            <TableCell>Situação</TableCell>
                        </TableRow>
                    )}
                    pagination={<DataTablePagination links={usinas?.links} meta={{ from: usinas?.from, to: usinas?.to, total: usinas?.total }} />}
                >
                    {items.map((usina) => {
                        const stage = usina.onboarding_stage && usina.onboarding_stage !== 'completed' ? stageOf(usina.onboarding_stage) : null;
                        return (
                            <ClickableTableRow key={usina.id} href={route('consultor.producer.usinas.show', usina.id)}>
                                <TableCell>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{usina.usina_nome}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {usina.uc ? `UC ${usina.uc}` : 'Sem UC'}{usina.concessionaria?.nome ? ` · ${usina.concessionaria.nome}` : ''}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2">{usina.produtor?.display_name ?? '—'}</Typography>
                                    {isAdmin && usina.consultor?.name && <Typography variant="caption" color="text.secondary">Consultor: {usina.consultor.name}</Typography>}
                                </TableCell>
                                <TableCell>
                                    {usina.block ? (
                                        <Chip size="small" label={usina.block.nome} variant="outlined" onClick={() => router.get(route('consultor.producer.usinas.index'), { ...filters, usina_block_id: usina.block.id }, { preserveScroll: true })} />
                                    ) : <Typography variant="body2" color="text.disabled">—</Typography>}
                                </TableCell>
                                <TableCell align="right">
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatNumber(usina.potencia_usina, 'kWp', 1) ?? '—'}</Typography>
                                    {Number(usina.media_geracao) > 0 && <Typography variant="caption" color="text.secondary">{kwh(usina.media_geracao)}/mês</Typography>}
                                </TableCell>
                                <TableCell><Occupancy allocated={Number(usina.energia_alocada_kwh || 0)} available={Number(usina.energia_disponivel_kwh || 0)} /></TableCell>
                                <TableCell align="center">
                                    <Stack direction="row" alignItems="center" justifyContent="center" gap={0.5}>
                                        <IconLink size={15} style={{ opacity: 0.6 }} />
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{usina.active_client_links_count}</Typography>
                                    </Stack>
                                </TableCell>
                                <TableCell>
                                    <Stack gap={0.5} alignItems="flex-start">
                                        <UsinaStatusChip status={usina.operational_status} />
                                        {stage && (
                                            <Chip size="small" label={`Onboarding: ${stage.label}`} sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700, bgcolor: alpha(stage.color, 0.12), color: stage.color }} />
                                        )}
                                    </Stack>
                                </TableCell>
                            </ClickableTableRow>
                        );
                    })}
                </DataTableCard>
            </Stack>

            {isAdmin && (
                <GroupsDialog
                    open={groupsOpen}
                    onClose={() => setGroupsOpen(false)}
                    blocks={blocks}
                    onFilter={(id) => { setGroupsOpen(false); router.get(route('consultor.producer.usinas.index'), { usina_block_id: id }); }}
                />
            )}
        </Layout>
    );
}
