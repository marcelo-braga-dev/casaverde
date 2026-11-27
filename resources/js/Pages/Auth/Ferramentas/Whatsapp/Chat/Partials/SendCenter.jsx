import { useEffect, useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    Alert,
    Box,
    Button,
    Chip,
    InputAdornment,
    MenuItem,
    Paper,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
    alpha,
} from '@mui/material';
import {
    IconBrandWhatsapp,
    IconCheck,
    IconCircleCheck,
    IconCopy,
    IconExternalLink,
    IconRefresh,
    IconSearch,
    IconSend,
    IconUser,
    IconUserBolt,
    IconWorld,
} from '@tabler/icons-react';

const VARIABLE_LABELS = {
    cliente_nome: 'Nome do cliente',
    nome: 'Nome',
    consultor_nome: 'Nome do consultor',
    mes_referencia: 'Mês de referência',
    valor_fatura: 'Valor',
    data_vencimento: 'Vencimento',
    dados_pagamento: 'Dados de pagamento (Pix/boleto)',
    link_proposta: 'Link da proposta',
    link_ativacao: 'Link de ativação',
    usina_nome: 'Nome da usina',
    numero_contrato: 'Número do contrato',
    status_contrato: 'Status do contrato',
    lista_documentos: 'Documentos pendentes',
};

const todayKey = () => `wa-sent-${new Date().toISOString().slice(0, 10)}`;

function readSent() {
    try { return JSON.parse(window.localStorage.getItem(todayKey())) ?? []; } catch { return []; }
}

function writeSent(value) {
    try { window.localStorage.setItem(todayKey(), JSON.stringify(value)); } catch { /* sem armazenamento: só não lembra */ }
}

const render = (message, variables) => (message ?? '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, key) => (variables[key] ? variables[key] : match));

const phoneDigits = (phone) => {
    const digits = String(phone ?? '').replace(/\D+/g, '');
    if (!digits) return '';
    return digits.length <= 11 ? `55${digits}` : digits;
};

const formatMoney = (value) => (value === null || value === undefined ? null : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));

