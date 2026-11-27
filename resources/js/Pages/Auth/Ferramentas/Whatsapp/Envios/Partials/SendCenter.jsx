import { useEffect, useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    Alert,
    Box,
    ButtonBase,
    Button,
    Chip,
    InputAdornment,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Tooltip,
    Typography,
    alpha,
} from '@mui/material';
import {
    IconBrandWhatsapp,
    IconCheck,
    IconCircleCheck,
    IconCurrencyReal,
    IconAlertTriangle,
    IconCalendarDue,
    IconFileText,
    IconUsers,
    IconCopy,
    IconArrowRight,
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

// Modelos mostrados como atalho para cada situação, na ordem de relevância.
const SUGGESTED = {
    overdue: ['fatura_vencida', 'enviar_boleto', 'contato_geral'],
    due_soon: ['lembrete_vencimento', 'enviar_boleto', 'contato_geral'],
    paid: ['pagamento_confirmado', 'pesquisa_satisfacao', 'indicacao'],
    proposal: ['proposta_enviada', 'acompanhamento_proposta', 'solicitar_conta_luz'],
    cliente: ['contato_geral', 'solicitar_conta_luz', 'acompanhamento_proposta', 'documentos_pendentes', 'boas_vindas', 'pesquisa_satisfacao', 'indicacao'],
    produtor: ['contato_produtor', 'produtor_proposta', 'documentos_pendentes'],
};

// Modelo que já abre preenchido para um contato avulso, conforme o momento dele no funil.
function defaultTemplateFor(contact) {
    if (contact.type === 'produtor') {
        return ['lead', 'prospect'].includes(contact.status) ? 'produtor_proposta' : 'contato_produtor';
    }
    if (contact.status === 'prospect') return 'solicitar_conta_luz';
    if (['proposta_emitida', 'contrato_emitido'].includes(contact.status)) return 'acompanhamento_proposta';
    return 'contato_geral';
}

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

const GROUP_ICONS = { overdue: IconAlertTriangle, due_soon: IconCalendarDue, paid: IconCurrencyReal, proposal: IconFileText, contacts: IconUsers };

function GroupCards({ groups, queue, contacts, filter, sent, onSelect }) {
    const cards = [
        ...groups.map((group) => {
            const items = queue.filter((item) => item.group === group.key);
            const total = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
            return { ...group, pending: items.filter((item) => !sent.includes(item.key)).length, total };
        }),
        { key: 'contacts', label: 'Todos os contatos', color: '#475569', count: contacts.length, pending: null, total: 0 },
    ];

    return (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(5, minmax(0, 1fr))' } }}>
            {cards.map((card) => {
                const Icon = GROUP_ICONS[card.key] ?? IconUsers;
                const active = filter === card.key;
                return (
                    <ButtonBase
                        key={card.key}
                        onClick={() => onSelect(card.key)}
                        sx={{
                            p: 1.75, borderRadius: 2, textAlign: 'left', justifyContent: 'flex-start', alignItems: 'stretch',
                            border: '1px solid', borderColor: active ? card.color : 'divider',
                            bgcolor: active ? alpha(card.color, 0.06) : 'background.paper',
                            boxShadow: active ? `0 0 0 1px ${card.color}` : 'none',
                            transition: 'border-color 150ms, background-color 150ms',
                            '&:hover': { borderColor: card.color },
                        }}
                    >
                        <Stack gap={1} sx={{ width: '100%' }}>
                            <Stack direction="row" alignItems="center" justifyContent="space-between">
                                <Box sx={{ width: 34, height: 34, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha(card.color, 0.12), color: card.color }}>
                                    <Icon size={19} />
                                </Box>
                                <Typography sx={{ fontSize: '1.5rem', fontWeight: 900, lineHeight: 1 }}>{card.count}</Typography>
                            </Stack>
                            <Box>
                                <Typography sx={{ fontWeight: 800, fontSize: '0.86rem', lineHeight: 1.25 }}>{card.label}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {card.pending === null
                                        ? 'Mensagem livre'
                                        : card.count === 0
                                            ? 'Nada pendente'
                                            : `${card.pending} a enviar${card.total > 0 ? ` · ${formatMoney(card.total)}` : ''}`}
                                </Typography>
                            </Box>
                        </Stack>
                    </ButtonBase>
                );
            })}
        </Box>
    );
}

const contactItem = (contact, sender) => ({
    key: `${contact.type}-${contact.id}`,
    group: 'contacts',
    contact,
    title: contact.name,
    detail: contact.type === 'produtor' ? 'Produtor' : 'Cliente',
    template_key: defaultTemplateFor(contact),
    variables: { cliente_nome: contact.first_name, nome: contact.first_name, consultor_nome: contact.consultor_nome ?? sender.name },
    href: contact.href,
});

export default function SendCenter({ queue, groups, contacts, templates, sender, initialItem, initialContact }) {
    const initial = useMemo(() => {
        const fromQueue = initialItem && queue.find((item) => item.key === initialItem);
        if (fromQueue) return fromQueue;
        const contact = contacts.find((item) => [initialItem, initialContact].includes(`${item.type}-${item.id}`));
        return contact ? contactItem(contact, sender) : null;
    }, []);
    const [filter, setFilter] = useState(initial?.group ?? groups.find((group) => group.count > 0)?.key ?? 'contacts');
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
    const suggestions = selected
        ? (SUGGESTED[selected.group === 'contacts' ? selected.contact?.type : selected.group] ?? [])
            .map((key) => templates.find((item) => item.key === key))
            .filter(Boolean)
        : [];

    const applyTemplate = (key) => { setTemplateKey(key); setCustom(false); };

    const items = useMemo(() => {
        const term = search.trim().toLowerCase();
        const source = filter === 'contacts'
            ? contacts.map((contact) => contactItem(contact, sender))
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

    useEffect(() => { if (initial) select(initial); }, []);

    const nextItem = selected ? items.slice(items.findIndex((item) => item.key === selected.key) + 1).find((item) => !sent.includes(item.key)) : null;

    return (
        <Stack gap={2}>
            <GroupCards groups={groups} queue={queue} contacts={contacts} filter={filter} sent={sent} onSelect={(key) => { setFilter(key); setSearch(''); }} />

            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '380px minmax(0, 1fr)' } }}>
                {/* Fila */}
                <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', height: { lg: 660 }, overflow: 'hidden' }}>
                    <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Typography sx={{ fontWeight: 800, fontSize: '0.9rem' }}>
                            {filter === 'contacts' ? 'Todos os contatos' : groups.find((group) => group.key === filter)?.label}
                            <Typography component="span" sx={{ ml: 1, fontSize: '0.8rem', color: 'text.secondary', fontWeight: 600 }}>{items.length}</Typography>
                        </Typography>
                        <TextField
                            size="small"
                            fullWidth
                            placeholder="Buscar pelo nome"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            sx={{ mt: 1 }}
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
                                    <Stack direction="row" gap={0.5} sx={{ flexShrink: 0 }}>
                                        {selected.href && (
                                            <Button size="small" component={Link} href={selected.href} endIcon={<IconExternalLink size={15} />}>Abrir registro</Button>
                                        )}
                                        {nextItem && (
                                            <Button size="small" variant={sent.includes(selected.key) ? 'contained' : 'outlined'} onClick={() => select(nextItem)} endIcon={<IconArrowRight size={15} />}>
                                                Próximo da fila
                                            </Button>
                                        )}
                                    </Stack>
                                </Stack>

                                {suggestions.length > 0 && (
                                    <Box>
                                        <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                            Modelos sugeridos
                                        </Typography>
                                        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.75 }}>
                                            {suggestions.map((item) => {
                                                const active = item.key === templateKey && !custom;
                                                return (
                                                    <Chip
                                                        key={item.key}
                                                        label={item.name}
                                                        onClick={() => applyTemplate(item.key)}
                                                        icon={active ? <IconCheck size={15} /> : undefined}
                                                        color={active ? 'success' : 'default'}
                                                        variant={active ? 'filled' : 'outlined'}
                                                        sx={{ fontWeight: 700 }}
                                                    />
                                                );
                                            })}
                                        </Stack>
                                    </Box>
                                )}

                                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                                    <TextField size="small" label="Telefone (com DDD)" value={phone} onChange={(event) => setPhone(event.target.value)} helperText={digits ? `Envia para +${digits}` : 'Sem número: o WhatsApp pede para escolher o contato'} />
                                    <TextField select size="small" label="Todos os modelos" value={templateKey} onChange={(event) => applyTemplate(event.target.value)}>
                                        <MenuItem value="">Mensagem livre (em branco)</MenuItem>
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
