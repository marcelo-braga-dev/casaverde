import { Box, Paper, Typography, alpha } from '@mui/material';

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

export default function KanbanSummary({ items }) {
    return (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: `repeat(${items.length}, minmax(0, 1fr))` } }}>
            {items.map((item) => <Kpi key={item.label} {...item} />)}
        </Box>
    );
}
