import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { Box, Button, Stack } from '@mui/material';
import { IconMessageBolt, IconRobot, IconTemplate } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import useAuthUser from '@/Hooks/useAuthUser';
import SendCenter from './Partials/SendCenter';
import AutomationDrawer from './Partials/AutomationDrawer';

export default function WhatsAppSendCenterPage(props) {
    const user = useAuthUser();
    const isAdmin = Number(user?.role_id) === 1;
    const [automationOpen, setAutomationOpen] = useState(false);
    const [automationOn, setAutomationOn] = useState(true);

    return (
        <Layout
            titlePage="Central de Envio"
            menu="whatsapp"
            subMenu="whatsapp-envios"
            subtitle="Mensagens do dia já prontas com os dados da carteira. Confira, envie pelo seu WhatsApp e passe para o próximo."
            actions={(
                <Stack direction="row" gap={1} flexWrap="wrap">
                    <Button
                        variant="contained"
                        onClick={() => setAutomationOpen(true)}
                        startIcon={<IconRobot size={18} />}
                        data-demo-allow
                        endIcon={<Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: automationOn ? '#4ADE80' : 'grey.400', boxShadow: automationOn ? '0 0 0 3px rgba(74,222,128,0.3)' : 'none' }} />}
                        sx={{ bgcolor: '#00A884', '&:hover': { bgcolor: '#008F72' } }}
                    >
                        Envio automático
                    </Button>
                    <Button component={Link} href={route('auth.ferramentas.whatsapp.chatbot.index')} variant="outlined" startIcon={<IconMessageBolt size={18} />}>
                        Respostas rápidas
                    </Button>
                    {isAdmin && (
                        <Button component={Link} href={route('admin.whatsapp.templates.index')} variant="outlined" startIcon={<IconTemplate size={18} />}>
                            Templates
                        </Button>
                    )}
                </Stack>
            )}
        >
            <SendCenter {...props} />
            <AutomationDrawer
                open={automationOpen}
                onClose={() => setAutomationOpen(false)}
                enabled={automationOn}
                onToggle={setAutomationOn}
                templates={props.templates}
            />
        </Layout>
    );
}
