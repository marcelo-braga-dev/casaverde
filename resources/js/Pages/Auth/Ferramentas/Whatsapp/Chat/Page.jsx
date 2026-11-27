import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Box, Chip, Paper, Stack, Tab, Tabs, Typography, alpha } from '@mui/material';
import { IconBolt, IconHistory, IconReceipt2, IconRobot, IconSend, IconSparkles, IconUserShare } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import WhatsAppSimulator from './Partials/WhatsAppSimulator';
import SendCenter from './Partials/SendCenter';

const FEATURES = [
    { icon: IconRobot, title: 'Atendimento 24h', text: 'O assistente reconhece o cliente pelo telefone e responde segunda via, economia e status sem esperar ninguém.' },
    { icon: IconReceipt2, title: 'Cobrança no WhatsApp', text: 'Cobrança, PDF e Pix enviados assim que a fatura é aprovada, e a confirmação do pagamento chega na hora.' },
    { icon: IconUserShare, title: 'Passagem para o consultor', text: 'Quando o cliente pede, a conversa vai para o consultor da carteira com o histórico e os dados do CRM ao lado.' },
    { icon: IconHistory, title: 'Tudo registrado no CRM', text: 'Conversas, envios e respostas ficam no cadastro do cliente, junto de faturas, cobranças e contratos.' },
];

export default function WhatsAppChatPage(props) {
    const { demo } = usePage().props;
    const [tab, setTab] = useState(demo?.enabled ? 'preview' : 'send');

    return (
        <Layout
            titlePage="Chat WhatsApp"
            menu="whatsapp"
            subMenu="whatsapp-chat"
            subtitle="Envie cobranças, lembretes e propostas pelo WhatsApp e veja como fica o atendimento com a integração completa."
        >
            <Stack gap={2.5}>
                <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Tab value="send" icon={<IconSend size={18} />} iconPosition="start" label="Central de envio" sx={{ fontWeight: 700, textTransform: 'none', minHeight: 48 }} />
                    <Tab
                        value="preview"
                        icon={<IconSparkles size={18} />}
                        iconPosition="start"
                        label={(
                            <Stack direction="row" alignItems="center" gap={1}>
                                Prévia da integração
                                <Chip size="small" label="Simulação" sx={{ height: 20, fontSize: '0.66rem', fontWeight: 800, bgcolor: alpha('#00A884', 0.14), color: '#00805F' }} />
                            </Stack>
                        )}
                        sx={{ fontWeight: 700, textTransform: 'none', minHeight: 48 }}
                    />
                </Tabs>

                {tab === 'send' && <SendCenter {...props} />}

                {tab === 'preview' && (
                    <Stack gap={2.5}>
                        <Paper variant="outlined" sx={{ p: 2, display: 'flex', gap: 1.5, alignItems: 'center', bgcolor: alpha('#00A884', 0.05), borderColor: alpha('#00A884', 0.3) }}>
                            <Box sx={{ width: 40, height: 40, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: '#00A884', color: '#fff', flexShrink: 0 }}>
                                <IconBolt size={22} />
                            </Box>
                            <Box>
                                <Typography sx={{ fontWeight: 800 }}>Como fica o atendimento com a integração completa do WhatsApp Business</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    As conversas são fictícias. Clique nos contatos, use ▶ para ver a conversa acontecer e escreva como se fosse o cliente para o assistente responder.
                                </Typography>
                            </Box>
                        </Paper>

                        <WhatsAppSimulator />

                        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
                            {FEATURES.map(({ icon: Icon, title, text }) => (
                                <Paper key={title} variant="outlined" sx={{ p: 2 }}>
                                    <Box sx={{ width: 36, height: 36, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: alpha('#00A884', 0.12), color: '#00805F', mb: 1.25 }}>
                                        <Icon size={20} />
                                    </Box>
                                    <Typography sx={{ fontWeight: 800, mb: 0.5 }}>{title}</Typography>
                                    <Typography variant="body2" color="text.secondary">{text}</Typography>
                                </Paper>
                            ))}
                        </Box>
                    </Stack>
                )}
            </Stack>
        </Layout>
    );
}
