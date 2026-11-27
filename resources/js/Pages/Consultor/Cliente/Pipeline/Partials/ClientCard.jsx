import { useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    Avatar,
    Box,
    Divider,
    IconButton,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
    alpha,
} from '@mui/material';
import { useDraggable } from '@dnd-kit/core';
import {
    IconAlertTriangle,
    IconArrowRight,
    IconBolt,
    IconBrandWhatsapp,
    IconBuildingSkyscraper,
    IconClockHour4,
    IconDotsVertical,
    IconExternalLink,
    IconPlugConnected,
    IconSolarPanel,
    IconUser,
} from '@tabler/icons-react';
import { daysLabel, formatCurrency, formatKwh, initials, whatsappUrl } from './format';

function Metric({ icon: Icon, children, title }) {
    return (
        <Tooltip title={title} arrow>
            <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: 'text.secondary', minWidth: 0 }}>
                <Icon size={14} stroke={1.8} />
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 600 }} noWrap>{children}</Typography>
            </Stack>
        </Tooltip>
    );
}

export function ClientCardBody({ client, stage, showConsultor, dragging = false, onMenu }) {
    const consumo = formatKwh(client.media_consumo);
    const valor = formatCurrency(client.valor_medio);

    return (
        <Box
            sx={(theme) => ({
                position: 'relative',
                bgcolor: 'background.paper',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: client.stalled ? alpha(theme.palette.warning.main, 0.55) : 'divider',
                boxShadow: dragging
                    ? `0 18px 40px ${alpha('#0F172A', 0.22)}`
                    : `0 1px 2px ${alpha('#0F172A', 0.06)}`,
                transform: dragging ? 'rotate(2deg)' : 'none',
                transition: 'box-shadow 160ms, border-color 160ms, transform 160ms',
                overflow: 'hidden',
                '&:hover': {
                    borderColor: alpha(stage.color, 0.5),
                    boxShadow: `0 6px 18px ${alpha('#0F172A', 0.1)}`,
                },
                '&::before': {
                    content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, bgcolor: stage.color,
                },
            })}
        >
            <Box sx={{ p: 1.5, pl: 2 }}>
                <Stack direction="row" alignItems="flex-start" gap={1.25}>
                    <Avatar
                        sx={{
                            width: 34, height: 34, fontSize: '0.78rem', fontWeight: 800,
                            bgcolor: alpha(stage.color, 0.12), color: stage.color,
                        }}
                    >
                        {initials(client.name)}
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: '0.86rem', lineHeight: 1.25 }} title={client.name}>
                            {client.name}
                        </Typography>
                        <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.25, color: 'text.secondary' }}>
                            {client.tipo_pessoa === 'pj' ? <IconBuildingSkyscraper size={13} /> : <IconUser size={13} />}
                            <Typography sx={{ fontSize: '0.72rem', fontWeight: 600 }} noWrap>
                                {client.client_code}{client.documento ? ` · ${client.documento}` : ''}
                            </Typography>
                        </Stack>
                    </Box>
                    {onMenu && (
                        <IconButton
                            size="small"
                            aria-label={`Ações de ${client.name}`}
                            onClick={onMenu}
                            onPointerDown={(event) => event.stopPropagation()}
                            sx={{ mt: -0.5, mr: -0.75, color: 'text.secondary' }}
                        >
                            <IconDotsVertical size={16} />
                        </IconButton>
                    )}
                </Stack>

                {(valor || consumo) && (
                    <Stack direction="row" alignItems="baseline" gap={1} sx={{ mt: 1.25 }}>
                        {valor && (
                            <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', color: 'text.primary' }}>
                                {valor}
                                <Typography component="span" sx={{ fontSize: '0.68rem', fontWeight: 600, color: 'text.secondary', ml: 0.4 }}>/mês</Typography>
                            </Typography>
                        )}
                        {client.discount_percent !== null && (
                            <Box sx={{ px: 0.75, py: 0.1, borderRadius: 1, bgcolor: alpha('#16A34A', 0.1), color: '#15803D', fontSize: '0.68rem', fontWeight: 800 }}>
                                -{Number(client.discount_percent).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                            </Box>
                        )}
                    </Stack>
                )}

                <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mt: 1 }}>
                    {consumo && <Metric icon={IconBolt} title="Consumo médio da proposta">{consumo}</Metric>}
                    <Metric icon={IconPlugConnected} title="Unidades consumidoras">
                        {client.consumer_units_count} UC{client.consumer_units_count === 1 ? '' : 's'}
                    </Metric>
                    <Metric icon={IconSolarPanel} title={client.active_usina_links_count ? 'Vinculado a usina' : 'Sem usina vinculada'}>
                        {client.active_usina_links_count ? 'Com usina' : 'Sem usina'}
                    </Metric>
                </Stack>
            </Box>

            <Divider />
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: 1.5, pl: 2, py: 0.9, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.02) }}>
                {client.days_in_stage !== null ? (
                    <Stack
                        direction="row"
                        alignItems="center"
                        gap={0.5}
                        sx={{ color: client.stalled ? 'warning.dark' : 'text.secondary', fontSize: '0.7rem', fontWeight: 700 }}
                    >
                        {client.stalled ? <IconAlertTriangle size={14} /> : <IconClockHour4 size={14} />}
                        {client.stalled ? `Parado há ${daysLabel(client.days_in_stage)}` : daysLabel(client.days_in_stage)}
                    </Stack>
                ) : <span />}
                {showConsultor && client.consultor && (
                    <Tooltip title={`Consultor: ${client.consultor}`} arrow>
                        <Avatar sx={{ width: 22, height: 22, fontSize: '0.6rem', fontWeight: 800, bgcolor: 'grey.200', color: 'grey.800' }}>
                            {initials(client.consultor)}
                        </Avatar>
                    </Tooltip>
                )}
            </Stack>
        </Box>
    );
}

