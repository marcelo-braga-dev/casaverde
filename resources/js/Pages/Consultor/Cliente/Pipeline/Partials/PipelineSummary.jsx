import { Box, Paper, Stack, Typography, alpha } from '@mui/material';
import { IconAlertTriangle, IconCurrencyReal, IconTrendingUp, IconUsers } from '@tabler/icons-react';
import { formatCurrency } from './format';

function Kpi({ icon: Icon, color, label, value, hint }) {
    return (
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: alpha(color, 0.12), color, flexShrink: 0 }}>
                <Icon size={21} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' }} noWrap>{label}</Typography>
                <Typography sx={{ fontSize: '1.3rem', fontWeight: 900, lineHeight: 1.2 }} noWrap>{value}</Typography>
                {hint && <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }} noWrap>{hint}</Typography>}
            </Box>
        </Paper>
    );
}

export default function PipelineSummary({ clients, stalledAfterDays }) {
    const funnel = clients.filter((client) => ['prospect', 'proposta_emitida', 'contrato_emitido'].includes(client.status));
    const won = clients.filter((client) => ['contrato_assinado', 'cliente_ativo'].includes(client.status));
    const potential = funnel.reduce((sum, client) => sum + (Number(client.valor_medio) || 0), 0);
    const stalled = clients.filter((client) => client.stalled).length;
    const conversion = funnel.length + won.length > 0 ? Math.round((won.length / (funnel.length + won.length)) * 100) : 0;

    return (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
            <Kpi icon={IconUsers} color="#2563EB" label="Em negociação" value={funnel.length} hint="Prospecção até contrato emitido" />
            <Kpi icon={IconCurrencyReal} color="#7C3AED" label="Potencial mensal" value={formatCurrency(potential)} hint="Conta média das propostas" />
            <Kpi icon={IconTrendingUp} color="#16A34A" label="Conversão" value={`${conversion}%`} hint={`${won.length} com contrato assinado`} />
            <Kpi icon={IconAlertTriangle} color="#D97706" label="Parados" value={stalled} hint={`Há mais de ${stalledAfterDays} dias na etapa`} />
        </Box>
    );
}
