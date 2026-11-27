import { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Box,
    Button,
    Card,
    CardContent,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { IconBolt, IconPlus } from '@tabler/icons-react';
import { MONTH_OPTIONS, formatNumber, yearOptions } from '@/Components/Kanban/format';

const label = (record) => `${String(record.reference_month).padStart(2, '0')}/${String(record.reference_year).slice(2)}`;

// Histórico de geração da usina e lançamento do mês sem ir para outra tela.
export default function GenerationSection({ usina, generation = [], canEdit }) {
    const last = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
    const empty = { reference_month: last.getMonth() + 1, reference_year: last.getFullYear(), generated_energy_kwh: '', injected_energy_kwh: '', compensated_energy_kwh: '', available_energy_kwh: '', notes: '' };
    const [form, setForm] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    const records = [...generation].reverse();
    const max = Math.max(...records.map((record) => Number(record.generated_energy_kwh)), Number(usina.media_geracao || 0), 1);
    const average = Number(usina.media_geracao || 0);

    const save = () => {
        setSaving(true);
        router.post(route('admin.usinas.generation.store'), { usina_id: usina.id, ...form }, {
            preserveScroll: true,
            onSuccess: () => setForm(null),
            onError: setErrors,
            onFinish: () => setSaving(false),
        });
    };

    const field = (key, text, required = false) => (
        <TextField
            size="small"
            type="number"
            label={text}
            required={required}
            value={form[key]}
            error={Boolean(errors[key])}
            helperText={errors[key]}
            onChange={(event) => setForm({ ...form, [key]: event.target.value, ...(key === 'generated_energy_kwh' && form.available_energy_kwh === '' ? { available_energy_kwh: event.target.value } : {}) })}
            InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">kWh</Typography> }}
        />
    );

    return (
        <Card sx={{ borderRadius: 'var(--cv-radius-xl)', border: '1px solid var(--cv-border-soft)', boxShadow: 'var(--cv-shadow-md)' }}>
            <CardContent sx={{ p: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <IconBolt size={20} />
                        <Typography variant="h6" sx={{ fontWeight: 900 }}>Geração mensal</Typography>
                    </Stack>
                    {canEdit && (
                        <Button size="small" variant="contained" startIcon={<IconPlus size={16} />} onClick={() => { setErrors({}); setForm(empty); }}>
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

            <Dialog open={Boolean(form)} onClose={() => !saving && setForm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                {form && (
                    <>
                        <DialogTitle sx={{ fontWeight: 900 }}>Lançar geração</DialogTitle>
                        <DialogContent>
                            <Stack gap={2} sx={{ pt: 1 }}>
                                <Stack direction="row" gap={1.5}>
                                    <TextField select size="small" label="Mês" value={form.reference_month} onChange={(event) => setForm({ ...form, reference_month: event.target.value })} sx={{ flex: 1 }}>
                                        {MONTH_OPTIONS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                                    </TextField>
                                    <TextField select size="small" label="Ano" value={form.reference_year} onChange={(event) => setForm({ ...form, reference_year: event.target.value })} sx={{ width: 110 }}>
                                        {yearOptions(4).map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                                    </TextField>
                                </Stack>
                                {field('generated_energy_kwh', 'Energia gerada', true)}
                                {field('available_energy_kwh', 'Energia disponível para o rateio', true)}
                                <Stack direction="row" gap={1.5}>
                                    {field('injected_energy_kwh', 'Injetada')}
                                    {field('compensated_energy_kwh', 'Compensada')}
                                </Stack>
                                <TextField size="small" label="Observação" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} multiline minRows={2} />
                                <Typography variant="caption" color="text.secondary">Se o mês já tiver lançamento, ele é substituído.</Typography>
                            </Stack>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2.5 }}>
                            <Button onClick={() => setForm(null)} disabled={saving}>Cancelar</Button>
                            <Button variant="contained" onClick={save} disabled={saving || form.generated_energy_kwh === '' || form.available_energy_kwh === ''}>Salvar</Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </Card>
    );
}
