import { useEffect, useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Typography,
} from '@mui/material';
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    useDraggable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { IconArrowRight } from '@tabler/icons-react';
import KanbanColumn from './KanbanColumn';

function readCollapsed(key, stages) {
    try {
        const saved = JSON.parse(window.localStorage.getItem(key));
        if (Array.isArray(saved)) return saved;
    } catch { /* sem armazenamento: usa o padrão */ }
    return stages.filter((stage) => stage.closed).map((stage) => stage.value);
}

function writeCollapsed(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignora */ }
}

function DraggableItem({ item, statusKey, stage, children }) {
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id, data: { status: item[statusKey] } });

    return (
        <Box
            ref={setNodeRef}
            {...listeners}
            {...attributes}
            sx={{
                cursor: 'grab',
                opacity: isDragging ? 0.35 : 1,
                touchAction: 'manipulation',
                borderRadius: 2.5,
                '&:focus-visible': { outline: `2px solid ${stage.color}`, outlineOffset: 2 },
            }}
        >
            {children}
        </Box>
    );
}

/**
 * Quadro kanban com arrastar e soltar, menu de ações por cartão, colunas recolhíveis,
 * atualização otimista e confirmação opcional antes de mover.
 *
 * - renderCard(item, stage, { dragging, onMenu }) desenha o cartão (KanbanCard).
 * - moveUrl(item) e payloadKey definem o PATCH enviado ao mover.
 * - confirmMove(item, from, to) devolve { message, danger } para pedir confirmação, ou null.
 * - actions(item) devolve [{ label, icon, href, external }] para o menu ⋮.
 */
export default function KanbanBoard({
    stages,
    items,
    statusKey = 'status',
    payloadKey = 'status',
    storageKey,
    moveUrl,
    renderCard,
    columnSummary,
    actions = () => [],
    confirmMove = () => null,
    emptyText,
}) {
    const [overrides, setOverrides] = useState({});
    const [activeId, setActiveId] = useState(null);
    const [pending, setPending] = useState(null);
    const [menu, setMenu] = useState(null);
    const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey, stages));

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
        useSensor(KeyboardSensor),
    );

    useEffect(() => { setOverrides({}); }, [items]);

    const board = useMemo(
        () => items.map((item) => (overrides[item.id]
            ? { ...item, [statusKey]: overrides[item.id], days_in_stage: 0, stalled: false }
            : item)),
        [items, overrides, statusKey],
    );

    const byStage = useMemo(() => {
        const grouped = Object.fromEntries(stages.map((stage) => [stage.value, []]));
        board.forEach((item) => grouped[item[statusKey]]?.push(item));
        return grouped;
    }, [stages, board, statusKey]);

    const stageOf = (value) => stages.find((stage) => stage.value === value);
    const activeItem = board.find((item) => item.id === activeId);

    const commitMove = (item, status) => {
        setOverrides((current) => ({ ...current, [item.id]: status }));
        router.patch(moveUrl(item), { [payloadKey]: status }, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setOverrides({}),
        });
    };

    const requestMove = (item, status) => {
        if (!status || item[statusKey] === status) return;
        const confirmation = confirmMove(item, item[statusKey], status);
        if (confirmation) {
            setPending({ item, status, ...confirmation });
            return;
        }
        commitMove(item, status);
    };

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);
        if (!over) return;
        const item = board.find((candidate) => candidate.id === active.id);
        if (item) requestMove(item, over.id);
    };

    const toggleCollapsed = (value) => {
        const next = collapsed.includes(value) ? collapsed.filter((entry) => entry !== value) : [...collapsed, value];
        setCollapsed(next);
        writeCollapsed(storageKey, next);
    };

    const openMenu = (item) => (event) => {
        event.stopPropagation();
        setMenu({ anchor: event.currentTarget, item });
    };

    const menuItem = menu ? board.find((item) => item.id === menu.item.id) ?? menu.item : null;

    return (
        <>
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
                        <KanbanColumn
                            key={stage.value}
                            stage={stage}
                            items={byStage[stage.value]}
                            summary={columnSummary?.(byStage[stage.value], stage)}
                            collapsed={collapsed.includes(stage.value)}
                            onToggle={() => toggleCollapsed(stage.value)}
                            emptyText={emptyText}
                        >
                            {byStage[stage.value].map((item) => (
                                <DraggableItem key={item.id} item={item} statusKey={statusKey} stage={stage}>
                                    {renderCard(item, stage, { dragging: false, onMenu: openMenu(item) })}
                                </DraggableItem>
                            ))}
                        </KanbanColumn>
                    ))}
                </Box>

                <DragOverlay dropAnimation={{ duration: 180 }}>
                    {activeItem && (
                        <Box sx={{ width: { xs: '80vw', sm: 276 }, cursor: 'grabbing' }}>
                            {renderCard(activeItem, stageOf(activeItem[statusKey]), { dragging: true })}
                        </Box>
                    )}
                </DragOverlay>
            </DndContext>

            <Menu
                anchorEl={menu?.anchor}
                open={Boolean(menu)}
                onClose={() => setMenu(null)}
                slotProps={{ paper: { sx: { minWidth: 240, borderRadius: 2 } } }}
            >
                {menuItem && actions(menuItem).filter(Boolean).map(({ label, icon: Icon, href, external }) => (
                    <MenuItem
                        key={label}
                        component={external ? 'a' : Link}
                        href={href}
                        {...(external ? { target: '_blank', rel: 'noopener' } : {})}
                        onClick={() => setMenu(null)}
                    >
                        {Icon && <ListItemIcon><Icon size={18} /></ListItemIcon>}
                        <ListItemText>{label}</ListItemText>
                    </MenuItem>
                ))}
                {menuItem && actions(menuItem).filter(Boolean).length > 0 && <Divider />}
                <Typography sx={{ px: 2, py: 0.5, fontSize: '0.7rem', fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Mover para
                </Typography>
                {menuItem && stages.filter((stage) => stage.value !== menuItem[statusKey]).map((stage) => (
                    <MenuItem key={stage.value} onClick={() => { setMenu(null); requestMove(menuItem, stage.value); }}>
                        <ListItemIcon><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: stage.color, ml: 0.5 }} /></ListItemIcon>
                        <ListItemText>{stage.label}</ListItemText>
                        <IconArrowRight size={14} style={{ opacity: 0.4 }} />
                    </MenuItem>
                ))}
            </Menu>

            <Dialog open={Boolean(pending)} onClose={() => setPending(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                {pending && (
                    <>
                        <DialogTitle sx={{ fontWeight: 900 }}>Mover para {stageOf(pending.status)?.label}?</DialogTitle>
                        <DialogContent>
                            <Typography color="text.secondary">{pending.message}</Typography>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2.5 }}>
                            <Button onClick={() => setPending(null)}>Cancelar</Button>
                            <Button
                                variant="contained"
                                color={pending.danger ? 'error' : 'primary'}
                                onClick={() => { commitMove(pending.item, pending.status); setPending(null); }}
                            >
                                Confirmar
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </>
    );
}
