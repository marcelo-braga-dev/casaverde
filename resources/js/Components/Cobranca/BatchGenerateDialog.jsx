import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Alert,
    Box,
    Button,
    Checkbox,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import { IconBarcode, IconQrcode } from '@tabler/icons-react';

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Gera Pix (ou boleto) para várias cobranças sem forma de pagamento de uma vez.
export default function BatchGenerateDialog({ open, charges, onClose }) {
    const [selected, setSelected] = useState([]);
    const [method, setMethod] = useState('pix');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (open) {
            setSelected(charges.map((charge) => charge.id));
            setMethod('pix');
        }
    }, [open]);

    const toggle = (id) => setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    const total = charges.filter((charge) => selected.includes(charge.id)).reduce((sum, charge) => sum + Number(charge.final_amount || 0), 0);
    const allSelected = selected.length === charges.length;

    const submit = () => {
        setBusy(true);
        router.post(route('admin.financeiro.pagamentos.generate-batch'), { ids: selected, payment_method: method }, {
            preserveScroll: true,
            onFinish: () => { setBusy(false); onClose(); },
        });
    };

    return (
        <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ fontWeight: 900 }}>Gerar boleto/Pix em lote</DialogTitle>
            <DialogContent>
                <Stack gap={2}>
                    <Typography color="text.secondary">
                        Cobranças em aberto ou vencidas sem forma de pagamento. Cada uma é gerada no Mercado Pago; as que falharem aparecem no aviso ao final.
                    </Typography>
                    <ToggleButtonGroup exclusive size="small" value={method} onChange={(_, value) => value && setMethod(value)}>
                        <ToggleButton value="pix" sx={{ gap: 0.75, fontWeight: 700, textTransform: 'none', px: 2 }}><IconQrcode size={17} /> Pix</ToggleButton>
                        <ToggleButton value="boleto" sx={{ gap: 0.75, fontWeight: 700, textTransform: 'none', px: 2 }}><IconBarcode size={17} /> Boleto</ToggleButton>
                    </ToggleButtonGroup>
                    {method === 'boleto' && <Alert severity="info">Boleto exige o endereço do cliente; quem não tiver endereço fica de fora e aparece no aviso.</Alert>}
                    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, maxHeight: 320, overflowY: 'auto' }}>
                        <Stack direction="row" alignItems="center" sx={{ px: 1, py: 0.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
                            <Checkbox size="small" checked={allSelected} indeterminate={!allSelected && selected.length > 0} onChange={() => setSelected(allSelected ? [] : charges.map((charge) => charge.id))} />
                            <Typography variant="body2" sx={{ fontWeight: 800, flex: 1 }}>{selected.length} de {charges.length} selecionada{charges.length === 1 ? '' : 's'}</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 800, pr: 1 }}>{money(total)}</Typography>
                        </Stack>
                        {charges.map((charge) => (
                            <Stack key={charge.id} direction="row" alignItems="center" onClick={() => toggle(charge.id)} sx={{ px: 1, py: 0.25, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                                <Checkbox size="small" checked={selected.includes(charge.id)} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{charge.client_name}</Typography>
                                    <Typography variant="caption" color="text.secondary">#{charge.id} · {charge.reference_label ?? '—'} · {charge.due_passed ? `venceu ${charge.due_date}` : `vence ${charge.due_date}`}</Typography>
                                </Box>
                                <Typography variant="body2" sx={{ fontWeight: 700, pr: 1 }}>{money(charge.final_amount)}</Typography>
                            </Stack>
                        ))}
                    </Box>
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={onClose} disabled={busy}>Cancelar</Button>
                <Button variant="contained" disabled={busy || selected.length === 0} onClick={submit} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}>
                    Gerar {selected.length} {method === 'boleto' ? 'boleto' : 'Pix'}{selected.length === 1 || method === 'pix' ? '' : 's'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
