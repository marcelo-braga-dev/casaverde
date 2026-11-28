import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    Box,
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
import KanbanMoveDialog, { fieldValue } from './KanbanMoveDialog';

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

const MIN_BOARD_HEIGHT = 380;

// Altura que sobra na janela abaixo do quadro: com ela as colunas rolam por dentro e a barra
// de rolagem horizontal fica sempre visível. O valor fixo antigo (100vh - 290px) não contava
// o resumo e os filtros de cada tela e empurrava a barra para fora da tela.
function useViewportFill(ref) {
    const [height, setHeight] = useState(null);

    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return undefined;

        const update = () => {
            const top = element.getBoundingClientRect().top + window.scrollY;
            const main = element.closest('main');
            const bottom = main ? parseFloat(window.getComputedStyle(main).paddingBottom) || 0 : 16;
            const dock = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--cv-demo-dock')) || 0;
            setHeight(Math.max(MIN_BOARD_HEIGHT, Math.floor(window.innerHeight - top - bottom - dock)));
        };

        update();
        // Filtros que quebram linha, avisos e a barra da demonstração mudam o espaço acima.
        const observer = new ResizeObserver(update);
        observer.observe(document.body);
        window.addEventListener('resize', update);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', update);
        };
    }, [ref]);

    return height;
}

