import { trainerColor } from "../admin/initials";

/** A trainer as a dropdown option, with their colour for the dot beside the name. */
export type TrainerOption = { label: string; value: string; color: string };

/** Builds a trainer's dropdown option from its id, name, and chosen colour. */
export const trainerOption = (trainer: { id: number; name?: string | null; color?: string | null }): TrainerOption => ({
  label: trainer.name ?? "",
  value: String(trainer.id),
  color: trainerColor(trainer.id, trainer.color),
});
