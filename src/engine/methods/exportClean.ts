// Plate: the cleaned table as one CSV file for the project folder (data/clean/).
import type { WorkerResult } from '../../contracts/worker.ts';
import { q, ROW_ID } from '../../gen/sql/index.ts';
import { exportCsv } from '../kit/csv.ts';
import { ensureStep, requireLoaded } from '../recipe/tables.ts';
import type { MethodContext } from '../session.ts';

export async function exportClean(ctx: MethodContext): Promise<WorkerResult<'exportClean'>> {
  requireLoaded(ctx);
  const meta = await ensureStep(ctx, ctx.session.current);
  const names = meta.columns.map((c) => c.name);
  const { bytes, rows } = await exportCsv(ctx.db, `SELECT * FROM ${q(meta.table as string)}`, names, ROW_ID);
  return { bytes: bytes.buffer as ArrayBuffer, rows, columns: names.length };
}
