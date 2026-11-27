import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { MONTH_OPTIONS, formatNumber, yearOptions } from '@/Components/Kanban/format';

export const referenceMonth = () => {
    const date = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
    return { month: date.getMonth() + 1, year: date.getFullYear() };
};

const blank = (month, year) => ({ reference_month: month, reference_year: year, generated_energy_kwh: '', injected_energy_kwh: '', compensated_energy_kwh: '', available_energy_kwh: '', notes: '' });

/**
 * Lançamento da geração mensal de uma usina (quadro e ficha). usina = { id, usina_nome, media_geracao };
 * month/year abrem já na competência de referência. Se o mês já tiver lançamento, ele é substituído.
 */
export default function GenerationDialog({ usina, month, year, onClose }) {
    const ref = referenceMonth();
    const [form, setForm] = useState(blank(month ?? ref.month, year ?? ref.year));
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (usina) {
            setForm(blank(month ?? ref.month, year ?? ref.year));
            setErrors({});
        }
    }, [usina?.id]);

    const save = () => {
        setSaving(true);
        router.post(route('admin.usinas.generation.store'), { usina_id: usina.id, ...form }, {
            preserveScroll: true,
            onSuccess: () => onClose(),
            onError: setErrors,
            onFinish: () => setSaving(false),
        });
    };

    // Disponível costuma acompanhar a geração: preenche sozinho enquanto estiver vazio.
    const change = (key, value) => setForm((current) => ({
        ...current,
        [key]: value,
        ...(key === 'generated_energy_kwh' && current.available_energy_kwh === '' ? { available_energy_kwh: value } : {}),
    }));

    const field = (key, text, required = false) => (
        <TextField
            size="small"
            type="number"
            label={text}
            required={required}
            value={form[key]}
            error={Boolean(errors[key])}
            helperText={errors[key]}
            onChange={(event) => change(key, event.target.value)}
            inputProps={{ min: 0, step: '0.01' }}
            InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">kWh</Typography> }}
            fullWidth
        />
    );

    return (
        <Dialog open={Boolean(usina)} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            {usina && (
                <>
                    <DialogTitle sx={{ fontWeight: 900, pb: 0.5 }}>Lançar geração</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {usina.usina_nome}{Number(usina.media_geracao) > 0 ? ` · média ${formatNumber(usina.media_geracao, 'kWh')}/mês` : ''}
                        </Typography>
                        <Stack gap={2}>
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
                            <Typography variant="caption" color="text.secondary">A energia disponível atualiza o saldo da usina para o rateio. Se o mês já tiver lançamento, ele é substituído.</Typography>
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2.5 }}>
                        <Button onClick={onClose} disabled={saving}>Cancelar</Button>
                        <Button variant="contained" onClick={save} disabled={saving || form.generated_energy_kwh === '' || form.available_energy_kwh === ''}>Salvar</Button>
                    </DialogActions>
                </>
            )}
        </Dialog>
    );
}
