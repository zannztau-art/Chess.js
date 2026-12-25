import type { TranslationDict } from './i18n';

export type BoardTemplateId =
  | 'classic-wood'
  | 'tournament-green'
  | 'ocean-slate'
  | 'marble-noir'
  | 'rosewood-gold';

export interface BoardTemplateMeta {
  id: BoardTemplateId;
  labelKey: keyof TranslationDict;
  lightSwatch: string;
  darkSwatch: string;
  surfaceSwatch: string;
}

export const DEFAULT_TEMPLATE_ID: BoardTemplateId = 'classic-wood';
export const TEMPLATE_STORAGE_KEY = 'chess_js_template';

export const BOARD_TEMPLATES: BoardTemplateMeta[] = [
  {
    id: 'classic-wood',
    labelKey: 'tplClassicWood',
    lightSwatch: '#e6dac3',
    darkSwatch: '#7d5638',
    surfaceSwatch: '#f7f5f0',
  },
  {
    id: 'tournament-green',
    labelKey: 'tplTournamentGreen',
    lightSwatch: '#ececd4',
    darkSwatch: '#4c7c4d',
    surfaceSwatch: '#f4f6f1',
  },
  {
    id: 'ocean-slate',
    labelKey: 'tplOceanSlate',
    lightSwatch: '#dee6ef',
    darkSwatch: '#41658a',
    surfaceSwatch: '#f2f5f8',
  },
  {
    id: 'marble-noir',
    labelKey: 'tplMarbleNoir',
    lightSwatch: '#e6e6e4',
    darkSwatch: '#4a4e54',
    surfaceSwatch: '#f5f5f4',
  },
  {
    id: 'rosewood-gold',
    labelKey: 'tplRosewoodGold',
    lightSwatch: '#f0dfcb',
    darkSwatch: '#7c3f3d',
    surfaceSwatch: '#f8f2ee',
  },
];

export function isValidTemplateId(value: unknown): value is BoardTemplateId {
  return BOARD_TEMPLATES.some((tpl) => tpl.id === value);
}
