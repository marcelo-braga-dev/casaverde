import { Avatar, Box, Divider, IconButton, Stack, Tooltip, Typography, alpha } from '@mui/material';
import { IconAlertTriangle, IconClockHour4, IconDotsVertical } from '@tabler/icons-react';
import { daysLabel, initials } from './format';

function Metric({ icon: Icon, label, title }) {
    return (
        <Tooltip title={title ?? ''} arrow disableHoverListener={!title}>
            <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: 'text.secondary', minWidth: 0 }}>
                <Icon size={14} stroke={1.8} />
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 600 }} noWrap>{label}</Typography>
            </Stack>
        </Tooltip>
    );
}

// Cartão visual do quadro; o arrastar e o menu ficam no KanbanBoard.
export default function KanbanCard({
    stage,
    title,
    subtitle,
    subtitleIcon: SubtitleIcon,
    avatar,
    highlight,
    metrics = [],
    daysInStage = null,
    stalled = false,
    owner,
    footer,
    quickActions,
    dragging = false,
    onMenu,
}) {
    return (
        <Box
            sx={(theme) => ({
                position: 'relative',
                bgcolor: 'background.paper',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: stalled ? alpha(theme.palette.warning.main, 0.55) : 'divider',
                boxShadow: dragging ? `0 18px 40px ${alpha('#0F172A', 0.22)}` : `0 1px 2px ${alpha('#0F172A', 0.06)}`,
                transform: dragging ? 'rotate(2deg)' : 'none',
                transition: 'box-shadow 160ms, border-color 160ms, transform 160ms',
                overflow: 'hidden',
                '&:hover': { borderColor: alpha(stage.color, 0.5), boxShadow: `0 6px 18px ${alpha('#0F172A', 0.1)}` },
                '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, bgcolor: stage.color },
            })}
        >
            <Box sx={{ p: 1.5, pl: 2 }}>
                <Stack direction="row" alignItems="flex-start" gap={1.25}>
                    <Avatar sx={{ width: 34, height: 34, fontSize: '0.78rem', fontWeight: 800, bgcolor: alpha(stage.color, 0.12), color: stage.color }}>
                        {avatar ?? initials(title)}
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: '0.86rem', lineHeight: 1.25 }} title={title}>{title}</Typography>
                        {subtitle && (
                            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.25, color: 'text.secondary' }}>
                                {SubtitleIcon && <SubtitleIcon size={13} />}
                                <Typography sx={{ fontSize: '0.72rem', fontWeight: 600 }} noWrap title={subtitle}>{subtitle}</Typography>
                            </Stack>
                        )}
                    </Box>
                    {onMenu && (
                        <IconButton
                            size="small"
                            aria-label={`Ações de ${title}`}
                            onClick={onMenu}
                            onPointerDown={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                            sx={{ mt: -0.5, mr: -0.75, color: 'text.secondary' }}
                        >
                            <IconDotsVertical size={16} />
                        </IconButton>
                    )}
                </Stack>

                {highlight && <Box sx={{ mt: 1.25 }}>{highlight}</Box>}

                {metrics.length > 0 && (
                    <Stack direction="row" columnGap={1.5} rowGap={0.5} flexWrap="wrap" sx={{ mt: 1 }}>
                        {metrics.filter(Boolean).map((metric) => <Metric key={metric.label} {...metric} />)}
                    </Stack>
                )}
                {quickActions && (
                    <Stack
                        direction="row"
                        gap={0.75}
                        flexWrap="wrap"
                        sx={{ mt: 1.25 }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        {quickActions}
                    </Stack>
                )}
            </Box>

            <Divider />
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: 1.5, pl: 2, py: 0.9, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.02) }}>
                {footer ?? (daysInStage !== null ? (
                    <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: stalled ? 'warning.dark' : 'text.secondary', fontSize: '0.7rem', fontWeight: 700 }}>
                        {stalled ? <IconAlertTriangle size={14} /> : <IconClockHour4 size={14} />}
                        {stalled ? `Parado há ${daysLabel(daysInStage)}` : `${daysLabel(daysInStage)} na etapa`}
                    </Stack>
                ) : <span />)}
                {owner && (
                    <Tooltip title={`Consultor: ${owner}`} arrow>
                        <Avatar sx={{ width: 22, height: 22, fontSize: '0.6rem', fontWeight: 800, bgcolor: 'grey.200', color: 'grey.800' }}>
                            {initials(owner)}
                        </Avatar>
                    </Tooltip>
                )}
            </Stack>
        </Box>
    );
}

export function CardFooterNote({ icon: Icon, children, tone = 'default' }) {
    const color = { default: 'text.secondary', warning: 'warning.dark', error: 'error.main', success: 'success.dark' }[tone];
    return (
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ color, fontSize: '0.7rem', fontWeight: 700, minWidth: 0 }}>
            {Icon && <Icon size={14} />}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</Box>
        </Stack>
    );
}

export function ValueHighlight({ value, suffix, badge }) {
    if (!value) return null;
    return (
        <Stack direction="row" alignItems="baseline" gap={1}>
            <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>
                {value}
                {suffix && <Typography component="span" sx={{ fontSize: '0.68rem', fontWeight: 600, color: 'text.secondary', ml: 0.4 }}>{suffix}</Typography>}
            </Typography>
            {badge && (
                <Box sx={{ px: 0.75, py: 0.1, borderRadius: 1, bgcolor: alpha('#16A34A', 0.1), color: '#15803D', fontSize: '0.68rem', fontWeight: 800 }}>{badge}</Box>
            )}
        </Stack>
    );
}
