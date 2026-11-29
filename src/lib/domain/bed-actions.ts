/** Bed-level operations: blocks (out of order) and housekeeping. */
import type { Block, BlockReason, DormData, ISODate } from "@/lib/types";
import { type ActionContext, assertPeriod, assertPeriodFree, fail, requireBed } from "./guards";

const NOTE_MAX = 200;

export interface BlockInput {
  bedId: string;
  from: ISODate;
  until: ISODate | null;
  reason: BlockReason;
  note: string | null;
}

/**
 * Like OPERA's out-of-order: the bed cannot be let for the whole period. It must
 * not hide a resident or a booking — move them first, so nobody is silently lost.
 */
export function addBlock(data: DormData, input: BlockInput, ctx: ActionContext): DormData {
  requireBed(data, input.bedId);
  const period = assertPeriod(input.from, input.until);
  if (input.from < ctx.today) fail("Блокировка не может начаться в прошлом");
  assertPeriodFree(data, input.bedId, period, ctx.today);
  const note = input.note?.trim().slice(0, NOTE_MAX) || null;
  if (input.reason === "other" && !note) fail("Укажите причину");
  const block: Block = { id: ctx.id(), ...input, note, createdBy: ctx.actor, createdAt: ctx.today };
  return { ...data, blocks: [...data.blocks, block] };
}

/** Ends a block today; a block that has not started yet is removed outright. */
export function endBlock(data: DormData, blockId: string, ctx: ActionContext): DormData {
  const block = data.blocks.find((b) => b.id === blockId) ?? fail("Блокировка не найдена");
  if (block.from >= ctx.today) return { ...data, blocks: data.blocks.filter((b) => b.id !== blockId) };
  return { ...data, blocks: data.blocks.map((b) => (b.id === blockId ? { ...b, until: ctx.today } : b)) };
}

export function setCleaning(data: DormData, input: { bedId: string; isDirty: boolean }, ctx: ActionContext): DormData {
  requireBed(data, input.bedId);
  const others = data.cleaning.filter((c) => c.bedId !== input.bedId);
  return { ...data, cleaning: input.isDirty ? [...others, { bedId: input.bedId, since: ctx.now, by: ctx.actor }] : others };
}
