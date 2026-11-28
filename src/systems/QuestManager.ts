export type QuestObjectiveDefinition = {
  id: string;
  title: string;
};

export type QuestDiscoveryDefinition = {
  id: string;
  title: string;
  text: string;
  objectiveId: string;
};

export type QuestDefinition = {
  id: string;
  title: string;
  description: string;
  objectives: QuestObjectiveDefinition[];
  discoveries?: QuestDiscoveryDefinition[];
};

export type QuestSnapshot = QuestDefinition & {
  active: boolean;
  completed: boolean;
  completedObjectives: string[];
  discoveries: QuestDiscoveryDefinition[];
};

type QuestListener = (quest: QuestSnapshot, notification?: string) => void;

export class QuestManager {
  private readonly definitions = new Map<string, QuestDefinition>();
  private readonly completedObjectives = new Set<string>();
  private readonly discoveredIds = new Set<string>();
  private readonly listeners = new Set<QuestListener>();
  private activeQuestId?: string;
  private completed = false;

  constructor(definitions: QuestDefinition[]) {
    for (const definition of definitions) {
      this.definitions.set(definition.id, definition);
    }
  }

  subscribe(listener: QuestListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  activate(id: string): void {
    const quest = this.getDefinition(id);
    this.activeQuestId = id;
    this.completed = false;
    this.completedObjectives.clear();
    this.discoveredIds.clear();
    this.notify(`Quest started: ${quest.title}`);
  }

  restore(id: string, completedIds: string[]): void {
    const quest = this.getDefinition(id);
    this.activeQuestId = id;
    this.completedObjectives.clear();
    this.discoveredIds.clear();
    for (const objective of quest.objectives) {
      if (completedIds.includes(objective.id)) this.completedObjectives.add(objective.id);
    }
    for (const discovery of quest.discoveries ?? []) {
      if (this.completedObjectives.has(discovery.objectiveId)) {
        this.discoveredIds.add(discovery.id);
      }
    }
    this.completed = quest.objectives.every(
      (objective) => this.completedObjectives.has(objective.id),
    );
    this.notify(this.completed ? `Quest resumed: ${quest.title}` : `Quest continued: ${quest.title}`);
  }

  completeObjective(id: string): void {
    if (!this.activeQuestId || this.completed) return;
    const quest = this.getDefinition(this.activeQuestId);
    const objective = quest.objectives.find((item) => item.id === id);
    if (!objective || this.completedObjectives.has(id)) return;

    this.completedObjectives.add(id);
    for (const discovery of quest.discoveries ?? []) {
      if (discovery.objectiveId === id) this.discoveredIds.add(discovery.id);
    }
    const allComplete = quest.objectives.every((item) => this.completedObjectives.has(item.id));
    if (allComplete) {
      this.completed = true;
      this.notify(`Quest complete: ${quest.title}`);
      return;
    }
    this.notify(`Objective complete: ${objective.title}`);
  }

  getSnapshot(): QuestSnapshot | undefined {
    if (!this.activeQuestId) return undefined;
    const definition = this.getDefinition(this.activeQuestId);
    return {
      ...definition,
      objectives: definition.objectives.map((objective) => ({ ...objective })),
      active: !this.completed,
      completed: this.completed,
      completedObjectives: [...this.completedObjectives],
      discoveries: (definition.discoveries ?? [])
        .filter((discovery) => this.discoveredIds.has(discovery.id))
        .map((discovery) => ({ ...discovery })),
    };
  }

  private getDefinition(id: string): QuestDefinition {
    const definition = this.definitions.get(id);
    if (!definition) throw new Error(`Unknown quest: ${id}`);
    return definition;
  }

  private notify(notification: string): void {
    const snapshot = this.getSnapshot();
    if (!snapshot) return;
    for (const listener of this.listeners) listener(snapshot, notification);
  }
}
