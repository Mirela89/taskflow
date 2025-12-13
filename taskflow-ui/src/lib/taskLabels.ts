export type TaskStatusValue =
  | "not_started"
  | "in_progress"
  | "stuck"
  | "in_testing"
  | "completed";

export type TaskPriorityValue = "low" | "medium" | "high";

export const taskStatusLabel = (status: TaskStatusValue | string) => {
  switch (status) {
    case "not_started":
      return "Neînceput";
    case "in_progress":
      return "În lucru";
    case "stuck":
      return "Blocat";
    case "in_testing":
      return "În testare";
    case "completed":
      return "Finalizat";
    default:
      return status;
  }
};

export const taskPriorityLabel = (
  priority?: TaskPriorityValue | string | null
) => {
  switch (priority) {
    case "low":
      return "Scăzută";
    case "medium":
      return "Mediu";
    case "high":
      return "Ridicată";
    default:
      return "Fără prioritate";
  }
};
