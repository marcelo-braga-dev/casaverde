import { useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Divider,
    Drawer,
    IconButton,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    Typography,
    alpha,
} from '@mui/material';
import {
    IconAlertTriangle,
    IconBrandWhatsapp,
    IconCalendarDue,
    IconChecks,
    IconClockHour4,
    IconCurrencyReal,
    IconFileText,
    IconPlugConnected,
    IconReceipt2,
    IconRobot,
    IconX,
} from '@tabler/icons-react';

const GREEN = '#00A884';

// Regras da prévia: o que dispara, qual modelo usa e o prazo. Só visual: nada é salvo nem enviado.
const DEFAULT_RULES = [
    { key: 'slip_issued', icon: IconReceipt2, color: '#2563EB', title: 'Boleto/Pix emitido', description: 'Envia os dados de pagamento assim que o boleto/Pix é gerado.', template: 'enviar_boleto', active: true },
    { key: 'due_reminder', icon: IconCalendarDue, color: '#D97706', title: 'Lembrete antes do vencimento', description: 'Avisa o cliente antes do vencimento da cobrança em aberto.', template: 'lembrete_vencimento', active: true, offset: 3, offsetLabel: 'Dias antes do vencimento' },
    { key: 'overdue', icon: IconAlertTriangle, color: '#DC2626', title: 'Cobrança vencida', description: 'Cobra depois do vencimento e repete enquanto a cobrança seguir vencida.', template: 'fatura_vencida', active: true, offset: 1, offsetLabel: 'Dias depois do vencimento', repeat: 5 },
    { key: 'payment_confirmed', icon: IconCurrencyReal, color: '#16A34A', title: 'Pagamento confirmado', description: 'Agradece assim que o pagamento é confirmado.', template: 'pagamento_confirmado', active: true },
    { key: 'proposal_follow_up', icon: IconFileText, color: '#7C3AED', title: 'Retorno sobre a proposta', description: 'Retoma o contato com quem recebeu proposta e ainda não fechou.', template: 'acompanhamento_proposta', active: false, offset: 3, offsetLabel: 'Dias depois da proposta' },
];

const RECENT = [
    { name: 'Mariana Lopes', rule: 'Pagamento confirmado', time: 'Hoje, 09:42', status: 'read' },
    { name: 'Padaria Pão Dourado', rule: 'Boleto/Pix emitido', time: 'Hoje, 09:15', status: 'read' },
    { name: 'Carlos Henrique Prado', rule: 'Cobrança vencida', time: 'Hoje, 08:00', status: 'delivered' },
    { name: 'Beatriz Nogueira', rule: 'Lembrete antes do vencimento', time: 'Hoje, 08:00', status: 'delivered' },
    { name: 'Restaurante Sabor da Serra', rule: 'Lembrete antes do vencimento', time: 'Hoje, 08:00', status: 'failed' },
    { name: 'Fazenda Boa Esperança', rule: 'Retorno sobre a proposta', time: 'Ontem, 10:00', status: 'read' },
];

const STATUS = {
    read: { label: 'Lida', color: '#027EB5', icon: IconChecks },
    delivered: { label: 'Entregue', color: '#667781', icon: IconChecks },
    failed: { label: 'Número inválido', color: '#DC2626', icon: IconAlertTriangle },
};

function Section({ title, children, action }) {
    return (
        <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 900, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</Typography>
                {action}
            </Stack>
            {children}
        </Box>
    );
}

