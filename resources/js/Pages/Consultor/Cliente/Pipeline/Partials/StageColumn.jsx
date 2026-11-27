import { Box, IconButton, Stack, Tooltip, Typography, alpha } from '@mui/material';
import { useDroppable } from '@dnd-kit/core';
import { IconChevronLeft, IconChevronRight, IconInbox } from '@tabler/icons-react';
import { formatCurrency } from './format';

export default function StageColumn({ stage, clients, collapsed, onToggle, children }) {
    const { setNodeRef, isOver } = useDroppable({ id: stage.value });
    const total = clients.reduce((sum, client) => sum + (Number(client.valor_medio) || 0), 0);
    const stalled = clients.filter((client) => client.stalled).length;

    if (collapsed) {
        return (
            <Box
                ref={setNodeRef}
                onClick={onToggle}
                role="button"
                aria-label={`Expandir ${stage.label}`}
                sx={{
                    width: 56, flexShrink: 0, cursor: 'pointer', borderRadius: 3,
                    border: '1px dashed', borderColor: isOver ? stage.color : 'divider',
                    bgcolor: isOver ? alpha(stage.color, 0.08) : (theme) => alpha(theme.palette.text.primary, 0.025),
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 1.5,
                    transition: 'background-color 150ms, border-color 150ms',
                    '&:hover': { borderColor: stage.color },
                }}
            >
                <IconChevronRight size={16} />
                <Box sx={{ minWidth: 26, height: 22, px: 0.75, borderRadius: 11, bgcolor: alpha(stage.color, 0.14), color: stage.color, fontSize: '0.72rem', fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                    {clients.length}
                </Box>
                <Typography sx={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontWeight: 800, fontSize: '0.8rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                    {stage.label}
                </Typography>
            </Box>
        );
    }

    return (
        <Box
            sx={{
                width: { xs: '86vw', sm: 300 }, maxWidth: 320, flexShrink: 0, scrollSnapAlign: 'start',
                display: 'flex', flexDirection: 'column', borderRadius: 3,
                bgcolor: (theme) => alpha(theme.palette.text.primary, 0.03),
                border: '1px solid', borderColor: 'divider',
                maxHeight: { md: 'calc(100vh - 290px - var(--cv-demo-dock, 0px))' }, minHeight: 360,
            }}
        >
            <Box sx={{ px: 1.75, pt: 1.5, pb: 1.25 }}>
                <Stack direction="row" alignItems="center" gap={1}>
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: stage.color, boxShadow: `0 0 0 4px ${alpha(stage.color, 0.15)}`, flexShrink: 0 }} />
                    <Typography sx={{ fontWeight: 800, fontSize: '0.9rem', flex: 1 }} noWrap>{stage.label}</Typography>
                    <Box sx={{ minWidth: 26, height: 22, px: 0.75, borderRadius: 11, bgcolor: alpha(stage.color, 0.14), color: stage.color, fontSize: '0.72rem', fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                        {clients.length}
                    </Box>
                    {onToggle && (
                        <Tooltip title="Recolher coluna">
                            <IconButton size="small" onClick={onToggle} sx={{ mr: -0.75 }}>
                                <IconChevronLeft size={16} />
                            </IconButton>
                        </Tooltip>
                    )}
                </Stack>
                <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5, pl: 2.25 }}>
                    <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }} noWrap>{stage.description}</Typography>
                </Stack>
                <Stack direction="row" gap={1.5} sx={{ mt: 0.75, pl: 2.25 }}>
                    {total > 0 && (
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: 'text.primary' }}>
                            {formatCurrency(total)}<Typography component="span" sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600 }}>/mês</Typography>
                        </Typography>
                    )}
                    {stalled > 0 && (
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: 'warning.dark' }}>
                            {stalled} parado{stalled > 1 ? 's' : ''}
                        </Typography>
                    )}
                </Stack>
                <Box sx={{ mt: 1.25, height: 3, borderRadius: 2, bgcolor: stage.color, opacity: 0.85 }} />
            </Box>

            <Box
                ref={setNodeRef}
                sx={{
                    flex: 1, overflowY: 'auto', px: 1.25, pb: 1.25, pt: 0.25,
                    display: 'flex', flexDirection: 'column', gap: 1.25,
                    borderRadius: '0 0 12px 12px',
                    outline: isOver ? `2px dashed ${stage.color}` : '2px dashed transparent',
                    outlineOffset: -6,
                    bgcolor: isOver ? alpha(stage.color, 0.06) : 'transparent',
                    transition: 'background-color 150ms, outline-color 150ms',
                }}
            >
                {children}
                {clients.length === 0 && (
                    <Stack alignItems="center" justifyContent="center" gap={0.75} sx={{ flex: 1, py: 5, color: 'text.disabled' }}>
                        <IconInbox size={26} stroke={1.5} />
                        <Typography sx={{ fontSize: '0.75rem', fontWeight: 600 }}>Arraste um cliente para cá</Typography>
                    </Stack>
                )}
            </Box>
        </Box>
    );
}
