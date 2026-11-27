import { useState } from 'react';
import { Box, Button, Card, CardContent, Stack, Tooltip, Typography } from '@mui/material';
import { IconBolt, IconPlus } from '@tabler/icons-react';
import { formatNumber } from '@/Components/Kanban/format';
import GenerationDialog from './GenerationDialog';

const label = (record) => `${String(record.reference_month).padStart(2, '0')}/${String(record.reference_year).slice(2)}`;

// Histórico de geração da usina e lançamento do mês sem ir para outra tela.
export default function GenerationSection({ usina, generation = [], canEdit }) {
    const [open, setOpen] = useState(false);

    const records = [...generation].reverse();
    const max = Math.max(...records.map((record) => Number(record.generated_energy_kwh)), Number(usina.media_geracao || 0), 1);
    const average = Number(usina.media_geracao || 0);

    return (
        <Card sx={{ borderRadius: 'var(--cv-radius-xl)', border: '1px solid var(--cv-border-soft)', boxShadow: 'var(--cv-shadow-md)' }}>
            <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <IconBolt size={20} />
                        <Typography variant="h6" sx={{ fontWeight: 900 }}>Geração mensal</Typography>
                    </Stack>
                    {canEdit && (
                        <Button size="small" variant="contained" startIcon={<IconPlus size={16} />} onClick={() => setOpen(true)}>
                            Lançar geração
                        </Button>
                    )}
                </Stack>

                {records.length === 0 ? (
                    <Typography color="text.secondary">Nenhuma geração lançada ainda.</Typography>
                ) : (
                    <>
                        <Stack direction="row" alignItems="flex-end" gap={1} sx={{ height: 150, px: 0.5, position: 'relative' }}>
                            {average > 0 && (
                                <Tooltip title={`Média de referência: ${formatNumber(average, 'kWh')}`}>
                                    <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: `${(average / max) * 130 + 20}px`, borderTop: '1px dashed', borderColor: 'text.disabled' }} />
                                </Tooltip>
                            )}
                            {records.map((record) => {
                                const value = Number(record.generated_energy_kwh);
                                const below = average > 0 && value < average * 0.85;
                                return (
                                    <Tooltip key={record.id} title={`${label(record)}: ${formatNumber(value, 'kWh')} gerados · ${formatNumber(record.available_energy_kwh, 'kWh')} disponíveis`}>
                                        <Stack alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                                            <Box sx={{ width: '100%', maxWidth: 34, height: `${Math.max((value / max) * 130, 2)}px`, borderRadius: '4px 4px 0 0', bgcolor: below ? 'warning.main' : 'primary.main', opacity: 0.85 }} />
                                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.66rem' }}>{label(record)}</Typography>
                                        </Stack>
                                    </Tooltip>
                                );
                            })}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                            Últimos {records.length} meses. Barras em laranja ficaram mais de 15% abaixo da média.
                        </Typography>
                    </>
                )}
            </CardContent>

            <GenerationDialog usina={open ? usina : null} onClose={() => setOpen(false)} />
        </Card>
    );
}
