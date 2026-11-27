import { Box, Typography } from '@mui/material';

export default function InfoCell({ title, subtitle }) {
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 700, lineHeight: 1.3, color: 'text.primary' }}>
                {title || '—'}
            </Typography>

            {subtitle && (
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.3, mt: 0.2 }}>
                    {subtitle}
                </Typography>
            )}
        </Box>
    );
}
