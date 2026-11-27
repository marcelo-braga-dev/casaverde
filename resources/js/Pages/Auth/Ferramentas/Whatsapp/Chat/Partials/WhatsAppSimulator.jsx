import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Badge, Box, Chip, IconButton, InputBase, Stack, Tooltip, Typography } from '@mui/material';
import {
    IconArrowLeft,
    IconBolt,
    IconCheck,
    IconChecks,
    IconCopy,
    IconDotsVertical,
    IconFileTypePdf,
    IconMoodSmile,
    IconPaperclip,
    IconPhoto,
    IconPlayerPlay,
    IconRobot,
    IconSearch,
    IconSend,
    IconSolarPanel,
    IconUser,
} from '@tabler/icons-react';
import useBrandName from '@/Hooks/useBrandName';
import { CONVERSATIONS, LABELS, botReply } from './simulatorData';

// Cores fixas da interface do WhatsApp: a prévia imita o app, inclusive no tema escuro do sistema.
const WA = {
    green: '#00A884',
    header: '#F0F2F5',
    chatBg: '#EFEAE2',
    outgoing: '#D9FDD3',
    incoming: '#FFFFFF',
    text: '#111B21',
    muted: '#667781',
    border: '#E9EDEF',
    tick: '#53BDEB',
};

const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const nowTime = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const withBrand = (text, brand) => (text ?? '').replaceAll('{marca}', brand);

function Bubble({ message, brand }) {
    if (message.from === 'system') {
        return (
            <Box sx={{ alignSelf: 'center', maxWidth: '85%', my: 0.5 }}>
                <Box sx={{ px: 1.5, py: 0.6, borderRadius: 1.5, bgcolor: '#FFF5C4', color: '#54656F', fontSize: '0.74rem', fontWeight: 600, textAlign: 'center', boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>
                    <IconBolt size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {withBrand(message.text, brand)}
                </Box>
            </Box>
        );
    }

    const outgoing = message.from !== 'client';
    const author = message.from === 'bot' ? 'Assistente virtual' : message.name;

    return (
        <Box sx={{ alignSelf: outgoing ? 'flex-end' : 'flex-start', maxWidth: { xs: '88%', md: '72%' } }}>
            <Box
                sx={{
                    position: 'relative', px: 1, pt: 0.6, pb: 0.4, borderRadius: 1.5,
                    bgcolor: outgoing ? WA.outgoing : WA.incoming, color: WA.text,
                    boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)',
                    borderTopRightRadius: outgoing ? 0 : 6, borderTopLeftRadius: outgoing ? 6 : 0,
                }}
            >
                {outgoing && author && (
                    <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: message.from === 'bot' ? '#7C3AED' : WA.green, fontSize: '0.72rem', fontWeight: 800, mb: 0.25 }}>
                        {message.from === 'bot' ? <IconRobot size={13} /> : <IconUser size={13} />}
                        {author}
                    </Stack>
                )}

                {message.type === 'document' && (
                    <Stack direction="row" alignItems="center" gap={1.25} sx={{ p: 1, mb: 0.5, borderRadius: 1, bgcolor: 'rgba(0,0,0,0.05)', minWidth: 220 }}>
                        <IconFileTypePdf size={32} color="#E5484D" />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: WA.text }} noWrap>{message.name}</Typography>
                            <Typography sx={{ fontSize: '0.7rem', color: WA.muted }}>PDF · {message.size}</Typography>
                        </Box>
                    </Stack>
                )}

                {message.type === 'image' && (
                    <Box sx={{ width: 220, height: 140, mb: 0.5, borderRadius: 1, display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg,#DCE3E8,#C7D1D8)', color: WA.muted }}>
                        <Stack alignItems="center" gap={0.5}>
                            <IconPhoto size={34} />
                            <Typography sx={{ fontSize: '0.72rem', color: WA.muted }}>{message.caption}</Typography>
                        </Stack>
                    </Box>
                )}

                {message.type === 'pix' && (
                    <Box sx={{ p: 1.25, mb: 0.5, borderRadius: 1, bgcolor: '#fff', border: `1px solid ${WA.border}`, minWidth: 240 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: WA.green }}>PIX COPIA E COLA</Typography>
                            <Typography sx={{ fontSize: '0.86rem', fontWeight: 800, color: WA.text }}>{message.value}</Typography>
                        </Stack>
                        <Typography sx={{ mt: 0.75, fontSize: '0.68rem', color: WA.muted, wordBreak: 'break-all', fontFamily: 'monospace', lineHeight: 1.35 }}>
                            {message.code.slice(0, 64)}…
                        </Typography>
                        <Stack direction="row" alignItems="center" justifyContent="center" gap={0.5} sx={{ mt: 1, pt: 0.75, borderTop: `1px solid ${WA.border}`, color: '#027EB5', fontSize: '0.78rem', fontWeight: 700 }}>
                            <IconCopy size={14} /> Copiar código
                        </Stack>
                    </Box>
                )}

                {message.text && (
                    <Typography sx={{ fontSize: '0.86rem', lineHeight: 1.4, whiteSpace: 'pre-line', color: WA.text, pr: 6 }}>
                        {withBrand(message.text, brand)}
                    </Typography>
                )}

                <Stack direction="row" alignItems="center" gap={0.25} sx={{ justifyContent: 'flex-end', mt: message.text ? -1.75 : 0, color: WA.muted, fontSize: '0.66rem' }}>
                    {message.time ?? ''}
                    {outgoing && <IconChecks size={15} color={WA.tick} />}
                </Stack>
            </Box>
        </Box>
    );
}

