import { useEffect } from "react";
import { useForm } from "@inertiajs/react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import { IconX } from "@tabler/icons-react";

export default function CancelChargeDialog({ open, charge, modes = [], onClose }) {
    const fromBill = Boolean(charge.concessionaire_bill_id);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        reason: "",
        mode: "correct_bill",
    });

    useEffect(() => {
        if (open) {
            clearErrors();
        }
    }, [open]);

    const submit = (event) => {
        event.preventDefault();

        if (!window.confirm("Deseja realmente cancelar esta cobrança? Esta ação não pode ser desfeita.")) {
            return;
        }

        post(route("admin.financeiro.cobrancas.cancel", charge.id), {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 800 }}>Cancelar Cobrança</DialogTitle>
            <Box component="form" onSubmit={submit}>
                <DialogContent>
                    <Stack spacing={2}>
                        {fromBill && modes.length > 0 && (
                            <Box>
                                <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", mb: 0.5 }}>
                                    Esta cobrança veio da fatura de concessionária. O que fazer com a fatura?
                                </Typography>
                                <RadioGroup value={data.mode} onChange={(e) => setData("mode", e.target.value)}>
                                    {modes.map((mode) => (
                                        <FormControlLabel
                                            key={mode.value}
                                            value={mode.value}
                                            control={<Radio size="small" />}
                                            sx={{ alignItems: "flex-start", mb: 0.75, "& .MuiRadio-root": { pt: 0.25 } }}
                                            label={(
                                                <Box>
                                                    <Typography sx={{ fontWeight: 700, fontSize: "0.88rem" }}>{mode.label}</Typography>
                                                    <Typography sx={{ fontSize: "0.78rem", color: "text.secondary" }}>{mode.description}</Typography>
                                                </Box>
                                            )}
                                        />
                                    ))}
                                </RadioGroup>
                                {errors.mode && <Typography color="error" variant="caption">{errors.mode}</Typography>}
                            </Box>
                        )}
                        <TextField
                            label="Motivo do cancelamento"
                            value={data.reason}
                            onChange={(e) => setData("reason", e.target.value)}
                            error={!!errors.reason}
                            helperText={errors.reason}
                            multiline
                            minRows={3}
                            fullWidth
                            size="small"
                            autoFocus
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={onClose} disabled={processing}>
                        Voltar
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        color="error"
                        disabled={processing}
                        startIcon={<IconX size={18} />}
                    >
                        Cancelar cobrança
                    </Button>
                </DialogActions>
            </Box>
        </Dialog>
    );
}
