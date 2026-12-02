import { expect } from '@playwright/test';
import type { ApiResponse } from './AutomationExerciseApi';

interface Expected {
  http?: number;
  code: number;
  message?: string | RegExp;
}

/**
 * Asserts both transport (HTTP) and business (`responseCode`) outcomes. `label` should carry the
 * scenario ID and risk, e.g. "[AE-05][P1]", so failures are traceable in reports and RCA.
 */
export function expectApiCode(response: ApiResponse, expected: Expected, label: string): void {
  expect(response.httpStatus, `${label} ${response.endpoint} HTTP status`).toBe(expected.http ?? 200);
  expect(response.responseCode, `${label} ${response.endpoint} responseCode`).toBe(expected.code);
  if (expected.message !== undefined) {
    if (typeof expected.message === 'string') {
      expect(response.message, `${label} ${response.endpoint} message`).toBe(expected.message);
    } else {
      expect(response.message, `${label} ${response.endpoint} message`).toMatch(expected.message);
    }
  }
}
