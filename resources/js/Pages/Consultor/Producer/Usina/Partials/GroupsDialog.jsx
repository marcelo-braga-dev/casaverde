import { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    MenuItem,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { IconFilter, IconPencil, IconPlus } from '@tabler/icons-react';

const EMPTY = { id: null, nome: '', descricao: '', status: 'ativo' };

// Grupos (blocos) de usinas: lista, cria e edita sem sair da lista de usinas.
export default function GroupsDialog({ open, onClose, blocks, onFilter }) {
    const [form, setForm] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    const save = () => {
        setSaving(true);
        const options = {
            preserveScroll: true,
            onSuccess: () => setForm(null),
            onError: (errs) => setErrors(errs),
            onFinish: () => setSaving(false),
        };
        const data = { nome: form.nome, descricao: form.descricao, status: form.status };
        if (form.id) router.put(route('consultor.producer.usina-blocks.update', form.id), data, options);
        else router.post(route('consultor.producer.usina-blocks.store'), data, options);
    };

    const edit = (block) => { setErrors({}); setForm({ ...EMPTY, ...block, descricao: block.descricao ?? '' }); };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle sx={{ fontWeight: 900 }}>Grupos de usinas</DialogTitle>
            <DialogContent>
                {form ? (
                    <Stack gap={2} sx={{ pt: 1 }}>
                        <TextField label="Nome do grupo" value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} error={Boolean(errors.nome)} helperText={errors.nome} autoFocus required />
                        <TextField label="Descrição" value={form.descricao} onChange={(event) => setForm({ ...form, descricao: event.target.value })} multiline minRows={2} />
                        <TextField select label="Situação" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                            <MenuItem value="ativo">Ativo</MenuItem>
                            <MenuItem value="inativo">Inativo</MenuItem>
                        </TextField>
                    </Stack>
                ) : (
                    <Stack gap={1.5}>
                        <Typography variant="body2" color="text.secondary">
                            Agrupe usinas por região, cooperativa ou consórcio. O grupo de cada usina é escolhido no cadastro dela.
                        </Typography>
                        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
                            {blocks.length === 0 && <Typography sx={{ p: 2 }} color="text.secondary">Nenhum grupo cadastrado.</Typography>}
                            {blocks.map((block, index) => (
                                <Box key={block.id}>
                                    {index > 0 && <Divider />}
                                    <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 1 }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontWeight: 700 }}>{block.nome}</Typography>
                                            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                                {block.usinas_count} usina{block.usinas_count === 1 ? '' : 's'}{block.descricao ? ` · ${block.descricao}` : ''}
                                            </Typography>
                                        </Box>
                                        <Chip size="small" label={block.status === 'ativo' ? 'Ativo' : 'Inativo'} color={block.status === 'ativo' ? 'success' : 'default'} variant="outlined" />
                                        <Tooltip title="Ver usinas do grupo">
                                            <IconButton size="small" onClick={() => onFilter(block.id)}><IconFilter size={17} /></IconButton>
                                        </Tooltip>
                                        <Tooltip title="Editar">
                                            <IconButton size="small" onClick={() => edit(block)}><IconPencil size={17} /></IconButton>
                                        </Tooltip>
                                    </Stack>
                                </Box>
                            ))}
                        </Box>
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                {form ? (
                    <>
                        <Button onClick={() => setForm(null)} disabled={saving}>Voltar</Button>
                        <Button variant="contained" onClick={save} disabled={saving || !form.nome.trim()}>{form.id ? 'Salvar grupo' : 'Criar grupo'}</Button>
                    </>
                ) : (
                    <>
                        <Button onClick={onClose}>Fechar</Button>
                        <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => edit(EMPTY)}>Novo grupo</Button>
                    </>
                )}
            </DialogActions>
        </Dialog>
    );
}
