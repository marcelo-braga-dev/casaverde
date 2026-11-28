import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography, alpha } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';

// Valor efetivo do campo: o digitado ou o padrão da configuração (field.default).
export const fieldValue = (field, values) => values[field.name] ?? field.default;

function Field({ field, value, onChange, autoFocus }) {
    if (field.type === 'radio') {
        return (
            <Box>
                {field.label && <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', mb: 0.5 }}>{field.label}</Typography>}
                <RadioGroup value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
                    {field.options.map((option) => (
                        <FormControlLabel
                            key={option.value}
                            value={option.value}
                            control={<Radio size="small" />}
                            sx={{ alignItems: 'flex-start', mb: 0.75, '& .MuiRadio-root': { pt: 0.25 } }}
                            label={(
                                <Box>
                                    <Typography sx={{ fontWeight: 700, fontSize: '0.88rem' }}>{option.label}</Typography>
                                    {option.description && <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{option.description}</Typography>}
                                </Box>
                            )}
                        />
                    ))}
                </RadioGroup>
            </Box>
        );
    }

    return (
        <TextField
            autoFocus={autoFocus}
            fullWidth
            size="small"
            type={field.type === 'textarea' ? 'text' : (field.type ?? 'text')}
            label={field.label}
            helperText={field.helperText}
            required={field.required}
            multiline={field.type === 'textarea'}
            minRows={field.type === 'textarea' ? 2 : undefined}
            InputLabelProps={['date', 'number'].includes(field.type) ? { shrink: true } : undefined}
            inputProps={{ min: field.min, step: field.step }}
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value)}
        />
    );
}

// Popup aberto ao mover um cartão: confirma a mudança e pede os dados que ela exigir.
export default function KanbanMoveDialog({ open, from, to, confirmation, values, onChange, onCancel, onConfirm }) {
    if (!open || !confirmation) return <Dialog open={false} />;

    const fields = confirmation.fields ?? (confirmation.field ? [confirmation.field] : []);
    const missing = fields.some((field) => field.required && !String(fieldValue(field, values) ?? '').trim());
    const disabled = missing || Boolean(confirmation.confirmDisabled);

    return (
        <Dialog open onClose={onCancel} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ fontWeight: 900, pb: 1 }}>{confirmation.title ?? `Mover para ${to?.label}?`}</DialogTitle>
            <DialogContent>
                <Stack gap={2}>
                    {from && to && (
                        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                            {[from, to].map((stage, index) => (
                                <Stack key={stage.value} direction="row" alignItems="center" gap={1}>
                                    {index === 1 && <IconArrowRight size={16} style={{ opacity: 0.5 }} />}
                                    <Box sx={{ px: 1.25, py: 0.4, borderRadius: 1.5, bgcolor: alpha(stage.color, 0.12), color: stage.color, fontSize: '0.78rem', fontWeight: 800 }}>
                                        {stage.label}
                                    </Box>
                                </Stack>
                            ))}
                        </Stack>
                    )}
                    {confirmation.message && <Typography color="text.secondary">{confirmation.message}</Typography>}
                    {confirmation.body}
                    {fields.map((field, index) => (
                        <Field
                            key={field.name}
                            field={field}
                            autoFocus={index === 0 && field.type !== 'radio'}
                            value={fieldValue(field, values)}
                            onChange={(value) => onChange({ ...values, [field.name]: value })}
                        />
                    ))}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={onCancel}>{confirmation.cancelLabel ?? 'Cancelar'}</Button>
                {!confirmation.hideConfirm && (
                    <Button variant="contained" color={confirmation.danger ? 'error' : 'primary'} disabled={disabled} onClick={onConfirm}>
                        {confirmation.confirmLabel ?? 'Confirmar'}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}
