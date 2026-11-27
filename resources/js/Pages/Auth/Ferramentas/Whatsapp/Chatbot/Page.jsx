import { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    Alert,
    Box,
    Button,
    Chip,
    InputAdornment,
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
    IconClockPause,
    IconCopy,
    IconHandStop,
    IconMessageBolt,
    IconSearch,
    IconSlash,
    IconSparkles,
} from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import useBrandName from '@/Hooks/useBrandName';
import { AUTOMATIC_MESSAGES, CATEGORIES, QUICK_REPLIES } from './quickReplies';

const withBrand = (text, brand) => text.replaceAll('{marca}', brand);

function useCopy() {
    const [copied, setCopied] = useState(null);
    const copy = async (key, text) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(key);
            setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
        } catch { /* navegador sem permissão de área de transferência */ }
    };
    return [copied, copy];
}

function CopyButton({ id, text, copied, onCopy, label = 'Copiar' }) {
    const done = copied === id;
    return (
        <Button size="small" variant={done ? 'contained' : 'outlined'} color={done ? 'success' : 'inherit'} onClick={() => onCopy(id, text)} startIcon={done ? <IconCheck size={16} /> : <IconCopy size={16} />}>
            {done ? 'Copiado' : label}
        </Button>
    );
}

export default function QuickRepliesPage() {
    const brand = useBrandName();
    const [category, setCategory] = useState('');
    const [search, setSearch] = useState('');
    const [copied, copy] = useCopy();

    const replies = useMemo(() => {
        const term = search.trim().toLowerCase();
        return QUICK_REPLIES
            .map((reply) => ({ ...reply, answer: withBrand(reply.answer, brand) }))
            .filter((reply) => (!category || reply.category === category)
                && (!term || `${reply.question} ${reply.answer} ${reply.shortcut}`.toLowerCase().includes(term)));
    }, [category, search, brand]);

    const categoryOf = (key) => CATEGORIES.find((item) => item.key === key);

    return (
        <Layout
            titlePage="Respostas Rápidas"
            menu="whatsapp"
            subMenu="whatsapp-chatbot"
            subtitle="Respostas prontas para as dúvidas mais comuns dos clientes. Copie, envie ou cadastre como atalho no WhatsApp Business."
        >
            <Stack gap={2.5}>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.3fr) minmax(0, 1fr)' } }}>
                    <Paper variant="outlined" sx={{ p: 2.5 }}>
                        <Stack direction="row" gap={1.5} alignItems="flex-start">
                            <Box sx={{ width: 42, height: 42, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha('#00A884', 0.12), color: '#00805F', flexShrink: 0 }}>
                                <IconSlash size={22} />
                            </Box>
                            <Box>
                                <Typography sx={{ fontWeight: 800 }}>Use como atalho no WhatsApp Business</Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                    No app gratuito WhatsApp Business, abra <strong>Ferramentas comerciais › Respostas rápidas</strong> e cadastre cada resposta com o atalho sugerido.
                                    Na conversa, é só digitar <strong>/</strong> e escolher, por exemplo <Chip size="small" label="/segundavia" sx={{ height: 20, fontFamily: 'monospace' }} />.
                                </Typography>
                            </Box>
                        </Stack>
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 2.5, bgcolor: alpha('#7C3AED', 0.04), borderColor: alpha('#7C3AED', 0.25) }}>
                        <Stack direction="row" gap={1.5} alignItems="flex-start">
                            <Box sx={{ width: 42, height: 42, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha('#7C3AED', 0.12), color: '#7C3AED', flexShrink: 0 }}>
                                <IconSparkles size={22} />
                            </Box>
                            <Box>
                                <Typography sx={{ fontWeight: 800 }}>Robô de atendimento</Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                    Respostas 100% automáticas, com segunda via, Pix e economia direto do sistema, exigem a integração com a API do WhatsApp Business.
                                </Typography>
                                <Button size="small" component={Link} href={route('auth.ferramentas.whatsapp.chat.index')} sx={{ mt: 1, px: 0 }} endIcon={<IconBrandWhatsapp size={16} />}>
                                    Ver a prévia da integração
                                </Button>
                            </Box>
                        </Stack>
                    </Paper>
                </Box>

                <Box>
                    <Typography sx={{ fontWeight: 800, mb: 1.25 }}>Mensagens automáticas do WhatsApp Business</Typography>
                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
                        {AUTOMATIC_MESSAGES.map((message) => {
                            const text = withBrand(message.text, brand);
                            const Icon = message.key === 'greeting' ? IconHandStop : IconClockPause;
                            return (
                                <Paper key={message.key} variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                                    <Stack direction="row" alignItems="center" gap={1}>
                                        <Icon size={20} color="#00805F" />
                                        <Typography sx={{ fontWeight: 800 }}>{message.title}</Typography>
                                    </Stack>
                                    <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#EFEAE2', flex: 1 }}>
                                        <Box sx={{ px: 1.25, py: 1, borderRadius: 1.5, borderTopLeftRadius: 0, bgcolor: '#fff', color: '#111B21', maxWidth: '95%', boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>
                                            <Typography sx={{ fontSize: '0.84rem', whiteSpace: 'pre-line', color: '#111B21' }}>{text}</Typography>
                                        </Box>
                                    </Box>
                                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                                        <Typography variant="caption" color="text.secondary">{message.where}</Typography>
                                        <CopyButton id={message.key} text={text} copied={copied} onCopy={copy} />
                                    </Stack>
                                </Paper>
                            );
                        })}
                    </Box>
                </Box>

                <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ md: 'center' }}>
                        <TextField
                            size="small"
                            placeholder="Buscar dúvida, palavra ou atalho"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            sx={{ flex: 1, maxWidth: { md: 380 } }}
                            InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
                        />
                        <Stack direction="row" gap={0.75} flexWrap="wrap">
                            <Chip label={`Todas · ${QUICK_REPLIES.length}`} onClick={() => setCategory('')} variant={category ? 'outlined' : 'filled'} sx={{ fontWeight: 700 }} />
                            {CATEGORIES.map((item) => (
                                <Chip
                                    key={item.key}
                                    label={item.label}
                                    onClick={() => setCategory(item.key)}
                                    variant={category === item.key ? 'filled' : 'outlined'}
                                    sx={{ fontWeight: 700, ...(category === item.key ? { bgcolor: alpha(item.color, 0.14), color: item.color } : {}) }}
                                />
                            ))}
                        </Stack>
                    </Stack>
                </Paper>

                {replies.length === 0 && <Alert severity="info">Nenhuma resposta encontrada para essa busca.</Alert>}

                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } }}>
                    {replies.map((reply) => {
                        const cat = categoryOf(reply.category);
                        return (
                            <Paper key={reply.shortcut} variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25, borderTop: `3px solid ${cat.color}` }}>
                                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                    <Chip size="small" label={cat.label} sx={{ height: 22, fontWeight: 800, bgcolor: alpha(cat.color, 0.12), color: cat.color }} />
                                    <Tooltip title="Atalho sugerido para o WhatsApp Business">
                                        <Typography sx={{ fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 700, color: 'text.secondary' }}>{reply.shortcut}</Typography>
                                    </Tooltip>
                                </Stack>
                                <Stack direction="row" gap={1} alignItems="flex-start">
                                    <IconMessageBolt size={18} style={{ flexShrink: 0, marginTop: 2, opacity: 0.6 }} />
                                    <Typography sx={{ fontWeight: 800, fontSize: '0.95rem' }}>{reply.question}</Typography>
                                </Stack>
                                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line', flex: 1 }}>{reply.answer}</Typography>
                                <Stack direction="row" gap={1} justifyContent="flex-end">
                                    <CopyButton id={reply.shortcut} text={reply.answer} copied={copied} onCopy={copy} />
                                    <Button
                                        size="small"
                                        variant="contained"
                                        component="a"
                                        href={`https://api.whatsapp.com/send?text=${encodeURIComponent(reply.answer)}`}
                                        target="_blank"
                                        rel="noopener"
                                        startIcon={<IconBrandWhatsapp size={16} />}
                                        sx={{ bgcolor: '#00A884', '&:hover': { bgcolor: '#008F72' } }}
                                    >
                                        Enviar
                                    </Button>
                                </Stack>
                            </Paper>
                        );
                    })}
                </Box>
            </Stack>
        </Layout>
    );
}
