import {z} from 'zod';

const field=z.string().min(1);
export const slurmSnapshotSchema=z.object({
  version:z.literal(1),
  source:z.enum(['slurm','slurm-fixture']),
  observedAt:z.string().datetime(),
  sequence:z.number().int().nonnegative(),
  nodes:z.array(z.object({id:field,state:field,partitions:z.array(field)})),
  jobs:z.array(z.object({
    id:field,name:field,user:field,partition:field,state:field,
    reason:field.nullable(),nodes:field.nullable(),
  })),
});
export type SlurmSnapshot=z.infer<typeof slurmSnapshotSchema>;