export default function AutomationDrawer({ open, onClose, enabled, onToggle, templates }) {
    const [rules, setRules] = useState(DEFAULT_RULES);
    const [schedule, setSchedule] = useState({ from: '08:00', until: '19:00', weekends: false, limit: 200 });
    const [saved, setSaved] = useState(false);

    const templateOf = useMemo(() => Object.fromEntries(templates.map((item) => [item.key, item])), [templates]);
    const activeCount = rules.filter((rule) => rule.active).length;

    const updateRule = (key, changes) => setRules((current) => current.map((rule) => (rule.key === key ? { ...rule, ...changes } : rule)));

    const save = () => {
        setSaved(true);
        onClose();
    };

    return (
        <>
            <Drawer
                anchor="right"
                open={open}
                onClose={onClose}
                PaperProps={{ 'data-demo-allow': true, sx: { width: { xs: '100%', sm: 560 }, maxWidth: '100%', pb: 'var(--cv-demo-dock, 0px)' } }}
            >
                <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha(GREEN, 0.12), color: '#00805F' }}>
                        <IconRobot size={22} />
                    </Box>
                    <Box sx={{ flex: 1 }}>
                        <Stack direction="row" alignItems="center" gap={1}>
                            <Typography sx={{ fontWeight: 900, fontSize: '1.05rem' }}>Envio automático</Typography>
                            <Chip size="small" label="Simulação" sx={{ height: 20, fontSize: '0.66rem', fontWeight: 800, bgcolor: alpha(GREEN, 0.14), color: '#00805F' }} />
                        </Stack>
                        <Typography variant="body2" color="text.secondary">Mensagens enviadas sozinhas, na hora certa.</Typography>
                    </Box>
                    <IconButton onClick={onClose} aria-label="Fechar"><IconX size={20} /></IconButton>
                </Stack>

                <Stack gap={3} sx={{ p: 2.5, overflowY: 'auto', flex: 1 }}>
                    <Alert severity="info" icon={<IconBrandWhatsapp size={20} />}>
                        Prévia do envio automático. Ele passa a funcionar quando um motor de WhatsApp (como o GOWA) estiver conectado. Por enquanto as configurações não são salvas e nenhuma mensagem é enviada.
                    </Alert>

                    {/* Chave geral */}
                    <Paper variant="outlined" sx={{ p: 2, borderColor: enabled ? alpha(GREEN, 0.5) : 'divider', bgcolor: enabled ? alpha(GREEN, 0.04) : 'background.paper' }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
                            <Box>
                                <Typography sx={{ fontWeight: 800 }}>{enabled ? 'Envio automático ligado' : 'Envio automático desligado'}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {enabled ? `${activeCount} regra${activeCount === 1 ? '' : 's'} ativa${activeCount === 1 ? '' : 's'} · próxima execução às 14:00` : 'Nenhuma mensagem sai sem você clicar.'}
                                </Typography>
                            </Box>
                            <Switch checked={enabled} onChange={(event) => onToggle(event.target.checked)} color="success" />
                        </Stack>
                        {enabled && (
                            <Box sx={{ mt: 2, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                                {[['Enviadas hoje', '37'], ['Entregues', '35'], ['Lidas', '29']].map(([label, value]) => (
                                    <Box key={label} sx={{ p: 1.25, borderRadius: 1.5, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
                                        <Typography sx={{ fontSize: '1.2rem', fontWeight: 900 }}>{value}</Typography>
                                        <Typography variant="caption" color="text.secondary">{label}</Typography>
                                    </Box>
                                ))}
                            </Box>
                        )}
                    </Paper>

                    {/* Conexão */}
                    <Section title="Conexão">
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Stack direction="row" alignItems="center" gap={1.5}>
                                <Box sx={{ width: 38, height: 38, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: GREEN, color: '#fff' }}>
                                    <IconBrandWhatsapp size={22} />
                                </Box>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }}>Motor de WhatsApp</Typography>
                                    <Typography variant="body2" color="text.secondary" noWrap>Número +55 41 9 0000-0000 · conectado por QR code</Typography>
                                </Box>
                                <Chip size="small" icon={<IconPlugConnected size={14} />} label="Conectado" color="success" variant="outlined" sx={{ fontWeight: 700 }} />
                            </Stack>
                        </Paper>
                    </Section>

                    {/* Horário */}
                    <Section title="Quando enviar">
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                                <TextField size="small" type="time" label="Das" value={schedule.from} onChange={(event) => setSchedule({ ...schedule, from: event.target.value })} InputLabelProps={{ shrink: true }} />
                                <TextField size="small" type="time" label="Até" value={schedule.until} onChange={(event) => setSchedule({ ...schedule, until: event.target.value })} InputLabelProps={{ shrink: true }} />
                                <TextField size="small" type="number" label="Limite por dia" value={schedule.limit} onChange={(event) => setSchedule({ ...schedule, limit: event.target.value })} InputLabelProps={{ shrink: true }} />
                            </Box>
                            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 1.5 }}>
                                <Stack direction="row" alignItems="center" gap={1} sx={{ color: 'text.secondary' }}>
                                    <IconClockHour4 size={16} />
                                    <Typography variant="body2">Enviar também aos sábados e domingos</Typography>
                                </Stack>
                                <Switch size="small" checked={schedule.weekends} onChange={(event) => setSchedule({ ...schedule, weekends: event.target.checked })} />
                            </Stack>
                        </Paper>
                    </Section>

                    {/* Regras */}
                    <Section title={`Regras · ${activeCount} de ${rules.length} ativas`}>
                        <Stack gap={1.25}>
                            {rules.map((rule) => {
                                const Icon = rule.icon;
                                const template = templateOf[rule.template];
                                return (
                                    <Paper key={rule.key} variant="outlined" sx={{ p: 1.75, opacity: rule.active ? 1 : 0.7, borderLeft: `3px solid ${rule.active ? rule.color : 'transparent'}` }}>
                                        <Stack direction="row" alignItems="flex-start" gap={1.25}>
                                            <Box sx={{ width: 34, height: 34, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha(rule.color, 0.12), color: rule.color, flexShrink: 0 }}>
                                                <Icon size={18} />
                                            </Box>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 800, fontSize: '0.92rem' }}>{rule.title}</Typography>
                                                <Typography variant="body2" color="text.secondary">{rule.description}</Typography>
                                            </Box>
                                            <Switch checked={rule.active} onChange={(event) => updateRule(rule.key, { active: event.target.checked })} color="success" />
                                        </Stack>

                                        {rule.active && (
                                            <Stack gap={1.25} sx={{ mt: 1.5, pl: { sm: 5.75 } }}>
                                                <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: '1fr', sm: rule.offset !== undefined ? '1.6fr 1fr' : '1fr' } }}>
                                                    <TextField select size="small" label="Modelo" value={rule.template} onChange={(event) => updateRule(rule.key, { template: event.target.value })}>
                                                        {templates.map((item) => <MenuItem key={item.key} value={item.key}>{item.name}</MenuItem>)}
                                                        {!templateOf[rule.template] && <MenuItem value={rule.template}>{rule.template}</MenuItem>}
                                                    </TextField>
                                                    {rule.offset !== undefined && (
                                                        <TextField size="small" type="number" label={rule.offsetLabel} value={rule.offset} onChange={(event) => updateRule(rule.key, { offset: event.target.value })} InputLabelProps={{ shrink: true }} />
                                                    )}
                                                </Box>
                                                {rule.repeat !== undefined && (
                                                    <TextField size="small" type="number" label="Repetir a cada (dias) enquanto vencida" value={rule.repeat} onChange={(event) => updateRule(rule.key, { repeat: event.target.value })} InputLabelProps={{ shrink: true }} sx={{ maxWidth: 280 }} />
                                                )}
                                                {template && (
                                                    <Box sx={{ p: 1.25, borderRadius: 1.5, bgcolor: '#EFEAE2' }}>
                                                        <Box sx={{ ml: 'auto', maxWidth: '95%', px: 1, py: 0.75, borderRadius: 1.5, borderTopRightRadius: 0, bgcolor: '#D9FDD3', color: '#111B21' }}>
                                                            <Typography sx={{ fontSize: '0.78rem', whiteSpace: 'pre-line', color: '#111B21', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                                                {template.message}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                )}
                                            </Stack>
                                        )}
                                    </Paper>
                                );
                            })}
                        </Stack>
                    </Section>

                    {/* Últimos envios */}
                    <Section title="Últimos envios automáticos">
                        <Paper variant="outlined">
                            {RECENT.map((item, index) => {
                                const status = STATUS[item.status];
                                const StatusIcon = status.icon;
                                return (
                                    <Box key={item.name + item.time}>
                                        {index > 0 && <Divider />}
                                        <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: 2, py: 1.25 }}>
                                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: '0.86rem' }} noWrap>{item.name}</Typography>
                                                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{item.rule} · {item.time}</Typography>
                                            </Box>
                                            <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: status.color, flexShrink: 0 }}>
                                                <StatusIcon size={16} />
                                                <Typography variant="caption" sx={{ fontWeight: 700 }}>{status.label}</Typography>
                                            </Stack>
                                        </Stack>
                                    </Box>
                                );
                            })}
                        </Paper>
                    </Section>
                </Stack>

                <Stack direction="row" justifyContent="flex-end" gap={1} sx={{ px: 2.5, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button variant="contained" onClick={save} sx={{ bgcolor: GREEN, '&:hover': { bgcolor: '#008F72' } }}>Salvar configuração</Button>
                </Stack>
            </Drawer>

            <Snackbar open={saved} autoHideDuration={4000} onClose={() => setSaved(false)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
                <Alert severity="success" variant="filled" onClose={() => setSaved(false)}>Configuração salva (simulação, nada foi gravado).</Alert>
            </Snackbar>
        </>
    );
}
