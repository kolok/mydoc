/** `systemKey`s of the managed properties: they identify the two databases and link them. */
export const KEYS = {
  taskStatus: "sprint.tasks.status",
  taskSprint: "sprint.tasks.sprint",
  sprintState: "sprint.sprints.state",
} as const;

/** Option ids of the sprint state. Fixed: the property is read-only. */
export const STATE = { planned: "planned", current: "current", closed: "closed" } as const;

/** Relation filter value that follows the current sprint. */
export const CURRENT_SPRINT = "$current_sprint";
