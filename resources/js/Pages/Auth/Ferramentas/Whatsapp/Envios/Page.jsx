import { Link } from '@inertiajs/react';
import { Button, Stack } from '@mui/material';
import { IconMessageBolt, IconTemplate } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import useAuthUser from '@/Hooks/useAuthUser';
import SendCenter from './Partials/SendCenter';

export default function WhatsAppSendCenterPage(props) {
    const user = useAuthUser();
    const isAdmin = Number(user?.role_id) === 1;

    return (
        <Layout
            titlePage="Central de Envio"
            menu="whatsapp"
            subMenu="whatsapp-envios"
            subtitle="Mensagens do dia já prontas com os dados da carteira. Confira, envie pelo seu WhatsApp e passe para o próximo."
            actions={(
                <Stack direction="row" gap={1}>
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
        </Layout>
    );
}
