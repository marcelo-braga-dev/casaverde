import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Button,
    Chip,
    IconButton,
    InputAdornment,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { IconBolt, IconCalendarDue, IconCheck, IconChevronLeft, IconChevronRight, IconDeviceFloppy, IconSearch, IconSolarPanel2 } from '@tabler/icons-react';
import Layout from '@/Layouts/UserLayout/Layout.jsx';
import KanbanSummary from '@/Components/Kanban/KanbanSummary';
import ViewToggle from '@/Components/Kanban/ViewToggle';
import { MONTH_OPTIONS, formatNumber, yearOptions } from '@/Components/Kanban/format';
import { usinaViews } from '@/Pages/Consultor/Producer/Usina/Partials/usinaViews';

const FIELDS = [
    { key: 'generated_energy_kwh', label: 'Gerada', required: true },
    { key: 'injected_energy_kwh', label: 'Injetada' },
    { key: 'compensated_energy_kwh', label: 'Compensada' },
    { key: 'available_energy_kwh', label: 'Disponível', required: true, hint: 'Energia para alocar aos clientes no rateio' },
];

const toForm = (usina) => Object.fromEntries(FIELDS.map(({ key }) => [key, usina.record?.[key] ?? '']));

function GenerationRow({ usina, month, year }) {
    const [form, setForm] = useState(() => toForm(usina));
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});

    useEffect(() => { setForm(toForm(usina)); setErrors({}); }, [usina, month, year]);

    const dirty = FIELDS.some(({ key }) => String(form[key] ?? '') !== String(usina.record?.[key] ?? ''));
    const valid = form.generated_energy_kwh !== '' && form.available_energy_kwh !== '';

    const save = () => {
        setSaving(true);
        router.post(route('admin.usinas.generation.store'), { usina_id: usina.id, reference_month: month, reference_year: year, ...form }, {
            preserveScroll: true,
            preserveState: true,
            onError: setErrors,
            onFinish: () => setSaving(false),
        });
    };

    // Disponível costuma acompanhar a geração: preenche sozinho se ainda estiver vazio.
    const change = (key, value) => setForm((current) => ({
        ...current,
        [key]: value,
        ...(key === 'generated_energy_kwh' && current.available_energy_kwh === '' ? { available_energy_kwh: value } : {}),
    }));

    return (
        <TableRow hover sx={{ bgcolor: dirty ? 'action.hover' : undefined }}>
            <TableCell sx={{ minWidth: 220 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{usina.usina_nome}</Typography>
                <Typography variant="caption" color="text.secondary">
                    {usina.produtor ?? '—'}{usina.potencia_usina ? ` · ${formatNumber(usina.potencia_usina, 'kWp', 1)}` : ''}
                </Typography>
            </TableCell>
            <TableCell>
                <Typography variant="caption" color="text.secondary">{usina.previous_generated !== null ? formatNumber(usina.previous_generated, 'kWh') : '—'}</Typography>
            </TableCell>
            {FIELDS.map((field) => (
                <TableCell key={field.key} sx={{ minWidth: 120 }}>
                    <TextField
                        size="small"
                        type="number"
                        value={form[field.key]}
                        onChange={(event) => change(field.key, event.target.value)}
                        error={Boolean(errors[field.key])}
                        placeholder={field.required ? 'obrigatório' : ''}
                        inputProps={{ min: 0, step: '0.01', 'aria-label': `${field.label} — ${usina.usina_nome}` }}
                        sx={{ width: 120 }}
                    />
                </TableCell>
            ))}
            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {usina.record && !dirty ? (
                    <Chip size="small" icon={<IconCheck size={14} />} label="Lançado" color="success" variant="outlined" />
                ) : (
                    <Tooltip title={valid ? '' : 'Preencha a energia gerada e a disponível'}>
                        <span>
                            <Button size="small" variant="contained" disabled={!valid || !dirty || saving} onClick={save} startIcon={<IconDeviceFloppy size={16} />}>
                                Salvar
                            </Button>
                        </span>
                    </Tooltip>
                )}
            </TableCell>
        </TableRow>
    );
}

export default function GenerationPage({ filters, usinas }) {
    const { month, year } = filters;
    const [search, setSearch] = useState(filters.search ?? '');
    const go = (next) => router.get(route('admin.usinas.generation.index'), { month, year, search, ...next }, { preserveScroll: true, replace: true });

    const shift = (delta) => {
        const date = new Date(year, month - 1 + delta, 1);
        go({ month: date.getMonth() + 1, year: date.getFullYear() });
    };

    useEffect(() => {
        if ((filters.search ?? '') === search) return undefined;
        const timer = setTimeout(() => go({ search }), 400);
        return () => clearTimeout(timer);
    }, [search]);

    const done = usinas.filter((usina) => usina.record);
    const totalGenerated = done.reduce((sum, usina) => sum + Number(usina.record.generated_energy_kwh || 0), 0);
    const expected = useMemo(() => usinas.reduce((sum, usina) => sum + Number(usina.media_geracao || 0), 0), [usinas]);
    const label = `${MONTH_OPTIONS[month - 1]?.label ?? month}/${year}`;

    return (
        <Layout
            titlePage="Usinas"
            menu="usinas-solar"
            subMenu="usinas-index"
            subtitle="Lançamento mensal da geração de todas as usinas numa tela só. A energia disponível atualiza o saldo para o rateio."
            actions={<ViewToggle value="generation" options={usinaViews(true)} />}
        >
            <Stack gap={2.5}>
                <KanbanSummary
                    items={[
                        { icon: IconCalendarDue, color: '#2563EB', label: 'Competência', value: label, hint: 'Leitura da concessionária' },
                        { icon: IconCheck, color: '#16A34A', label: 'Lançadas', value: `${done.length} de ${usinas.length}`, hint: usinas.length - done.length > 0 ? `${usinas.length - done.length} pendente(s)` : 'Todas lançadas' },
                        { icon: IconBolt, color: '#D97706', label: 'Geração total', value: formatNumber(totalGenerated, 'kWh'), hint: `Média esperada: ${formatNumber(expected, 'kWh')}` },
                        { icon: IconSolarPanel2, color: '#7C3AED', label: 'Desempenho', value: expected > 0 && done.length ? `${Math.round((totalGenerated / expected) * 100)}%` : '—', hint: 'Lançado em relação à média' },
                    ]}
                />

                <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ md: 'center' }}>
                        <Stack direction="row" alignItems="center" gap={0.5}>
                            <IconButton size="small" onClick={() => shift(-1)} aria-label="Mês anterior"><IconChevronLeft size={18} /></IconButton>
                            <TextField select size="small" label="Mês" value={month} onChange={(event) => go({ month: event.target.value })} sx={{ minWidth: 140 }}>
                                {MONTH_OPTIONS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                            </TextField>
                            <TextField select size="small" label="Ano" value={year} onChange={(event) => go({ year: event.target.value })} sx={{ minWidth: 100 }}>
                                {yearOptions(4).map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                            </TextField>
                            <IconButton size="small" onClick={() => shift(1)} aria-label="Próximo mês"><IconChevronRight size={18} /></IconButton>
                        </Stack>
                        <TextField
                            size="small"
                            placeholder="Buscar usina"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            sx={{ flex: 1, maxWidth: { md: 320 } }}
                            InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
                        />
                        <Typography variant="body2" color="text.secondary" sx={{ ml: { md: 'auto' } }}>
                            Valores em kWh. "Disponível" é preenchido com a geração quando estiver vazio.
                        </Typography>
                    </Stack>
                </Paper>

                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Usina</TableCell>
                                <TableCell>Mês anterior</TableCell>
                                {FIELDS.map((field) => (
                                    <TableCell key={field.key}>
                                        <Tooltip title={field.hint ?? ''} disableHoverListener={!field.hint}>
                                            <span>{field.label}{field.required ? ' *' : ''}</span>
                                        </Tooltip>
                                    </TableCell>
                                ))}
                                <TableCell align="right" />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {usinas.map((usina) => <GenerationRow key={usina.id} usina={usina} month={month} year={year} />)}
                            {usinas.length === 0 && (
                                <TableRow><TableCell colSpan={7}><Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>Nenhuma usina encontrada.</Typography></TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Stack>
        </Layout>
    );
}