function TypingBubble() {
    return (
        <Box sx={{ alignSelf: 'flex-end', px: 1.5, py: 1, borderRadius: 1.5, borderTopRightRadius: 0, bgcolor: WA.outgoing, boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)' }}>
            <Stack direction="row" gap={0.5}>
                {[0, 1, 2].map((dot) => (
                    <Box
                        key={dot}
                        sx={{
                            width: 7, height: 7, borderRadius: '50%', bgcolor: WA.muted,
                            animation: 'waTyping 1.2s infinite', animationDelay: `${dot * 0.18}s`,
                            '@keyframes waTyping': { '0%, 60%, 100%': { opacity: 0.25, transform: 'translateY(0)' }, '30%': { opacity: 1, transform: 'translateY(-3px)' } },
                        }}
                    />
                ))}
            </Stack>
        </Box>
    );
}

function CrmPanel({ conversation }) {
    const { crm } = conversation;
    const label = LABELS[conversation.label];

    const Row = ({ title, value }) => (
        <Box>
            <Typography sx={{ fontSize: '0.68rem', fontWeight: 800, color: WA.muted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</Typography>
            <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: WA.text }}>{value}</Typography>
        </Box>
    );

    return (
        <Box sx={{ width: 280, flexShrink: 0, borderLeft: `1px solid ${WA.border}`, bgcolor: '#fff', display: { xs: 'none', lg: 'flex' }, flexDirection: 'column', overflowY: 'auto' }}>
            <Stack alignItems="center" gap={1} sx={{ p: 2.5, borderBottom: `1px solid ${WA.border}` }}>
                <Avatar sx={{ width: 64, height: 64, bgcolor: '#DFE5E7', color: '#54656F', fontWeight: 800 }}>{initials(conversation.name)}</Avatar>
                <Typography sx={{ fontWeight: 800, color: WA.text, textAlign: 'center' }}>{conversation.name}</Typography>
                <Typography sx={{ fontSize: '0.8rem', color: WA.muted }}>{conversation.phone}</Typography>
                <Chip size="small" label={label.label} sx={{ bgcolor: `${label.color}1F`, color: label.color, fontWeight: 800 }} />
            </Stack>
            <Stack gap={1.5} sx={{ p: 2 }}>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ color: WA.green }}>
                    <IconSolarPanel size={16} />
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 900, letterSpacing: '0.04em' }}>DADOS DO CRM</Typography>
                </Stack>
                <Row title={crm.type} value={crm.status} />
                <Row title="Unidade" value={crm.uc} />
                {crm.usina && <Row title="Usina" value={crm.usina} />}
                <Row title="Condição" value={crm.discount} />
                <Box sx={{ p: 1.5, borderRadius: 1.5, border: `1px solid ${WA.border}`, bgcolor: '#F7F8FA' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: WA.muted }}>{crm.charge.label}</Typography>
                        <Chip size="small" label={crm.charge.state} sx={{ height: 20, fontSize: '0.66rem', fontWeight: 800 }} />
                    </Stack>
                    <Typography sx={{ fontSize: '1.15rem', fontWeight: 900, color: WA.text, mt: 0.5 }}>{crm.charge.value}</Typography>
                    <Typography sx={{ fontSize: '0.74rem', color: WA.muted }}>{crm.charge.due}</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.78rem', color: '#15803D', fontWeight: 700 }}>{crm.savings}</Typography>
            </Stack>
        </Box>
    );
}

