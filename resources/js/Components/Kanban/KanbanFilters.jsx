import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Button, InputAdornment, MenuItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { IconSearch, IconX } from '@tabler/icons-react';

const clean = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined));

export default function KanbanFilters({ routeName, filters = {}, searchKey = 'search', searchPlaceholder, showTipoPessoa = false, consultores = [], selects = [], countLabel, children }) {
    const [search, setSearch] = useState(filters[searchKey] ?? '');

    const apply = (next) => router.get(route(routeName), clean({ ...filters, ...next }), { preserveState: true, preserveScroll: true, replace: true });

    useEffect(() => {
        if ((filters[searchKey] ?? '') === search) return undefined;
        const timer = setTimeout(() => apply({ [searchKey]: search }), 400);
        return () => clearTimeout(timer);
    }, [search]);

    const hasFilters = Object.values(clean(filters)).length > 0;

    return (
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5} alignItems={{ md: 'center' }} flexWrap="wrap">
                <TextField
                    size="small"
                    placeholder={searchPlaceholder}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    sx={{ flex: 1, maxWidth: { md: 400 }, minWidth: { md: 260 } }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
                />
                {showTipoPessoa && (
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={filters.tipo_pessoa ?? ''}
                        onChange={(_, value) => value !== null && apply({ tipo_pessoa: value })}
                        sx={{ '& .MuiToggleButton-root': { px: 1.75, fontWeight: 700, textTransform: 'none' } }}
                    >
                        <ToggleButton value="">Todos</ToggleButton>
                        <ToggleButton value="pf">Pessoa física</ToggleButton>
                        <ToggleButton value="pj">Pessoa jurídica</ToggleButton>
                    </ToggleButtonGroup>
                )}
                {consultores.length > 0 && (
                    <TextField
                        select
                        size="small"
                        label="Consultor"
                        value={filters.consultor_id ?? ''}
                        onChange={(event) => apply({ consultor_id: event.target.value })}
                        sx={{ minWidth: 220 }}
                    >
                        <MenuItem value="">Todos os consultores</MenuItem>
                        {consultores.map((consultor) => <MenuItem key={consultor.id} value={String(consultor.id)}>{consultor.name}</MenuItem>)}
                    </TextField>
                )}
                {selects.map((select) => (
                    <TextField
                        key={select.key}
                        select
                        size="small"
                        label={select.label}
                        value={filters[select.key] ?? ''}
                        onChange={(event) => apply({ [select.key]: event.target.value })}
                        sx={{ minWidth: select.minWidth ?? 150 }}
                    >
                        <MenuItem value="">{select.allLabel ?? 'Todos'}</MenuItem>
                        {select.options.map((option) => <MenuItem key={option.value} value={String(option.value)}>{option.label}</MenuItem>)}
                    </TextField>
                ))}
                {children}
                {hasFilters && (
                    <Button size="small" startIcon={<IconX size={16} />} onClick={() => { setSearch(''); router.get(route(routeName), {}, { preserveScroll: true, replace: true }); }}>
                        Limpar
                    </Button>
                )}
                {countLabel && (
                    <Typography sx={{ ml: { md: 'auto' }, fontSize: '0.8rem', color: 'text.secondary', fontWeight: 600 }}>{countLabel}</Typography>
                )}
            </Stack>
        </Paper>
    );
}
