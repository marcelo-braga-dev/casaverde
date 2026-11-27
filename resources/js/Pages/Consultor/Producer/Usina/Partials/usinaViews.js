import { IconBolt, IconLayoutKanban, IconList } from '@tabler/icons-react';

// Visões do item "Usinas": a lista (todas), o quadro de onboarding e o lançamento de geração (só admin).
export const usinaViews = (isAdmin) => [
    { value: 'list', href: route('consultor.producer.usinas.index'), icon: IconList, label: 'Lista' },
    isAdmin && { value: 'board', href: route('admin.usinas.onboarding.index'), icon: IconLayoutKanban, label: 'Onboarding' },
    isAdmin && { value: 'generation', href: route('admin.usinas.generation.index'), icon: IconBolt, label: 'Geração' },
];