export default function SendCenter({ queue, groups, contacts, templates, sender }) {
    const [filter, setFilter] = useState(groups.find((group) => group.count > 0)?.key ?? 'contacts');
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState(null);
    const [templateKey, setTemplateKey] = useState('');
    const [variables, setVariables] = useState({});
    const [phone, setPhone] = useState('');
    const [text, setText] = useState('');
    const [custom, setCustom] = useState(false);
    const [copied, setCopied] = useState(false);
    const [sent, setSent] = useState(readSent);

    const template = templates.find((item) => item.key === templateKey);

    const items = useMemo(() => {
        const term = search.trim().toLowerCase();
        const source = filter === 'contacts'
            ? contacts.map((contact) => ({
                key: `${contact.type}-${contact.id}`,
                group: 'contacts',
                contact,
                title: contact.name,
                detail: contact.type === 'produtor' ? 'Produtor' : 'Cliente',
                template_key: '',
                variables: { cliente_nome: contact.first_name, nome: contact.first_name, consultor_nome: contact.consultor_nome ?? sender.name },
                href: contact.href,
            }))
            : queue.filter((item) => item.group === filter);
        return term ? source.filter((item) => item.title.toLowerCase().includes(term)) : source;
    }, [filter, search, queue, contacts, sender]);

    useEffect(() => {
        if (!custom) setText(render(template?.message ?? '', variables));
    }, [template, variables, custom]);

    const select = (item) => {
        setSelected(item);
        setTemplateKey(item.template_key || '');
        setVariables({ consultor_nome: sender.name, ...item.variables });
        setPhone(item.contact?.phone ?? '');
        setCustom(false);
        setCopied(false);
    };

    const digits = phoneDigits(phone);
    const encoded = encodeURIComponent(text);
    const appLink = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://api.whatsapp.com/send?text=${encoded}`;
    const webLink = `https://web.whatsapp.com/send?${digits ? `phone=${digits}&` : ''}text=${encoded}`;
    const missing = (text.match(/\{\{\s*[a-z_]+\s*\}\}/g) ?? []);

    const markSent = () => {
        if (!selected || sent.includes(selected.key)) return;
        const next = [...sent, selected.key];
        setSent(next);
        writeSent(next);
    };

    const copy = async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* navegador sem permissão */ }
    };

    const groupColor = (key) => groups.find((group) => group.key === key)?.color ?? '#64748B';

    return (
        <Stack gap={2}>
            <Alert severity="info" icon={<IconBrandWhatsapp size={20} />}>
                A fila abaixo já vem montada com os dados da sua carteira. Escolha um contato, confira a mensagem e envie pelo seu WhatsApp. O envio é feito por você, não há disparo automático.
            </Alert>

            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '380px minmax(0, 1fr)' } }}>
                {/* Fila */}
                <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', height: { lg: 660 }, overflow: 'hidden' }}>
                    <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Stack direction="row" gap={0.75} flexWrap="wrap">
                            {groups.map((group) => (
                                <Chip
                                    key={group.key}
                                    label={`${group.label} · ${group.count}`}
                                    onClick={() => setFilter(group.key)}
                                    variant={filter === group.key ? 'filled' : 'outlined'}
                                    sx={{
                                        fontWeight: 700,
                                        ...(filter === group.key ? { bgcolor: alpha(group.color, 0.14), color: group.color, borderColor: 'transparent' } : {}),
                                    }}
                                />
                            ))}
                            <Chip
                                label={`Todos os contatos · ${contacts.length}`}
                                onClick={() => setFilter('contacts')}
                                variant={filter === 'contacts' ? 'filled' : 'outlined'}
                                sx={{ fontWeight: 700 }}
                            />
                        </Stack>
                        <TextField
                            size="small"
                            fullWidth
                            placeholder="Buscar pelo nome"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            sx={{ mt: 1.5 }}
                            InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
                        />
                    </Box>
                    <Box sx={{ overflowY: 'auto', flex: 1, maxHeight: { xs: 420, lg: 'none' } }}>
                        {items.length === 0 && (
                            <Stack alignItems="center" gap={1} sx={{ py: 6, px: 3, color: 'text.secondary', textAlign: 'center' }}>
                                <IconCircleCheck size={32} />
                                <Typography sx={{ fontWeight: 700 }}>Nada pendente aqui</Typography>
                                <Typography variant="body2">Escolha outro grupo ou procure em "Todos os contatos".</Typography>
                            </Stack>
                        )}
                        {items.map((item) => {
                            const done = sent.includes(item.key);
                            const active = selected?.key === item.key;
                            return (
                                <Box
                                    key={item.key}
                                    onClick={() => select(item)}
                                    sx={{
                                        px: 2, py: 1.25, cursor: 'pointer', borderBottom: '1px solid', borderColor: 'divider',
                                        borderLeft: '3px solid', borderLeftColor: active ? groupColor(item.group) : 'transparent',
                                        bgcolor: active ? 'action.selected' : 'transparent', opacity: done && !active ? 0.6 : 1,
                                        '&:hover': { bgcolor: 'action.hover' },
                                    }}
                                >
                                    <Stack direction="row" justifyContent="space-between" gap={1} alignItems="flex-start">
                                        <Box sx={{ minWidth: 0 }}>
                                            <Stack direction="row" alignItems="center" gap={0.75}>
                                                {item.contact?.type === 'produtor' ? <IconUserBolt size={15} /> : <IconUser size={15} />}
                                                <Typography sx={{ fontWeight: 700, fontSize: '0.88rem' }} noWrap>{item.title}</Typography>
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>{item.detail}</Typography>
                                            {!item.contact?.phone && <Typography variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>Sem telefone cadastrado</Typography>}
                                        </Box>
                                        <Stack alignItems="flex-end" gap={0.25} sx={{ flexShrink: 0 }}>
                                            {item.amount !== undefined && item.amount !== null && <Typography sx={{ fontWeight: 800, fontSize: '0.85rem' }}>{formatMoney(item.amount)}</Typography>}
                                            {done && <Chip size="small" icon={<IconCheck size={14} />} label="Enviada" color="success" variant="outlined" sx={{ height: 20, fontSize: '0.66rem' }} />}
                                        </Stack>
                                    </Stack>
                                </Box>
                            );
                        })}
                    </Box>
                </Paper>

                {/* Editor */}
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, minHeight: 420 }}>
                    {!selected ? (
                        <Stack alignItems="center" justifyContent="center" gap={1.5} sx={{ height: '100%', minHeight: 380, color: 'text.secondary', textAlign: 'center' }}>
                            <Box sx={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha('#00A884', 0.12), color: '#00A884' }}>
                                <IconSend size={30} />
                            </Box>
                            <Typography sx={{ fontWeight: 800, color: 'text.primary' }}>Escolha um contato na fila</Typography>
                            <Typography variant="body2" sx={{ maxWidth: 380 }}>
                                A mensagem vem pronta com o modelo certo e os dados da cobrança ou proposta. Você revisa, ajusta se quiser e envia pelo WhatsApp.
                            </Typography>
                        </Stack>
                    ) : (
                        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', xl: 'minmax(0, 1fr) 340px' } }}>
                            <Stack gap={2}>
                                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontWeight: 900, fontSize: '1.05rem' }} noWrap>{selected.title}</Typography>
                                        <Typography variant="body2" color="text.secondary" noWrap>{selected.detail}</Typography>
                                    </Box>
                                    {selected.href && (
                                        <Button size="small" component={Link} href={selected.href} endIcon={<IconExternalLink size={15} />}>Abrir registro</Button>
                                    )}
                                </Stack>

                                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                                    <TextField size="small" label="Telefone (com DDD)" value={phone} onChange={(event) => setPhone(event.target.value)} helperText={digits ? `Envia para +${digits}` : 'Sem número: o WhatsApp pede para escolher o contato'} />
                                    <TextField select size="small" label="Modelo de mensagem" value={templateKey} onChange={(event) => { setTemplateKey(event.target.value); setCustom(false); }}>
                                        <MenuItem value="">Mensagem livre</MenuItem>
                                        {templates.map((item) => <MenuItem key={item.key} value={item.key}>{item.category} · {item.name}</MenuItem>)}
                                    </TextField>
                                </Box>

                                {template?.available_variables?.length > 0 && (
                                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                                        {template.available_variables.map((name) => (
                                            <TextField
                                                key={name}
                                                size="small"
                                                label={VARIABLE_LABELS[name] ?? name}
                                                value={variables[name] ?? ''}
                                                onChange={(event) => { setVariables({ ...variables, [name]: event.target.value }); setCustom(false); }}
                                                multiline={name === 'dados_pagamento' || name === 'lista_documentos'}
                                                sx={name === 'dados_pagamento' || name === 'lista_documentos' ? { gridColumn: '1 / -1' } : undefined}
                                            />
                                        ))}
                                    </Box>
                                )}

                                <TextField
                                    label="Mensagem"
                                    multiline
                                    minRows={6}
                                    value={text}
                                    onChange={(event) => { setText(event.target.value); setCustom(true); }}
                                    helperText={custom ? 'Mensagem editada à mão.' : 'Gerada pelo modelo. Pode editar à vontade.'}
                                />
                                {custom && template && (
                                    <Button size="small" startIcon={<IconRefresh size={16} />} onClick={() => setCustom(false)} sx={{ alignSelf: 'flex-start', mt: -1.5 }}>
                                        Voltar ao texto do modelo
                                    </Button>
                                )}
                                {missing.length > 0 && (
                                    <Alert severity="warning">Ainda faltam informações: {missing.map((item) => VARIABLE_LABELS[item.replace(/[{}\s]/g, '')] ?? item).join(', ')}.</Alert>
                                )}

                                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
                                    <Button
                                        variant="contained"
                                        size="large"
                                        component="a"
                                        href={appLink}
                                        target="_blank"
                                        rel="noopener"
                                        onClick={markSent}
                                        disabled={!text.trim()}
                                        startIcon={<IconBrandWhatsapp size={20} />}
                                        sx={{ bgcolor: '#00A884', '&:hover': { bgcolor: '#008F72' } }}
                                    >
                                        Abrir no WhatsApp
                                    </Button>
                                    <Button variant="outlined" component="a" href={webLink} target="_blank" rel="noopener" onClick={markSent} disabled={!text.trim()} startIcon={<IconWorld size={18} />}>
                                        WhatsApp Web
                                    </Button>
                                    <Tooltip title={copied ? 'Copiada!' : 'Copiar o texto'}>
                                        <Button variant="text" onClick={copy} disabled={!text.trim()} startIcon={copied ? <IconCheck size={18} /> : <IconCopy size={18} />}>
                                            {copied ? 'Copiada' : 'Copiar'}
                                        </Button>
                                    </Tooltip>
                                </Stack>
                            </Stack>

                            {/* Prévia */}
                            <Box>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Como o cliente vai ver</Typography>
                                <Box sx={{ mt: 1, borderRadius: 2, overflow: 'hidden', border: '1px solid #E9EDEF' }}>
                                    <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 1, bgcolor: '#008069', color: '#fff' }}>
                                        <IconBrandWhatsapp size={18} />
                                        <Typography sx={{ fontWeight: 700, fontSize: '0.86rem', color: '#fff' }} noWrap>{selected.title}</Typography>
                                    </Stack>
                                    <Box sx={{ p: 1.5, minHeight: 260, bgcolor: '#EFEAE2', backgroundImage: 'radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px)', backgroundSize: '18px 18px', display: 'flex', flexDirection: 'column' }}>
                                        {text.trim() ? (
                                            <Box sx={{ alignSelf: 'flex-end', maxWidth: '92%', px: 1, py: 0.75, borderRadius: 1.5, borderTopRightRadius: 0, bgcolor: '#D9FDD3', color: '#111B21', boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>
                                                <Typography sx={{ fontSize: '0.84rem', lineHeight: 1.4, whiteSpace: 'pre-line', wordBreak: 'break-word', color: '#111B21' }}>{text}</Typography>
                                                <Typography sx={{ fontSize: '0.64rem', color: '#667781', textAlign: 'right', mt: 0.25 }}>
                                                    {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ✓✓
                                                </Typography>
                                            </Box>
                                        ) : (
                                            <Typography sx={{ m: 'auto', fontSize: '0.8rem', color: '#667781' }}>Escreva ou escolha um modelo.</Typography>
                                        )}
                                    </Box>
                                </Box>
                            </Box>
                        </Box>
                    )}
                </Paper>
            </Box>
        </Stack>
    );
}
