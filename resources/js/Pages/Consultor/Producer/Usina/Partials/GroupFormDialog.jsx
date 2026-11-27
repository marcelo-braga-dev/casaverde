import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';

const EMPTY = { id: null, nome: '', descricao: '', status: 'ativo' };

// Cria ou edita um grupo de usinas. group = null fecha; {} abre vazio para criar.
export default function GroupFormDialog({ group, onClose }) {
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (group) {
            setForm({ ...EMPTY, ...group, descricao: group.descricao ?? '' });
            setErrors({});
        }
    }, [group]);

    const save = () => {
        setSaving(true);
        const options = { preserveScroll: true, onSuccess: onClose, onError: setErrors, onFinish: () => setSaving(false) };
        const data = { nome: form.nome, descricao: form.descricao, status: form.status };
        if (form.id) router.put(route('consultor.producer.usina-blocks.update', form.id), data, options);
        else router.post(route('consultor.producer.usina-blocks.store'), data, options);
    };

    return (
        <Dialog open={Boolean(group)} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ fontWeight: 900 }}>{form.id ? 'Editar grupo' : 'Novo grupo de usinas'}</DialogTitle>
            <DialogContent>
                <Stack gap={2} sx={{ pt: 1 }}>
                    <TextField label="Nome do grupo" value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} error={Boolean(errors.nome)} helperText={errors.nome ?? 'Ex.: Norte do Paraná, Cooperativa Sol, Consórcio 01'} autoFocus required />
                    <TextField label="Descrição" value={form.descricao} onChange={(event) => setForm({ ...form, descricao: event.target.value })} multiline minRows={2} placeholder="Para que serve este grupo" />
                    <TextField select label="Situação" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                        <MenuItem value="ativo">Ativo</MenuItem>
                        <MenuItem value="inativo">Inativo</MenuItem>
                    </TextField>
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={onClose} disabled={saving}>Cancelar</Button>
                <Button variant="contained" onClick={save} disabled={saving || !form.nome.trim()}>{form.id ? 'Salvar' : 'Criar grupo'}</Button>
            </DialogActions>
        </Dialog>
    );
}
