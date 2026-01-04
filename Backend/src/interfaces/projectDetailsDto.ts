export type ProjectPriority = "low" | "medium" | "high" | null;
export type ProjectUserRoleInProject = "member" | "manager";
export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "stuck"
  | "in_testing"
  | "completed";

export type TaskPriority = "low" | "medium" | "high";

export interface ProjectCreatorDto {
  id: number;
  firstName: string;
  lastName: string;
  userRole: "admin" | "manager" | "user";
}

export interface ProjectInfoDto {
  id: number;
  name: string;
  description: string | null;
  dueDate: Date | null;
  projectPriority: ProjectPriority;
  createdAt: Date;
  updatedAt: Date;
  creator: ProjectCreatorDto;
}

export interface ProjectMemberDto {
  userId: number;
  firstName: string;
  lastName: string;
  userRoleInProject: ProjectUserRoleInProject;
}

export interface TaskAssigneeDto {
  id: number;
  firstName: string;
  lastName: string;
}

export interface TaskSprintDto {
  id: number;
  name: string;
  startDate: Date;
  endDate: Date;
}

export interface TaskDto {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority | null;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  assignee: TaskAssigneeDto | null;
  sprint: TaskSprintDto | null;
}

export interface ProjectDetailsDto {
  project: ProjectInfoDto;
  members: ProjectMemberDto[];
  tasks: TaskDto[];
  sprints: SprintDto[];
}

export interface SprintDto {
  id: number;
  name: string;
  description: string; 
  startDate: Date;
  endDate: Date;
}
