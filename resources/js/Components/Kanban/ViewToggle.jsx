import { Link } from '@inertiajs/react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { IconLayoutKanban, IconList } from '@tabler/icons-react';

// Alterna entre o quadro (kanban) e a lista do mesmo cadastro, que compartilham o item do menu.
export default function ViewToggle({ value, boardHref, listHref }) {
    const sx = { px: 1.5, gap: 0.75, fontWeight: 700, textTransform: 'none' };

    return (
        <ToggleButtonGroup size="small" exclusive value={value} aria-label="Modo de visualização" sx={{ bgcolor: 'background.paper' }}>
            <ToggleButton value="board" component={Link} href={boardHref} preserveState={false} sx={sx}>
                <IconLayoutKanban size={17} /> Quadro
            </ToggleButton>
            <ToggleButton value="list" component={Link} href={listHref} preserveState={false} sx={sx}>
                <IconList size={17} /> Lista
            </ToggleButton>
        </ToggleButtonGroup>
    );
}
