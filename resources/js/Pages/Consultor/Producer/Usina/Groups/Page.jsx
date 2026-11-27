import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { Box, Button, Chip, LinearProgress, Paper, Stack, Typography, alpha } from '@mui/material';
import { IconBolt, IconCategory, IconEdit, IconLayoutKanban, IconPlus, IconSolarPanel2, IconUsersGroup } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import { formatNumber } from '@/Components/Kanban/format';
import GroupFormDialog from '../Partials/GroupFormDialog';

const USES = [
    { icon: IconUsersGroup, title: 'Cooperativa ou consórcio', text: 'Reúna as usinas que fazem parte da mesma cooperativa ou consórcio de geração compartilhada.' },
    { icon: IconCategory, title: 'Região ou concessionária', text: 'Separe por região de atendimento para planejar o rateio dos clientes da mesma área.' },
    { icon: IconLayoutKanban, title: 'Filtro no quadro', text: 'No quadro de usinas, filtre por grupo para acompanhar a implantação e a geração de cada um.' },
];

export default function UsinaGroupsPage({ blocks = [], ungrouped = 0, canManage }) {
    const [editing, setEditing] = useState(null);

    return (
        <Layout
            titlePage="Grupos de Usinas"
            menu="usinas-solar"
            subMenu="usinas-grupos"
            subtitle="Agrupe usinas por cooperativa, consórcio ou região para organizar o rateio e acompanhar cada conjunto no quadro."
            actions={canManage && (
                <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setEditing({})}>Novo grupo</Button>
            )}
        >
            <Stack gap={2.5}>
                <Paper variant="outlined" sx={{ p: 2.5 }}>
                    <Typography sx={{ fontWeight: 800, mb: 0.5 }}>Para que servem os grupos</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Um grupo junta usinas que são administradas em conjunto. Cada usina pertence a no máximo um grupo, escolhido no cadastro dela.
                    </Typography>
                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
                        {USES.map(({ icon: Icon, title, text }) => (
                            <Stack key={title} direction="row" gap={1.25} alignItems="flex-start">
                                <Box sx={{ width: 34, height: 34, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1), color: 'primary.main', flexShrink: 0 }}>
                                    <Icon size={18} />
                                </Box>
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{title}</Typography>
                                    <Typography variant="caption" color="text.secondary">{text}</Typography>
                                </Box>
                            </Stack>
                        ))}
                    </Box>
                </Paper>

                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } }}>
                    {blocks.map((block) => {
                        const pct = block.disponivel > 0 ? Math.min((block.alocada / block.disponivel) * 100, 100) : 0;
                        return (
                            <Paper key={block.id} variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, opacity: block.status === 'ativo' ? 1 : 0.7 }}>
                                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontWeight: 800 }}>{block.nome}</Typography>
                                        <Typography variant="body2" color="text.secondary">{block.descricao || 'Sem descrição'}</Typography>
                                    </Box>
                                    <Chip size="small" label={block.status === 'ativo' ? 'Ativo' : 'Inativo'} color={block.status === 'ativo' ? 'success' : 'default'} variant="outlined" />
                                </Stack>
                                <Stack direction="row" gap={2.5}>
                                    <Stack direction="row" alignItems="center" gap={0.5}><IconSolarPanel2 size={16} /><Typography variant="body2" sx={{ fontWeight: 700 }}>{block.usinas_count} usina{block.usinas_count === 1 ? '' : 's'}</Typography></Stack>
                                    <Stack direction="row" alignItems="center" gap={0.5}><IconBolt size={16} /><Typography variant="body2" sx={{ fontWeight: 700 }}>{formatNumber(block.potencia, 'kWp', 1)}</Typography></Stack>
                                </Stack>
                                {block.disponivel > 0 && (
                                    <Box>
                                        <Stack direction="row" justifyContent="space-between">
                                            <Typography variant="caption" color="text.secondary">Ocupação · {formatNumber(block.disponivel, 'kWh')} disponíveis</Typography>
                                            <Typography variant="caption" sx={{ fontWeight: 800 }}>{pct.toFixed(0)}%</Typography>
                                        </Stack>
                                        <LinearProgress variant="determinate" value={pct} color={pct >= 95 ? 'error' : pct >= 80 ? 'warning' : 'success'} sx={{ height: 6, borderRadius: 3, mt: 0.25 }} />
                                    </Box>
                                )}
                                <Stack direction="row" gap={1} sx={{ mt: 'auto' }}>
                                    <Button size="small" variant="outlined" component={Link} href={route('consultor.producer.usinas.index', { usina_block_id: block.id })} startIcon={<IconLayoutKanban size={16} />}>Ver no quadro</Button>
                                    {canManage && <Button size="small" startIcon={<IconEdit size={16} />} onClick={() => setEditing(block)}>Editar</Button>}
                                </Stack>
                            </Paper>
                        );
                    })}

                    {blocks.length === 0 && (
                        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', gridColumn: '1 / -1' }}>
                            <Typography sx={{ fontWeight: 800 }}>Nenhum grupo cadastrado</Typography>
                            <Typography variant="body2" color="text.secondary">Crie o primeiro grupo e depois escolha o grupo no cadastro de cada usina.</Typography>
                        </Paper>
                    )}
                </Box>

                {ungrouped > 0 && (
                    <Typography variant="body2" color="text.secondary">
                        {ungrouped} usina{ungrouped === 1 ? '' : 's'} sem grupo.{' '}
                        <Link href={route('consultor.producer.usinas.index', { usina_block_id: 'none' })}>Ver no quadro</Link>
                    </Typography>
                )}
            </Stack>

            {canManage && <GroupFormDialog group={editing} onClose={() => setEditing(null)} />}
        </Layout>
    );
}
