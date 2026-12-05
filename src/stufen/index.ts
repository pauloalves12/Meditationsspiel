// Alle Landschaften in der Reihenfolge der Reise.

import { NEBELTAL } from './nebeltal';
import { FLUESTERWALD } from './fluesterwald';
import { SPIEGELSEE } from './spiegelsee';
import { WINDEBENE } from './windebene';
import type { StufenInhalt } from './typen';

export const STUFEN: StufenInhalt[] = [NEBELTAL, FLUESTERWALD, SPIEGELSEE, WINDEBENE];

/** Rang der Wanderfigur nach Stufe: Wer eine Stufe abschliesst, trägt den Rang der nächsten. */
export const RAENGE = ['Suchende', 'Lauschende', 'Betrachtende', 'Standhafte', 'Freundliche', 'Weite', 'Heimgekehrte'];

export const stufeMit = (id: string): StufenInhalt => STUFEN.find((s) => s.id === id) ?? NEBELTAL;
