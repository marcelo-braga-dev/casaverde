import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Drawer,
    IconButton,
    Stack,
    Tooltip,
    Typography,
    alpha,
} from '@mui/material';
import {
    IconAlertTriangle,
    IconBarcode,
    IconBrandWhatsapp,
    IconCheck,
    IconCopy,
    IconExternalLink,
    IconFileText,
    IconHistory,
    IconQrcode,
    IconRefresh,
    IconSettings,
    IconX,
} from '@tabler/icons-react';

const STATUS_COLORS = { draft: '#64748B', open: '#2563EB', overdue: '#DC2626', paid: '#16A34A', cancelled: '#94A3B8' };

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function useCopy() {
    const [copied, setCopied] = useState(null);
    const copy = async (key, text) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(key);
            setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
        } catch { /* navegador sem permissão */ }
    };
    return [copied, copy];
}

function Section({ title, icon: Icon, children, action }) {
    return (
        <Box>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ color: 'text.secondary' }}>
                    {Icon && <Icon size={16} />}
                    <Typography sx={{ fontSize: '0.74rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</Typography>
                </Stack>
                {action}
            </Stack>
            {children}
        </Box>
    );
}

function Row({ label, value, strong, tone }) {
    return (
        <Stack direction="row" justifyContent="space-between" sx={{ py: 0.5 }}>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            <Typography variant="body2" sx={{ fontWeight: strong ? 900 : 600, color: tone }}>{value}</Typography>
        </Stack>
    );
}

function CodeBox({ label, value, copied, onCopy, id }) {
    return (
        <Box sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.02) }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary' }}>{label}</Typography>
                <Button size="small" onClick={() => onCopy(id, value)} startIcon={copied === id ? <IconCheck size={15} /> : <IconCopy size={15} />} color={copied === id ? 'success' : 'primary'}>
                    {copied === id ? 'Copiado' : 'Copiar'}
                </Button>
            </Stack>
            <Typography sx={{ fontFamily: 'monospace', fontSize: '0.74rem', wordBreak: 'break-all', color: 'text.primary', lineHeight: 1.4 }}>
                {value.length > 120 ? `${value.slice(0, 120)}…` : value}
            </Typography>
        </Box>
    );
}

/**
 * Painel lateral da cobrança: valores, boleto/Pix ativo (com código, PDF e ações), tentativas
 * anteriores e histórico. intent="pix" | "boleto" abre já pedindo para gerar.
 */