function DraggableItem({ item, statusKey, stage, onClick, children }) {
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id, data: { status: item[statusKey] } });

    return (
        <Box
            ref={setNodeRef}
            {...listeners}
            {...attributes}
            onClick={onClick ? (event) => {
                // Botões e links dentro do cartão seguem o próprio comportamento.
                if (event.target.closest('button, a, input, [role="button"]:not([aria-roledescription])')) return;
                onClick(item);
            } : undefined}
            sx={{
                cursor: 'grab',
                flexShrink: 0,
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
 * Quadro kanban com arrastar e soltar, menu de ações por cartão, colunas recolhíveis (as vazias
 * começam fechadas e continuam aceitando cartões arrastados),
 * atualização otimista e confirmação opcional antes de mover.
 *
 * - renderCard(item, stage, { dragging, onMenu }) desenha o cartão (KanbanCard).
 * - moveUrl(item) e payloadKey definem o PATCH enviado ao mover; moveRequest(item, to, values)
 *   substitui por { method, url, data } quando cada transição tem seu próprio endpoint.
 * - canMove(item, from, to) diz se a transição é permitida (colunas inválidas ficam apagadas).
 * - confirmMove(item, from, to) devolve null (move direto) ou a configuração do popup:
 *   { title, message, body, fields: [{ name, label, type, required, min, helperText, default, options }], danger,
 *   confirmLabel, confirmDisabled, hideConfirm }. É recalculado com o cartão atualizado enquanto
 *   o popup está aberto (ex.: pendência resolvida dentro do próprio popup libera o botão).
 * - moveRequest pode devolver uma lista de requisições, enviadas em sequência.
 * - actions(item) devolve [{ label, icon, href, external }] para o menu ⋮.
 */
export default function KanbanBoard({
    stages,
    items,
    statusKey = 'status',
    payloadKey = 'status',
    storageKey,
    moveUrl,
    moveRequest,
    canMove = () => true,
    onItemClick,
    renderCard,
    columnSummary,
    actions = () => [],
    confirmMove = () => null,
    emptyText,
}) {
    const [overrides, setOverrides] = useState({});
    const [activeId, setActiveId] = useState(null);
    const [pending, setPending] = useState(null);
    const [values, setValues] = useState({});
    const [menu, setMenu] = useState(null);
    const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey, stages));
    // Colunas vazias começam sempre fechadas; as que a pessoa abrir ficam abertas até sair da tela.
    const [openedEmpty, setOpenedEmpty] = useState([]);
    const boardRef = useRef(null);
    const boardHeight = useViewportFill(boardRef);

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

    const allowed = (item, status) => Boolean(status) && item[statusKey] !== status && canMove(item, item[statusKey], status);

    const send = (requests) => {
        const [request, ...rest] = requests;
        router[request.method ?? 'patch'](request.url, request.data ?? {}, {
            preserveScroll: true,
            preserveState: true,
            // A próxima etapa só segue se a anterior não voltou com erro.
            onSuccess: (page) => { if (rest.length && !page.props?.flash?.error) send(rest); },
            onFinish: () => { if (!rest.length) setOverrides({}); },
            onError: () => setOverrides({}),
        });
    };

    const commitMove = (item, status, data = {}) => {
        const request = moveRequest
            ? moveRequest(item, status, data)
            : { method: 'patch', url: moveUrl(item), data: { [payloadKey]: status } };
        setOverrides((current) => ({ ...current, [item.id]: status }));
        send(Array.isArray(request) ? request : [request]);
    };

    const requestMove = (item, status) => {
        if (!allowed(item, status)) return;
        if (confirmMove(item, item[statusKey], status)) {
            setValues({});
            setPending({ itemId: item.id, status });
            return;
        }
        commitMove(item, status);
    };

    const pendingItem = pending ? items.find((item) => item.id === pending.itemId) : null;
    const confirmation = pendingItem ? confirmMove(pendingItem, pendingItem[statusKey], pending.status) : null;

    useEffect(() => {
        // O cartão saiu do quadro ou já mudou de coluna enquanto o popup estava aberto.
        if (pending && (!pendingItem || pendingItem[statusKey] === pending.status)) setPending(null);
    }, [pending, pendingItem, statusKey]);

    const confirmPending = () => {
        const fields = confirmation.fields ?? (confirmation.field ? [confirmation.field] : []);
        const data = Object.fromEntries(fields.map((field) => {
            const value = fieldValue(field, values);
            return [field.name, value === '' || value === undefined ? null : value];
        }));
        commitMove(pendingItem, pending.status, data);
        setPending(null);
    };

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);
        if (!over) return;
        const item = board.find((candidate) => candidate.id === active.id);
        if (item) requestMove(item, over.id);
    };

    const isEmpty = (value) => (byStage[value]?.length ?? 0) === 0;
    const isCollapsed = (value) => (isEmpty(value) ? !openedEmpty.includes(value) : collapsed.includes(value));

    const toggleCollapsed = (value) => {
        if (isEmpty(value)) {
            setOpenedEmpty((current) => (current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]));
            return;
        }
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
                    ref={boardRef}
                    sx={{
                        display: 'flex', gap: 1.5, overflowX: 'auto', overflowY: 'hidden', pb: 1.5, alignItems: 'stretch',
                        height: boardHeight ?? `calc(100vh - 290px - var(--cv-demo-dock, 0px))`,
                        minHeight: MIN_BOARD_HEIGHT,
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
                            collapsed={isCollapsed(stage.value)}
                            disabled={Boolean(activeItem) && activeItem[statusKey] !== stage.value && !allowed(activeItem, stage.value)}
                            onToggle={() => toggleCollapsed(stage.value)}
                            emptyText={emptyText}
                        >
                            {byStage[stage.value].map((item) => (
                                <DraggableItem key={item.id} item={item} statusKey={statusKey} stage={stage} onClick={onItemClick}>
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
                {menuItem && stages.filter((stage) => allowed(menuItem, stage.value)).length === 0 && (
                    <Typography sx={{ px: 2, pb: 1, fontSize: '0.8rem', color: 'text.secondary' }}>Nenhuma mudança disponível</Typography>
                )}
                {menuItem && stages.filter((stage) => allowed(menuItem, stage.value)).map((stage) => (
                    <MenuItem key={stage.value} onClick={() => { setMenu(null); requestMove(menuItem, stage.value); }}>
                        <ListItemIcon><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: stage.color, ml: 0.5 }} /></ListItemIcon>
                        <ListItemText>{stage.label}</ListItemText>
                        <IconArrowRight size={14} style={{ opacity: 0.4 }} />
                    </MenuItem>
                ))}
            </Menu>

            <KanbanMoveDialog
                open={Boolean(pending && confirmation)}
                from={pendingItem ? stageOf(pendingItem[statusKey]) : null}
                to={pending ? stageOf(pending.status) : null}
                confirmation={confirmation}
                values={values}
                onChange={setValues}
                onCancel={() => setPending(null)}
                onConfirm={confirmPending}
            />
        </>
    );
}