export default function WhatsAppSimulator() {
    const brand = useBrandName();
    const [activeId, setActiveId] = useState(CONVERSATIONS[0].id);
    const [extra, setExtra] = useState({});
    const [read, setRead] = useState({ [CONVERSATIONS[0].id]: true });
    const [draft, setDraft] = useState('');
    const [typing, setTyping] = useState(false);
    const [replay, setReplay] = useState(null);
    const [search, setSearch] = useState('');
    const [mobileChat, setMobileChat] = useState(false);
    const scrollRef = useRef(null);
    const timers = useRef([]);

    const conversation = CONVERSATIONS.find((item) => item.id === activeId);
    const allMessages = useMemo(() => [...conversation.messages, ...(extra[activeId] ?? [])], [conversation, extra, activeId]);
    const visible = replay === null ? allMessages : allMessages.slice(0, replay);

    const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    useEffect(() => clearTimers, []);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, [visible.length, typing, activeId]);

    const open = (id) => {
        clearTimers();
        setReplay(null);
        setTyping(false);
        setActiveId(id);
        setRead((current) => ({ ...current, [id]: true }));
        setMobileChat(true);
    };

    const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };

    const playConversation = () => {
        clearTimers();
        setReplay(0);
        let elapsed = 300;
        allMessages.forEach((message, index) => {
            const outgoing = message.from !== 'client';
            if (outgoing && message.from !== 'system') {
                later(() => setTyping(true), elapsed);
                elapsed += 900;
            }
            later(() => { setTyping(false); setReplay(index + 1); }, elapsed);
            elapsed += message.from === 'client' ? 1100 : 600;
        });
        later(() => setReplay(null), elapsed);
    };

    const send = (event) => {
        event?.preventDefault();
        const text = draft.trim();
        if (!text) return;
        clearTimers();
        setReplay(null);
        setDraft('');
        const id = activeId;
        setExtra((current) => ({ ...current, [id]: [...(current[id] ?? []), { from: 'client', text, time: nowTime() }] }));
        later(() => setTyping(true), 400);
        later(() => {
            setTyping(false);
            setExtra((current) => ({
                ...current,
                [id]: [...(current[id] ?? []), ...botReply(text).map((message) => ({ ...message, time: nowTime() }))],
            }));
        }, 1600);
    };

    const list = CONVERSATIONS.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <Box
            sx={{
                display: 'flex', height: { xs: 'calc(100vh - 230px - var(--cv-demo-dock, 0px))', md: 640 }, minHeight: 520,
                borderRadius: 2, overflow: 'hidden', border: `1px solid ${WA.border}`, bgcolor: '#fff',
                boxShadow: '0 12px 32px rgba(15,23,42,0.10)',
            }}
        >
            {/* Lista de conversas */}
            <Box sx={{ width: { xs: '100%', md: 340 }, flexShrink: 0, borderRight: `1px solid ${WA.border}`, display: { xs: mobileChat ? 'none' : 'flex', md: 'flex' }, flexDirection: 'column', bgcolor: '#fff' }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.25, bgcolor: WA.header }}>
                    <Stack direction="row" alignItems="center" gap={1.25}>
                        <Avatar sx={{ width: 38, height: 38, bgcolor: WA.green, fontSize: '0.85rem', fontWeight: 800 }}>{initials(brand)}</Avatar>
                        <Box>
                            <Typography sx={{ fontWeight: 800, fontSize: '0.92rem', color: WA.text }}>{brand}</Typography>
                            <Typography sx={{ fontSize: '0.7rem', color: WA.green, fontWeight: 700 }}>● Atendimento automático ligado</Typography>
                        </Box>
                    </Stack>
                    <IconDotsVertical size={20} color="#54656F" />
                </Stack>
                <Box sx={{ px: 1.5, py: 1 }}>
                    <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 0.6, borderRadius: 2, bgcolor: WA.header }}>
                        <IconSearch size={16} color={WA.muted} />
                        <InputBase placeholder="Pesquisar conversa" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ flex: 1, fontSize: '0.86rem', color: WA.text }} />
                    </Stack>
                </Box>
                <Box sx={{ overflowY: 'auto', flex: 1 }}>
                    {list.map((item) => {
                        const last = [...item.messages, ...(extra[item.id] ?? [])].filter((message) => message.from !== 'system').at(-1);
                        const label = LABELS[item.label];
                        const unread = read[item.id] ? 0 : item.unread;
                        return (
                            <Stack
                                key={item.id}
                                direction="row"
                                gap={1.5}
                                onClick={() => open(item.id)}
                                sx={{ px: 2, py: 1.25, cursor: 'pointer', bgcolor: item.id === activeId ? '#F0F2F5' : 'transparent', borderBottom: `1px solid ${WA.border}`, '&:hover': { bgcolor: '#F5F6F6' } }}
                            >
                                <Avatar sx={{ width: 46, height: 46, bgcolor: '#DFE5E7', color: '#54656F', fontWeight: 800, fontSize: '0.9rem' }}>{initials(item.name)}</Avatar>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={1}>
                                        <Typography sx={{ fontWeight: unread ? 800 : 600, fontSize: '0.92rem', color: WA.text }} noWrap>{item.name}</Typography>
                                        <Typography sx={{ fontSize: '0.7rem', color: unread ? WA.green : WA.muted, fontWeight: unread ? 800 : 400, flexShrink: 0 }}>{item.time}</Typography>
                                    </Stack>
                                    <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.25 }}>
                                        {last?.from !== 'client' && <IconChecks size={15} color={WA.tick} style={{ flexShrink: 0 }} />}
                                        <Typography sx={{ fontSize: '0.8rem', color: WA.muted, flex: 1 }} noWrap>
                                            {last?.type === 'document' ? `📄 ${last.name}` : last?.type === 'pix' ? '💠 Pix copia e cola' : last?.type === 'image' ? '📷 Foto' : withBrand(last?.text, brand)}
                                        </Typography>
                                        <Badge badgeContent={unread} sx={{ '& .MuiBadge-badge': { bgcolor: WA.green, color: '#fff', position: 'static', transform: 'none' } }} />
                                    </Stack>
                                    <Box sx={{ mt: 0.5, display: 'inline-block', px: 0.75, borderRadius: 1, bgcolor: `${label.color}1A`, color: label.color, fontSize: '0.64rem', fontWeight: 800 }}>
                                        {label.label}
                                    </Box>
                                </Box>
                            </Stack>
                        );
                    })}
                </Box>
            </Box>

            {/* Conversa aberta */}
            <Box sx={{ flex: 1, minWidth: 0, display: { xs: mobileChat ? 'flex' : 'none', md: 'flex' }, flexDirection: 'column' }}>
                <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2, py: 1, bgcolor: WA.header, borderBottom: `1px solid ${WA.border}` }}>
                    <IconButton size="small" onClick={() => setMobileChat(false)} sx={{ display: { md: 'none' }, color: '#54656F' }}>
                        <IconArrowLeft size={20} />
                    </IconButton>
                    <Avatar sx={{ width: 40, height: 40, bgcolor: '#DFE5E7', color: '#54656F', fontWeight: 800, fontSize: '0.85rem' }}>{initials(conversation.name)}</Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: '0.92rem', color: WA.text }} noWrap>{conversation.name}</Typography>
                        <Typography sx={{ fontSize: '0.72rem', color: WA.muted }} noWrap>{typing ? 'digitando…' : conversation.phone}</Typography>
                    </Box>
                    <Tooltip title="Reproduzir a conversa do início">
                        <IconButton size="small" onClick={playConversation} sx={{ color: WA.green, bgcolor: '#fff', '&:hover': { bgcolor: '#E7FCE3' } }}>
                            <IconPlayerPlay size={18} />
                        </IconButton>
                    </Tooltip>
                </Stack>

                <Box
                    ref={scrollRef}
                    sx={{
                        flex: 1, overflowY: 'auto', px: { xs: 1.5, md: 4 }, py: 2, display: 'flex', flexDirection: 'column', gap: 0.75,
                        bgcolor: WA.chatBg,
                        backgroundImage: 'radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                    }}
                >
                    <Box sx={{ alignSelf: 'center', px: 1.5, py: 0.5, mb: 1, borderRadius: 1.5, bgcolor: '#FFEECD', color: '#54656F', fontSize: '0.72rem', textAlign: 'center', maxWidth: 420 }}>
                        🔒 Conversa fictícia de demonstração. Nenhuma mensagem é enviada de verdade.
                    </Box>
                    {visible.map((message, index) => <Bubble key={`${activeId}-${index}`} message={message} brand={brand} />)}
                    {typing && <TypingBubble />}
                </Box>

                <Box component="form" onSubmit={send} sx={{ px: 1.5, py: 1, bgcolor: WA.header }}>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <IconMoodSmile size={24} color="#54656F" />
                        <IconPaperclip size={22} color="#54656F" />
                        <InputBase
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            placeholder="Escreva como se fosse o cliente (ex.: 1, segunda via, economia)"
                            sx={{ flex: 1, px: 1.5, py: 0.75, borderRadius: 2, bgcolor: '#fff', fontSize: '0.88rem', color: WA.text }}
                        />
                        <IconButton type="submit" disabled={!draft.trim()} sx={{ bgcolor: WA.green, color: '#fff', '&:hover': { bgcolor: '#008F72' }, '&.Mui-disabled': { bgcolor: '#B7C4C9', color: '#fff' } }}>
                            {draft.trim() ? <IconSend size={18} /> : <IconCheck size={18} />}
                        </IconButton>
                    </Stack>
                </Box>
            </Box>

            <CrmPanel conversation={conversation} />
        </Box>
    );
}