export default function ChargePanelDrawer({ chargeId, intent = null, onClose }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [busy, setBusy] = useState(false);
    const [copied, copy] = useCopy();
    const intentUsed = useRef(false);

    const load = useCallback(() => {
        if (!chargeId) return;
        setLoading(true);
        setError(null);
        window.axios.get(route('admin.financeiro.cobrancas.painel', chargeId))
            .then(({ data: payload }) => setData(payload))
            .catch(() => setError('Não foi possível carregar a cobrança.'))
            .finally(() => setLoading(false));
    }, [chargeId]);

    useEffect(() => {
        setData(null);
        setConfirm(null);
        intentUsed.current = false;
        load();
    }, [load]);

    // O atalho "Gerar Pix" do cartão abre o painel já pedindo confirmação, uma vez só.
    useEffect(() => {
        if (!data || !intent || intentUsed.current) return;
        intentUsed.current = true;
        if (data.can.generate && (intent === 'pix' || data.can.boleto)) setConfirm({ type: 'generate', method: intent });
    }, [data, intent]);

    // Depois de cada ação: recarrega a página por trás (quadro/lista) e o próprio painel.
    const run = (method, url, payload = {}) => {
        setBusy(true);
        router[method](url, payload, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => { setBusy(false); setConfirm(null); load(); },
        });
    };

    const charge = data?.charge;
    const slip = data?.active_slip;
    const previous = data?.slips?.filter((item) => !item.active) ?? [];
    const lastExpired = previous.find((item) => item.status === 'expired');
    const payable = charge && ['open', 'overdue'].includes(charge.status);
    const color = charge ? STATUS_COLORS[charge.status] ?? '#64748B' : '#64748B';

    const confirmText = () => {
        if (!confirm || !charge) return {};
        if (confirm.type === 'generate') {
            const label = confirm.method === 'boleto' ? 'boleto' : 'Pix';
            return {
                title: `Gerar ${label}`,
                message: `Gerar ${label} de ${money(charge.final_amount)} para ${charge.client_name} no Mercado Pago?${confirm.method === 'boleto' ? ' O boleto leva alguns minutos para ser registrado no banco.' : ''}`,
                label: `Gerar ${label}`,
                onConfirm: () => run('post', route('admin.financeiro.pagamentos.generate-from-charge', charge.id), { provider: 'mercado_pago', payment_method: confirm.method, stay: true }),
            };
        }
        return {
            title: 'Cancelar boleto/Pix',
            message: 'O boleto/Pix é cancelado no Mercado Pago e o cliente não consegue mais pagar por ele. A cobrança continua em aberto para gerar um novo.',
            label: 'Cancelar boleto/Pix',
            danger: true,
            onConfirm: () => run('post', route('admin.financeiro.pagamentos.cancel', slip.id)),
        };
    };
    const dialog = confirmText();

    return (
        <Drawer
            anchor="right"
            open={Boolean(chargeId)}
            onClose={onClose}
            PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, maxWidth: '100%', display: 'flex', flexDirection: 'column', pb: 'var(--cv-demo-dock, 0px)' } }}
        >
            <Stack direction="row" alignItems="flex-start" gap={1.5} sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider', borderTop: `4px solid ${color}` }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                        Cobrança #{chargeId}{charge?.reference_label ? ` · competência ${charge.reference_label}` : ''}
                    </Typography>
                    <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', lineHeight: 1.3 }}>{charge?.client_name ?? 'Carregando…'}</Typography>
                    {charge && (
                        <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 0.75 }} flexWrap="wrap">
                            <Chip size="small" label={charge.status_label} sx={{ fontWeight: 800, bgcolor: alpha(color, 0.14), color }} />
                            {charge.consultor && <Typography variant="caption" color="text.secondary">Consultor: {charge.consultor}</Typography>}
                        </Stack>
                    )}
                </Box>
                <IconButton onClick={onClose} aria-label="Fechar"><IconX size={20} /></IconButton>
            </Stack>

            <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
                {loading && !data && <Stack alignItems="center" sx={{ py: 8 }}><CircularProgress size={28} /></Stack>}
                {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>Tentar de novo</Button>}>{error}</Alert>}

                {charge && (
                    <Stack gap={3}>
                        {/* Valores */}
                        <Box>
                            <Stack direction="row" alignItems="baseline" justifyContent="space-between">
                                <Typography sx={{ fontSize: '1.9rem', fontWeight: 900 }}>{money(charge.final_amount)}</Typography>
                                {charge.due_date && (
                                    <Typography sx={{ fontWeight: 800, color: charge.status === 'paid' ? 'success.main' : charge.days_to_due < 0 ? 'error.main' : charge.days_to_due <= 5 ? 'warning.dark' : 'text.secondary' }}>
                                        {charge.status === 'paid'
                                            ? `Paga em ${charge.paid_at ?? '—'}`
                                            : charge.days_to_due < 0
                                                ? `Venceu em ${charge.due_date}`
                                                : `Vence em ${charge.due_date}`}
                                    </Typography>
                                )}
                            </Stack>
                            <Box sx={{ mt: 1, p: 1.5, borderRadius: 1.5, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.03) }}>
                                <Row label="Energia (fatura)" value={money(charge.original_amount)} />
                                {charge.discount_amount > 0 && <Row label={`Desconto (${charge.discount_percent}%)`} value={`− ${money(charge.discount_amount)}`} tone="success.main" />}
                                {charge.manual_discount_amount > 0 && <Row label="Desconto manual" value={`− ${money(charge.manual_discount_amount)}`} tone="success.main" />}
                                {charge.manual_addition_amount > 0 && <Row label="Acréscimo manual" value={`+ ${money(charge.manual_addition_amount)}`} />}
                                <Divider sx={{ my: 0.5 }} />
                                <Row label="Total a pagar" value={money(charge.final_amount)} strong />
                            </Box>
                        </Box>

                        {/* Pagamento */}
                        <Section title="Pagamento" icon={IconQrcode} action={slip?.can_sync && (
                            <Tooltip title="Consultar o Mercado Pago agora">
                                <span>
                                    <Button size="small" startIcon={<IconRefresh size={15} />} disabled={busy} onClick={() => run('post', route('admin.financeiro.pagamentos.sync', slip.id))}>Sincronizar</Button>
                                </span>
                            </Tooltip>
                        )}>
                            {slip ? (
                                <Stack gap={1.25}>
                                    <Stack direction="row" alignItems="center" gap={1}>
                                        <Chip size="small" icon={slip.method === 'boleto' ? <IconBarcode size={15} /> : <IconQrcode size={15} />} label={slip.method === 'boleto' ? 'Boleto' : 'Pix'} color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{slip.status_label}</Typography>
                                        {slip.due_date && <Typography variant="caption" color="text.secondary">· vence {slip.due_date}</Typography>}
                                    </Stack>
                                    {slip.pix_copy_paste && <CodeBox id="pix" label="Pix copia e cola" value={slip.pix_copy_paste} copied={copied} onCopy={copy} />}
                                    {slip.digitable_line && <CodeBox id="line" label="Linha digitável" value={slip.digitable_line} copied={copied} onCopy={copy} />}
                                    <Stack direction="row" gap={1} flexWrap="wrap">
                                        {slip.has_pdf && (
                                            <Button size="small" variant="outlined" component="a" href={route('admin.financeiro.pagamentos.boleto-pdf', slip.id)} target="_blank" rel="noopener" startIcon={<IconFileText size={16} />}>Boleto (PDF)</Button>
                                        )}
                                        {slip.checkout_url && (
                                            <Button size="small" variant="outlined" component="a" href={slip.checkout_url} target="_blank" rel="noopener" startIcon={<IconExternalLink size={16} />}>Link de pagamento</Button>
                                        )}
                                        {slip.can_cancel && (
                                            <Button size="small" color="error" disabled={busy} onClick={() => setConfirm({ type: 'cancel' })}>Cancelar boleto/Pix</Button>
                                        )}
                                    </Stack>
                                </Stack>
                            ) : payable ? (
                                <Stack gap={1.25}>
                                    <Alert severity={lastExpired ? 'error' : 'warning'} icon={<IconAlertTriangle size={20} />}>
                                        {lastExpired
                                            ? `O boleto/Pix anterior venceu em ${lastExpired.due_date}. Gere um novo para o cliente conseguir pagar.`
                                            : 'Esta cobrança ainda não tem forma de pagamento. Gere um Pix ou boleto para enviar ao cliente.'}
                                    </Alert>
                                    <Stack direction="row" gap={1}>
                                        <Button variant="contained" disabled={busy} startIcon={<IconQrcode size={18} />} onClick={() => setConfirm({ type: 'generate', method: 'pix' })}>Gerar Pix</Button>
                                        <Tooltip title={data.can.boleto ? '' : 'O cliente não tem endereço cadastrado (exigido pelo Mercado Pago para boleto).'}>
                                            <span>
                                                <Button variant="outlined" disabled={busy || !data.can.boleto} startIcon={<IconBarcode size={18} />} onClick={() => setConfirm({ type: 'generate', method: 'boleto' })}>Gerar boleto</Button>
                                            </span>
                                        </Tooltip>
                                    </Stack>
                                </Stack>
                            ) : (
                                <Typography variant="body2" color="text.secondary">
                                    {charge.status === 'draft' && 'Rascunho: abra a cobrança no quadro para poder gerar o Pix ou boleto.'}
                                    {charge.status === 'paid' && 'Cobrança paga.'}
                                    {charge.status === 'cancelled' && 'Cobrança cancelada.'}
                                </Typography>
                            )}
                        </Section>

                        {previous.length > 0 && (
                            <Section title={`Tentativas anteriores · ${previous.length}`} icon={IconBarcode}>
                                <Stack divider={<Divider flexItem />} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
                                    {previous.map((item) => (
                                        <Stack key={item.id} direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 1 }}>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                    {item.method === 'boleto' ? 'Boleto' : 'Pix'} #{item.id} · {money(item.amount)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap title={item.error ?? ''}>
                                                    {item.generated_at ? `Gerado em ${item.generated_at}` : ''}{item.error ? ` · ${item.error}` : ''}
                                                </Typography>
                                            </Box>
                                            <Chip size="small" label={item.status_label} color={item.status === 'paid' ? 'success' : item.status === 'cancelled' ? 'default' : 'error'} variant="outlined" sx={{ fontWeight: 700 }} />
                                            <Tooltip title="Detalhes técnicos">
                                                <IconButton size="small" component={Link} href={route('admin.financeiro.pagamentos.show', item.id)}><IconSettings size={16} /></IconButton>
                                            </Tooltip>
                                        </Stack>
                                    ))}
                                </Stack>
                            </Section>
                        )}

                        {data.history.length > 0 && (
                            <Section title="Histórico" icon={IconHistory}>
                                <Stack gap={1.25} sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: 'divider' }}>
                                    {data.history.map((item) => (
                                        <Box key={item.id}>
                                            <Typography variant="body2">{item.description}</Typography>
                                            <Typography variant="caption" color="text.secondary">{item.at}{item.user ? ` · ${item.user}` : ''}</Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Section>
                        )}
                    </Stack>
                )}
            </Box>

            {charge && (
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ px: 2.5, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                    {charge.status !== 'cancelled' && (
                        <Button
                            size="small"
                            component={Link}
                            href={route('auth.ferramentas.whatsapp.envios.index', { item: `charge-${charge.id}`, contato: `cliente-${charge.client_id}` })}
                            startIcon={<IconBrandWhatsapp size={17} />}
                            sx={{ color: '#00805F' }}
                        >
                            Mensagem no WhatsApp
                        </Button>
                    )}
                    {slip && (
                        <Button size="small" component={Link} href={route('admin.financeiro.pagamentos.show', slip.id)} startIcon={<IconSettings size={16} />}>Detalhes técnicos</Button>
                    )}
                    <Button size="small" variant="outlined" component={Link} href={route('admin.financeiro.cobrancas.show', charge.id)} endIcon={<IconExternalLink size={15} />} sx={{ ml: 'auto' }}>
                        Página da cobrança
                    </Button>
                </Stack>
            )}

            <Dialog open={Boolean(confirm && dialog.title)} onClose={() => !busy && setConfirm(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ fontWeight: 900 }}>{dialog.title}</DialogTitle>
                <DialogContent><Typography color="text.secondary">{dialog.message}</Typography></DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setConfirm(null)} disabled={busy}>Voltar</Button>
                    <Button variant="contained" color={dialog.danger ? 'error' : 'primary'} disabled={busy} onClick={dialog.onConfirm} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}>
                        {dialog.label}
                    </Button>
                </DialogActions>
            </Dialog>
        </Drawer>
    );
}