export default function ClientCard({ client, stage, stages, showConsultor, onMove }) {
    const [anchor, setAnchor] = useState(null);
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
        id: client.id,
        data: { status: client.status },
    });
    const whatsapp = whatsappUrl(client.phone);

    return (
        <Box
            ref={setNodeRef}
            {...listeners}
            {...attributes}
            sx={{ cursor: 'grab', opacity: isDragging ? 0.35 : 1, touchAction: 'manipulation', '&:focus-visible': { outline: `2px solid ${stage.color}`, outlineOffset: 2, borderRadius: 2.5 } }}
        >
            <ClientCardBody
                client={client}
                stage={stage}
                showConsultor={showConsultor}
                onMenu={(event) => { event.stopPropagation(); setAnchor(event.currentTarget); }}
            />

            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                onClick={(event) => event.stopPropagation()}
                slotProps={{ paper: { sx: { minWidth: 230, borderRadius: 2 } } }}
            >
                <MenuItem component={Link} href={route('consultor.user.cliente.show', client.id)}>
                    <ListItemIcon><IconExternalLink size={18} /></ListItemIcon>
                    <ListItemText>Abrir cadastro</ListItemText>
                </MenuItem>
                {whatsapp && (
                    <MenuItem component="a" href={whatsapp} target="_blank" rel="noopener" onClick={() => setAnchor(null)}>
                        <ListItemIcon><IconBrandWhatsapp size={18} color="#16A34A" /></ListItemIcon>
                        <ListItemText>Chamar no WhatsApp</ListItemText>
                    </MenuItem>
                )}
                <Divider />
                <Typography sx={{ px: 2, pt: 0.5, pb: 0.5, fontSize: '0.7rem', fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Mover para
                </Typography>
                {stages.filter((item) => item.value !== client.status).map((item) => (
                    <MenuItem key={item.value} onClick={() => { setAnchor(null); onMove(client, item.value); }}>
                        <ListItemIcon><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color, ml: 0.5 }} /></ListItemIcon>
                        <ListItemText>{item.label}</ListItemText>
                        <IconArrowRight size={14} style={{ opacity: 0.4 }} />
                    </MenuItem>
                ))}
            </Menu>
        </Box>
    );
}
