import { useEffect, useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    InputAdornment,
    MenuItem,
    Paper,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { IconList, IconSearch, IconUserPlus, IconX } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import ClientCard, { ClientCardBody } from './Partials/ClientCard';
import StageColumn from './Partials/StageColumn';
import PipelineSummary from './Partials/PipelineSummary';

const COLLAPSE_KEY = 'client-pipeline-collapsed';
const ACTIVE_STATUSES = ['contrato_assinado', 'cliente_ativo'];

function readCollapsed(stages) {
    try {
        const saved = JSON.parse(window.localStorage.getItem(COLLAPSE_KEY));
        if (Array.isArray(saved)) return saved;
    } catch { /* sem armazenamento: usa o padrão */ }
    return stages.filter((stage) => stage.closed).map((stage) => stage.value);
}

function writeCollapsed(value) {
    try { window.localStorage.setItem(COLLAPSE_KEY, JSON.stringify(value)); } catch { /* ignora */ }
}

// Mudanças que tiram o cliente da operação (ou o devolvem ao funil) pedem confirmação.
function needsConfirmation(from, to, stages) {
    const target = stages.find((stage) => stage.value === to);
    if (target?.closed) return true;
    return ACTIVE_STATUSES.includes(from) && !ACTIVE_STATUSES.includes(to);
}

export default function ClientPipelinePage({ stages, clients, filters = {}, consultores = [], stalledAfterDays, closedVisibleDays }) {
    const [overrides, setOverrides] = useState({});
    const [activeId, setActiveId] = useState(null);
    const [pending, setPending] = useState(null);
    const [collapsed, setCollapsed] = useState(() => readCollapsed(stages));
    const [search, setSearch] = useState(filters.search ?? '');

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
        useSensor(KeyboardSensor),
    );

    useEffect(() => { setOverrides({}); }, [clients]);

    const board = useMemo(
        () => clients.map((client) => (overrides[client.id] ? { ...client, status: overrides[client.id], days_in_stage: 0, stalled: false } : client)),
        [clients, overrides],
    );

    const byStage = useMemo(() => {
        const grouped = Object.fromEntries(stages.map((stage) => [stage.value, []]));
        board.forEach((client) => grouped[client.status]?.push(client));
        return grouped;
    }, [stages, board]);

    const stageOf = (value) => stages.find((stage) => stage.value === value);
    const activeClient = board.find((client) => client.id === activeId);
    const showConsultor = consultores.length > 0;

    const applyFilters = (next) => {
        router.get(
            route('consultor.user.cliente-quadro.index'),
            Object.fromEntries(Object.entries({ ...filters, ...next }).filter(([, value]) => value !== '' && value !== null && value !== undefined)),
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useEffect(() => {
        if ((filters.search ?? '') === search) return undefined;
        const timer = setTimeout(() => applyFilters({ search }), 400);
        return () => clearTimeout(timer);
    }, [search]);

    const commitMove = (client, status) => {
        setOverrides((current) => ({ ...current, [client.id]: status }));
        router.patch(
            route('consultor.user.cliente-quadro.update', client.id),
            { status },
            {
                preserveScroll: true,
                preserveState: true,
                onError: () => setOverrides((current) => {
                    const { [client.id]: _discard, ...rest } = current;
                    return rest;
                }),
                onFinish: () => setOverrides({}),
            },
        );
    };

    const requestMove = (client, status) => {
        if (!status || client.status === status) return;
        if (needsConfirmation(client.status, status, stages)) {
            setPending({ client, status });
            return;
        }
        commitMove(client, status);
    };

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);
        if (!over) return;
        const client = board.find((item) => item.id === active.id);
        if (client) requestMove(client, over.id);
    };

    const toggleCollapsed = (value) => {
        const next = collapsed.includes(value) ? collapsed.filter((item) => item !== value) : [...collapsed, value];
        setCollapsed(next);
        writeCollapsed(next);
    };

    const hasFilters = Boolean(filters.search || filters.tipo_pessoa || filters.consultor_id);

    return (
        <Layout
            titlePage="Quadro de Clientes"
            menu="clientes"
            subMenu="cliente-quadro"
            subtitle="Acompanhe cada cliente da prospecção até a operação. Arraste os cartões para mudar o status."
            actions={(
                <Stack direction="row" gap={1}>
                    <Button component={Link} href={route('consultor.user.cliente.index')} variant="outlined" startIcon={<IconList size={18} />}>
                        Lista
                    </Button>
                    <Button component={Link} href={route('consultor.user.cliente.create')} variant="contained" startIcon={<IconUserPlus size={18} />}>
                        Cadastrar cliente
                    </Button>
                </Stack>
            )}
        >
            <Stack gap={2.5}>
                <PipelineSummary clients={board} stalledAfterDays={stalledAfterDays} />

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ md: 'center' }}>
                        <TextField
                            size="small"
                            placeholder="Buscar por nome, código ou documento"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            sx={{ flex: 1, maxWidth: { md: 420 } }}
                            InputProps={{
                                startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment>,
                            }}
                        />
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={filters.tipo_pessoa ?? ''}
                            onChange={(_, value) => value !== null && applyFilters({ tipo_pessoa: value })}
                            sx={{ '& .MuiToggleButton-root': { px: 1.75, fontWeight: 700, textTransform: 'none' } }}
                        >
                            <ToggleButton value="">Todos</ToggleButton>
                            <ToggleButton value="pf">Pessoa física</ToggleButton>
                            <ToggleButton value="pj">Pessoa jurídica</ToggleButton>
                        </ToggleButtonGroup>
                        {showConsultor && (
                            <TextField
                                select
                                size="small"
                                label="Consultor"
                                value={filters.consultor_id ?? ''}
                                onChange={(event) => applyFilters({ consultor_id: event.target.value })}
                                sx={{ minWidth: 220 }}
                            >
                                <MenuItem value="">Todos os consultores</MenuItem>
                                {consultores.map((consultor) => (
                                    <MenuItem key={consultor.id} value={String(consultor.id)}>{consultor.name}</MenuItem>
                                ))}
                            </TextField>
                        )}
                        {hasFilters && (
                            <Button
                                size="small"
                                startIcon={<IconX size={16} />}
                                onClick={() => { setSearch(''); router.get(route('consultor.user.cliente-quadro.index'), {}, { preserveScroll: true, replace: true }); }}
                            >
                                Limpar
                            </Button>
                        )}
                        <Typography sx={{ ml: { md: 'auto' }, fontSize: '0.8rem', color: 'text.secondary', fontWeight: 600 }}>
                            {board.length} cliente{board.length === 1 ? '' : 's'} no quadro
                        </Typography>
                    </Stack>
                </Paper>

                <DndContext
                    sensors={sensors}
                    onDragStart={({ active }) => setActiveId(active.id)}
                    onDragCancel={() => setActiveId(null)}
                    onDragEnd={handleDragEnd}
                >
                    <Box
                        sx={{
                            display: 'flex', gap: 1.5, overflowX: 'auto', pb: 1.5, alignItems: 'stretch',
                            scrollSnapType: { xs: 'x mandatory', md: 'none' },
                            '&::-webkit-scrollbar': { height: 10 },
                            '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 5 },
                        }}
                    >
                        {stages.map((stage) => (
                            <StageColumn
                                key={stage.value}
                                stage={stage}
                                clients={byStage[stage.value]}
                                collapsed={collapsed.includes(stage.value)}
                                onToggle={() => toggleCollapsed(stage.value)}
                            >
                                {byStage[stage.value].map((client) => (
                                    <ClientCard
                                        key={client.id}
                                        client={client}
                                        stage={stage}
                                        stages={stages}
                                        showConsultor={showConsultor}
                                        onMove={requestMove}
                                    />
                                ))}
                            </StageColumn>
                        ))}
                    </Box>

                    <DragOverlay dropAnimation={{ duration: 180 }}>
                        {activeClient && (
                            <Box sx={{ width: { xs: '80vw', sm: 276 }, cursor: 'grabbing' }}>
                                <ClientCardBody client={activeClient} stage={stageOf(activeClient.status)} showConsultor={showConsultor} dragging />
                            </Box>
                        )}
                    </DragOverlay>
                </DndContext>

                <Typography variant="caption" color="text.secondary">
                    Contrato assinado e Cliente ativo contam como clientes ativos. Inativos e cancelados ficam no quadro por {closedVisibleDays} dias.
                    {' '}No celular, toque e segure o cartão para arrastar, ou use o menu ⋮ para mover.
                </Typography>
            </Stack>

            <Dialog open={Boolean(pending)} onClose={() => setPending(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                {pending && (
                    <>
                        <DialogTitle sx={{ fontWeight: 900 }}>Mover para {stageOf(pending.status)?.label}?</DialogTitle>
                        <DialogContent>
                            <Typography color="text.secondary">
                                <strong>{pending.client.name}</strong>
                                {ACTIVE_STATUSES.includes(pending.status)
                                    ? ' passa a contar como cliente ativo.'
                                    : ' deixa de contar como cliente ativo nos painéis e relatórios. Vínculos com usina e cobranças não são alterados.'}
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2.5 }}>
                            <Button onClick={() => setPending(null)}>Cancelar</Button>
                            <Button
                                variant="contained"
                                color={stageOf(pending.status)?.closed ? 'error' : 'primary'}
                                onClick={() => { commitMove(pending.client, pending.status); setPending(null); }}
                            >
                                Confirmar
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </Layout>
    );
}
