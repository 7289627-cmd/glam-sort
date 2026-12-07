import type { CaseId, CaseSpec, ClueZone } from '../core/types';
import { EXPRESS } from './express';
import { LIGHTHOUSE } from './lighthouse';
import { MANOR } from './manor';
import { MASQUERADE } from './masquerade';
import { ZONES } from './zones.gen';

export const CASES: readonly [CaseSpec, CaseSpec, CaseSpec, CaseSpec] = [MANOR, EXPRESS, MASQUERADE, LIGHTHOUSE];

const BY_ID: Readonly<Record<CaseId, CaseSpec>> = {
  manor: MANOR,
  express: EXPRESS,
  masquerade: MASQUERADE,
  lighthouse: LIGHTHOUSE,
};

export const caseById = (id: CaseId): CaseSpec => BY_ID[id];
export const zonesFor = (id: CaseId): readonly ClueZone[] => ZONES[id];
