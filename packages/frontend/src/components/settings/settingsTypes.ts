export type SettingsTab = 'geral' | 'personalizacao' | 'conta';

export const SETTINGS_TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'geral', label: 'Geral' },
  { id: 'personalizacao', label: 'Personalização' },
  { id: 'conta', label: 'Conta' },
];
