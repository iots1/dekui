export type PlannedFile = { action: 'create' | 'update'; content: string } | { action: 'delete' };
