/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import axios from "@/lib/axios";
import { useUser } from "@/contexts/UserContext";
import { taskPriorityLabel, taskStatusLabel } from "@/lib/taskLabels";
import { formatDate, formatDateTime } from "@/lib/dateFormat";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import {
  FaAsterisk,
  FaCalendarAlt,
  FaClock,
  FaFolderOpen,
  FaPen,
  FaRegStar,
  FaStar,
  FaTrash,
  FaUserPlus,
  FaUser,
} from "react-icons/fa";
import { toast } from "react-toastify";

type TaskStatus =
  | "not_started"
  | "in_progress"
  | "stuck"
  | "in_testing"
  | "completed";

type TaskPriority = "low" | "medium" | "high";

interface TaskDetails {
  id: number;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority?: TaskPriority | null;
  dueDate?: string | null;
  storyPointEstimate?: number | null;
  updatedAt?: string;
  createdBy?: number;
  projectId: number;
  project?: { id: number; name: string; createdBy?: number } | null;
  assignedTo?: number | null;
  assignee?: { id?: number; firstName: string; lastName: string } | null;
  sprint?: { id: number; name: string } | null;
  isFavorite?: boolean;
}

interface TaskComment {
  id: number;
  taskId: number;
  authorId: number;
  body: string;
  createdAt: string;
  user?: {
    id: number;
    firstName: string;
    lastName: string;
    email?: string;
  };
  User?: {
    id: number;
    firstName: string;
    lastName: string;
    email?: string;
  };
}

interface ProjectDetailsResponse {
  project: {
    id: number;
    name: string;
    createdBy?: number;
    creator?: { id: number };
  };
  members?: Array<{
    userId: number;
    firstName: string;
    lastName: string;
    userRoleInProject: string;
  }>;
  tasks: Array<{
    id: number;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority | null;
    dueDate: string | null;
    storyPointEstimate: number | null;
    updatedAt?: string;
    assignee: { id: number; firstName: string; lastName: string } | null;
    sprint: { id: number; name: string } | null;
  }>;
  sprints?: Array<{
    id: number;
    name: string;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }>;
}

interface UserPublicData {
  firstName: string;
  lastName: string;
  email?: string;
}

const statusVariant = (s: TaskStatus) => {
  switch (s) {
    case "not_started":
      return "secondary";
    case "in_progress":
      return "primary";
    case "stuck":
      return "danger";
    case "in_testing":
      return "warning";
    case "completed":
      return "success";
    default:
      return "secondary";
  }
};

const priorityVariant = (p: TaskPriority | null | undefined) => {
  switch (p) {
    case "high":
      return "danger";
    case "medium":
      return "warning";
    case "low":
      return "success";
    default:
      return "secondary";
  }
};

const toDateInputValue = (value?: string | null) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

const extractSprints = (tasks: ProjectDetailsResponse["tasks"]) => {
  const byId = new Map<number, { id: number; name: string }>();
  for (const t of tasks || []) {
    if (t.sprint?.id) byId.set(t.sprint.id, { id: t.sprint.id, name: t.sprint.name });
  }
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name, "ro"));
};

export default function TaskDetailsPage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const taskId = useMemo(() => Number(params?.id), [params]);
  const projectIdFromQuery = useMemo(() => {
    const raw = searchParams.get("projectId");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }, [searchParams]);

  const [task, setTask] = useState<TaskDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projectRoles, setProjectRoles] = useState<Record<number, string>>({});
  const [togglingFavorite, setTogglingFavorite] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [metaLoadedProjectId, setMetaLoadedProjectId] = useState<number | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [availableSprints, setAvailableSprints] = useState<Array<{ id: number; name: string }>>(
    []
  );
  const [userPublic, setUserPublic] = useState<UserPublicData | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [addingComment, setAddingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(null);
  const [assignableMembers, setAssignableMembers] = useState<
    Array<{
      userId: number;
      firstName: string;
      lastName: string;
      userRoleInProject: string;
    }>
  >([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "not_started" as TaskStatus,
    priority: "" as "" | TaskPriority,
    dueDate: "",
    storyPointEstimate: "",
    assignedTo: "0",
    sprintId: "",
  });

  const loadTask = useCallback(async () => {
    const res = await axios.get<{ tasks: TaskDetails[] }>("/tasks/my-tasks");
    const selectedTask = (res.data.tasks || []).find(
      (t) => Number(t.id) === taskId
    );
    if (selectedTask) {
      // Dacă avem projectId în query, completăm/normalizăm datele (ex: assignee.id)
      if (projectIdFromQuery) {
        const projectRes = await axios.get<ProjectDetailsResponse>(
          `/project/${projectIdFromQuery}`
        );
        setAssignableMembers(projectRes.data.members || []);
        // setAvailableSprints(extractSprints(projectRes.data.tasks || []));
        setAvailableSprints((projectRes.data.sprints || []).map(s => ({ id: s.id, name: s.name })));
        setMetaLoadedProjectId(projectRes.data.project.id);
        const taskFromProject = (projectRes.data.tasks || []).find(
          (t) => Number(t.id) === taskId
        );
        const createdBy =
          projectRes.data.project.createdBy ?? projectRes.data.project.creator?.id;

        setTask({
          ...selectedTask,
          projectId: projectRes.data.project.id,
          project: {
            id: projectRes.data.project.id,
            name: projectRes.data.project.name,
            createdBy,
          },
          assignedTo:
            selectedTask.assignedTo ??
            taskFromProject?.assignee?.id ??
            null,
          assignee: taskFromProject?.assignee
            ? {
              id: taskFromProject.assignee.id,
              firstName: taskFromProject.assignee.firstName,
              lastName: taskFromProject.assignee.lastName,
            }
            : selectedTask.assignee
              ? {
                id: selectedTask.assignee.id,
                firstName: selectedTask.assignee.firstName,
                lastName: selectedTask.assignee.lastName,
              }
              : null,
        });
        return;
      }

      setTask(selectedTask);
      return;
    }

    if (projectIdFromQuery) {
      const projectRes = await axios.get<ProjectDetailsResponse>(
        `/project/${projectIdFromQuery}`
      );
      setAssignableMembers(projectRes.data.members || []);
      // setAvailableSprints(extractSprints(projectRes.data.tasks || []));
      setAvailableSprints((projectRes.data.sprints || []).map(s => ({ id: s.id, name: s.name })));
      setMetaLoadedProjectId(projectRes.data.project.id);
      const taskFromProject = (projectRes.data.tasks || []).find(
        (t) => Number(t.id) === taskId
      );
      const createdBy =
        projectRes.data.project.createdBy ?? projectRes.data.project.creator?.id;
      setTask(
        taskFromProject
          ? {
            ...taskFromProject,
            projectId: projectRes.data.project.id,
            project: {
              id: projectRes.data.project.id,
              name: projectRes.data.project.name,
              createdBy,
            },
            assignedTo: taskFromProject.assignee?.id ?? null,
            assignee: taskFromProject.assignee
              ? {
                id: taskFromProject.assignee.id,
                firstName: taskFromProject.assignee.firstName,
                lastName: taskFromProject.assignee.lastName,
              }
              : null,
          }
          : null
      );
      return;
    }

    setTask(null);
  }, [projectIdFromQuery, taskId]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) return;

    const loadRoles = async () => {
      try {
        const res = await axios.get<{ projects: Array<{ id: number; userRoleInProject: string }> }>(
          "/project/my-projects"
        );
        const roles: Record<number, string> = {};
        for (const p of res.data.projects || []) {
          roles[p.id] = p.userRoleInProject;
        }
        setProjectRoles(roles);
      } catch {
        setProjectRoles({});
      }
    };

    const loadUserPublic = async () => {
      try {
        const res = await axios.get<{ user: UserPublicData }>("/user/user-public-data");
        setUserPublic(res.data.user);
      } catch {
        setUserPublic(null);
      }
    };

    loadRoles();
    loadUserPublic();
  }, [user, userLoading]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!taskId || Number.isNaN(taskId)) {
      setLoading(false);
      setError("ID task invalid.");
      return;
    }

    const run = async () => {
      try {
        setLoading(true);
        setError(null);
        await loadTask();
      } catch (err: any) {
        setTask(null);
        setError(
          err?.response?.data?.error || "Nu am putut încărca task-ul."
        );
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [loadTask, router, taskId, user, userLoading]);

  useEffect(() => {
    if (!task) return;
    const assignedUserId = task.assignedTo ?? task.assignee?.id ?? 0;
    setForm({
      title: task.title || "",
      description: task.description || "",
      status: task.status,
      priority: (task.priority || "") as "" | TaskPriority,
      dueDate: toDateInputValue(task.dueDate),
      storyPointEstimate:
        task.storyPointEstimate === null || task.storyPointEstimate === undefined
          ? ""
          : String(task.storyPointEstimate),
      assignedTo: String(assignedUserId || 0),
      sprintId: task.sprint?.id ? String(task.sprint.id) : "",
    });
    setSaveError(null);
    setSaveSuccess(null);
    setIsEditing(false);
  }, [task]);

  const canEditTask = useMemo(() => {
    if (!task || !user) return false;
    const role = projectRoles[task.projectId];
    const isManager = role === "manager";
    const isCreatorRole = role === "creator";
    const isProjectCreator =
      Number(task.project?.createdBy) === Number(user.id);
    return isManager || isCreatorRole || isProjectCreator;
  }, [projectRoles, task, user]);

  const canSeeTeamTasks = useMemo(
    () => Object.values(projectRoles).some((r) => r === "manager" || r === "creator"),
    [projectRoles]
  );

  const canToggleFavorite = useMemo(() => {
    if (!task || !user) return false;
    const role = projectRoles[task.projectId];
    const assignedUserId = task.assignedTo ?? task.assignee?.id ?? null;
    const isAssignedToMe = assignedUserId != null && Number(assignedUserId) === Number(user.id);
    // Membru: vede doar task-urile lui, deci poate folosi favorite.
    // Manager/creator: doar pentru task-urile asignate lui.
    if (role === "member") return true;
    return isAssignedToMe;
  }, [projectRoles, task, user]);

  const currentMemberId = useMemo(() => {
    const firstName = userPublic?.firstName || user?.firstName;
    const lastName = userPublic?.lastName;
    if (!firstName || !lastName) return null;
    const match = assignableMembers.find(
      (member) => member.firstName === firstName && member.lastName === lastName
    );
    return match?.userId ?? null;
  }, [assignableMembers, user, userPublic]);

  const handleToggleFavorite = async () => {
    if (!task || !canToggleFavorite || togglingFavorite) return;

    try {
      setTogglingFavorite(true);
      if (task.isFavorite) {
        await axios.delete(`/tasks/favorites/${taskId}`);
        setTask((prev) => (prev ? { ...prev, isFavorite: false } : prev));
        toast.success("Eliminat de la favorite.");
      } else {
        await axios.post(`/tasks/favorites/add`, { taskId });
        setTask((prev) => (prev ? { ...prev, isFavorite: true } : prev));
        toast.success("Adăugat la favorite.");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Eroare la actualizarea favoritelor.");
    } finally {
      setTogglingFavorite(false);
    }
  };

  const ensureProjectMetaLoaded = useCallback(async () => {
    if (!task) return;
    if (metaLoadedProjectId === task.projectId) return;
    if (loadingMeta) return;

    try {
      setLoadingMeta(true);
      const res = await axios.get<ProjectDetailsResponse>(`/project/${task.projectId}`);
      setAssignableMembers(res.data.members || []);
      // setAvailableSprints(extractSprints(res.data.tasks || []));
      setAvailableSprints((res.data.sprints || []).map(s => ({ id: s.id, name: s.name })));
      setMetaLoadedProjectId(res.data.project.id);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || "Nu am putut încărca datele proiectului."
      );
    } finally {
      setLoadingMeta(false);
    }
  }, [loadingMeta, metaLoadedProjectId, task]);

  const loadComments = useCallback(async () => {
    if (!task) return;
    try {
      setLoadingComments(true);
      const res = await axios.get<{ comments: TaskComment[] }>(
        `/tasks/comments/all/${task.id}`
      );
      const normalized = (res.data.comments || []).map((comment) => {
        const author = comment.user || comment.User;
        return author ? { ...comment, user: author } : comment;
      });
      setComments(normalized);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || "Nu am putut încărca comentariile."
      );
    } finally {
      setLoadingComments(false);
    }
  }, [task]);

  useEffect(() => {
    if (!task) return;
    loadComments();
  }, [loadComments, task]);

  const handleOpenAssignModal = async () => {
    if (!task || !canEditTask) return;

    setShowAssignModal(true);
    setSelectedMemberId("");

    try {
      setLoadingMembers(true);
      await ensureProjectMetaLoaded();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || "Nu am putut încărca membrii proiectului."
      );
      setAssignableMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleAddComment = async () => {
    if (!task || !newCommentText.trim() || addingComment) return;
    try {
      setAddingComment(true);
      await axios.post<{ created: TaskComment }>(
        "/tasks/comments/add",
        { taskId: task.id, content: newCommentText.trim() }
      );
      setNewCommentText("");
      await loadComments();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || "Nu am putut adăuga comentariul."
      );
    } finally {
      setAddingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (deletingCommentId) return;
    try {
      setDeletingCommentId(commentId);
      await axios.delete(`/tasks/comments/delete/${commentId}`);
      setComments((prev) => prev.filter((comment) => comment.id !== commentId));
      toast.success("Comentariu șters.");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || "Nu am putut șterge comentariul."
      );
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleAssignSubmit = async () => {
    if (!task || !canEditTask || !selectedMemberId) return;

    try {
      setAssigningLoading(true);
      await axios.post("/tasks/assign-task", {
        taskId: taskId,
        memberId: Number(selectedMemberId),
      });
      toast.success("Task asignat cu succes.");
      setShowAssignModal(false);
      await loadTask();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Eroare la asignarea task-ului.");
    } finally {
      setAssigningLoading(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!task || !canEditTask || deletingTask) return;
    if (!confirm(`Ești sigur că vrei să ștergi task-ul "${task.title}"?`)) return;

    try {
      setDeletingTask(true);
      await axios.delete(`/tasks/${taskId}`);
      toast.success("Task șters cu succes.");
      router.push("/my-tasks");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Eroare la ștergerea task-ului.");
    } finally {
      setDeletingTask(false);
    }
  };

  const handleCancelEdit = () => {
    if (!task) return;
    const assignedUserId = task.assignedTo ?? task.assignee?.id ?? 0;
    setForm({
      title: task.title || "",
      description: task.description || "",
      status: task.status,
      priority: (task.priority || "") as "" | TaskPriority,
      dueDate: toDateInputValue(task.dueDate),
      storyPointEstimate:
        task.storyPointEstimate === null || task.storyPointEstimate === undefined
          ? ""
          : String(task.storyPointEstimate),
      assignedTo: String(assignedUserId || 0),
      sprintId: task.sprint?.id ? String(task.sprint.id) : "",
    });
    setSaveError(null);
    setSaveSuccess(null);
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!task) return;
    if (!canEditTask) return;

    if (!form.title.trim()) {
      setSaveError("Titlul este obligatoriu.");
      return;
    }

    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      description: form.description,
      status: form.status,
    };

    if (form.priority) payload.priority = form.priority;
    if (form.dueDate) payload.dueDate = form.dueDate;

    if (form.storyPointEstimate.trim() !== "") {
      const sp = Number(form.storyPointEstimate);
      if (!Number.isFinite(sp)) {
        setSaveError("Story points trebuie să fie un număr.");
        return;
      }
      payload.storyPointEstimate = sp;
    }

    const currentAssignedUserId = task.assignedTo ?? task.assignee?.id ?? 0;
    const desiredAssignedUserId = Number(form.assignedTo);
    if (
      Number.isFinite(desiredAssignedUserId) &&
      Number(desiredAssignedUserId) !== Number(currentAssignedUserId)
    ) {
      payload.assignedTo = desiredAssignedUserId;
    }

    const currentSprintId = task.sprint?.id ?? null;
    if (form.sprintId) {
      const desiredSprintId = Number(form.sprintId);
      if (!Number.isFinite(desiredSprintId)) {
        setSaveError("Sprintul trebuie să fie un număr.");
        return;
      }
      if (currentSprintId == null || Number(desiredSprintId) !== Number(currentSprintId)) {
        payload.sprintId = desiredSprintId;
      }
    }

    try {
      setSaving(true);
      setSaveError(null);
      setSaveSuccess(null);

      await axios.put(`/tasks/edit-task/${taskId}`, payload);
      setIsEditing(false);
      setSaveSuccess("Modificările au fost salvate.");
      await loadTask();
    } catch (err: any) {
      const backendError =
        err?.response?.data?.error ||
        err?.response?.data?.errors?.[0]?.msg ||
        "Nu am putut salva modificarile.";
      setSaveError(backendError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="py-4" style={{ maxWidth: 1200 }}>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <Button
          variant="link"
          className="px-0 text-decoration-none"
          onClick={() => router.back()}
        >
          &larr; Înapoi
        </Button>

        <Link href="/my-tasks" className="text-decoration-none">
          {canSeeTeamTasks
            ? "Vezi task-urile mele și ale echipei"
            : "Vezi task-urile mele"}
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : error ? (
        <Alert variant="danger">{error}</Alert>
      ) : !task ? (
        <Alert variant="warning">Task inexistent.</Alert>
      ) : (
        <Card className="shadow-sm border-0">
          <Card.Header className="bg-white d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {canToggleFavorite ? (
                <Button
                  variant="light"
                  size="sm"
                  className="p-1 border-0"
                  title={
                    (task.isFavorite ? "Elimină de la favorite" : "Adaugă la favorite") +
                    (togglingFavorite ? "..." : "")
                  }
                  onClick={handleToggleFavorite}
                  disabled={togglingFavorite}
                >
                  {togglingFavorite ? (
                    <Spinner animation="border" size="sm" />
                  ) : task.isFavorite ? (
                    <FaStar className="text-warning" />
                  ) : (
                    <FaRegStar className="text-muted" />
                  )}
                </Button>
              ) : null}

              <h4 className="mb-0">{task.title}</h4>
              <Badge bg={statusVariant(task.status)} className="text-capitalize">
                {taskStatusLabel(task.status)}
              </Badge>
              <Badge
                bg={priorityVariant(task.priority)}
                className="text-capitalize"
              >
                {taskPriorityLabel(task.priority)}
              </Badge>
            </div>

            {task.project?.id ? (
              <Link
                href={`/projects/${task.project.id}`}
                className="text-decoration-none small d-flex align-items-center"
              >
                <FaFolderOpen className="me-2" />
                Proiect: {task.project.name}
              </Link>
            ) : null}
          </Card.Header>

          <Card.Body>
            <div className="d-flex justify-content-end align-items-center mb-3">
              {!isEditing ? (
                canEditTask ? (
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={handleOpenAssignModal}
                    >
                      <FaUserPlus className="me-2" />
                      Asignează
                    </Button>

                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={handleDeleteTask}
                      disabled={deletingTask}
                      title="Șterge task"
                      aria-label="Șterge task"
                    >
                      {deletingTask ? (
                        <Spinner size="sm" />
                      ) : (
                        <FaTrash />
                      )}
                    </Button>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        await ensureProjectMetaLoaded();
                        setIsEditing(true);
                      }}
                      title="Editează task"
                    >
                      <FaPen className="me-2" />
                      Editează
                    </Button>
                  </div>
                ) : null
              ) : (
                <div className="d-flex gap-2">
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    Renunță
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? <Spinner size="sm" /> : "Salvează"}
                  </Button>
                </div>
              )}
            </div>

            {saveError ? <Alert variant="danger">{saveError}</Alert> : null}
            {saveSuccess ? <Alert variant="success">{saveSuccess}</Alert> : null}

            <Row className="g-4">
              <Col lg={8} md={7}>
                {!isEditing ? (
                  <>
                    <p className="text-muted mb-3" style={{ whiteSpace: "pre-wrap" }}>
                      {task.description || "Fără descriere."}
                    </p>

                    <div className="d-flex flex-wrap gap-3 small mb-4">
                      <div className="d-flex align-items-center text-primary">
                        <FaUser className="me-2" />
                        <span>
                          {task.assignee
                            ? `${task.assignee.firstName} ${task.assignee.lastName}`
                            : "Neasignat"}
                        </span>
                      </div>

                      <div className="d-flex align-items-center text-danger">
                        <FaCalendarAlt className="me-2" />
                        <span>Termen limită: {formatDate(task.dueDate)}</span>
                      </div>

                      <div className="d-flex align-items-center text-dark">
                        <FaAsterisk className="me-2" />
                        <span>
                          Story points:{" "}
                          {task.storyPointEstimate === null
                            ? "-"
                            : task.storyPointEstimate}
                        </span>
                      </div>

                      <div className="d-flex align-items-center text-muted">
                        <FaClock className="me-2" />
                        <span>Actualizat: {formatDateTime(task.updatedAt)}</span>
                      </div>

                      {task.sprint?.name ? (
                        <div className="d-flex align-items-center text-muted">
                          <FaClock className="me-2" />
                          <span>Sprint: {task.sprint.name}</span>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <Form className="mb-4">
                    <Form.Group className="mb-3">
                      <Form.Label>Titlu</Form.Label>
                      <Form.Control
                        value={form.title}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Descriere</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={6}
                        value={form.description}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                      />
                    </Form.Group>
                  </Form>
                )}

                <div className="mt-4">
                  <Card className="border-0 bg-light">
                    <Card.Body>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="mb-0">Comentarii</h6>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          onClick={loadComments}
                          disabled={loadingComments}
                        >
                          Reîncarcă
                        </Button>
                      </div>

                      {loadingComments ? (
                        <div className="text-center py-3">
                          <Spinner animation="border" size="sm" />
                        </div>
                      ) : comments.length === 0 ? (
                        <p className="text-muted mb-3">Nu există comentarii pentru acest task.</p>
                      ) : (
                        <div
                          className="mb-3 pe-2"
                          style={{ maxHeight: 280, overflowY: "auto" }}
                        >
                          <div className="d-flex flex-column gap-2">
                            {comments.map((comment) => {
                            const author = comment.user || comment.User;
                            const member = assignableMembers.find(
                              (m) => Number(m.userId) === Number(comment.authorId)
                            );
                            const authorLabel = author
                              ? [author.firstName, author.lastName].filter(Boolean).join(" ")
                              : member
                                ? `${member.firstName} ${member.lastName}`
                                : `Autor #${comment.authorId}`;
                            const isAdmin = user?.role === "admin";
                            const isTaskOwner =
                              task?.createdBy != null &&
                              Number(task.createdBy) === Number(user?.id);
                            const userEmail = user?.email?.toLowerCase?.() ?? "";
                            const authorEmail = author?.email?.toLowerCase?.() ?? "";
                            const isAuthor =
                              (author?.id != null &&
                                user?.id != null &&
                                Number(author.id) === Number(user.id)) ||
                              (userEmail && authorEmail && userEmail === authorEmail) ||
                              (comment.authorId != null &&
                                user?.id != null &&
                                Number(comment.authorId) === Number(user.id)) ||
                              (comment.authorId != null &&
                                currentMemberId != null &&
                                Number(comment.authorId) === Number(currentMemberId));
                            const canDelete = isAuthor || canEditTask || isAdmin || isTaskOwner;

                            return (
                              <Card key={comment.id} className="border-0 shadow-sm">
                                <Card.Body className="py-2 px-3">
                                  <div className="d-flex justify-content-between align-items-center mb-1">
                                    <small className="fw-bold text-primary">{authorLabel}</small>
                                    <div className="d-flex align-items-center gap-2">
                                      <small className="text-muted" style={{ fontSize: "0.75rem" }}>
                                        {formatDateTime(comment.createdAt)}
                                      </small>
                                      {canDelete ? (
                                        <Button
                                          variant="link"
                                          size="sm"
                                          className="p-0 text-danger"
                                          onClick={() => handleDeleteComment(comment.id)}
                                          disabled={deletingCommentId === comment.id}
                                          title="Șterge comentariul"
                                        >
                                          <FaTrash />
                                        </Button>
                                      ) : null}
                                    </div>
                                  </div>
                                  <div className="text-dark" style={{ whiteSpace: "pre-wrap" }}>
                                    {comment.body}
                                  </div>
                                </Card.Body>
                              </Card>
                            );
                            })}
                          </div>
                        </div>
                      )}

                      <Form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddComment();
                        }}
                      >
                        <Form.Group className="mb-2">
                          <Form.Control
                            as="textarea"
                            rows={3}
                            placeholder="Scrie un comentariu..."
                            value={newCommentText}
                            onChange={(e) => setNewCommentText(e.target.value)}
                          />
                        </Form.Group>
                        <div className="d-flex justify-content-end">
                          <Button
                            variant="primary"
                            size="sm"
                            type="submit"
                            disabled={!newCommentText.trim() || addingComment}
                          >
                            {addingComment ? <Spinner size="sm" /> : "Adaugă comentariu"}
                          </Button>
                        </div>
                      </Form>
                    </Card.Body>
                  </Card>
                </div>
              </Col>

              <Col lg={4} md={5}>
                <Card className="border-0 bg-light">
                  <Card.Body>
                    <Form.Group className="mb-3">
                      <Form.Label>Status</Form.Label>
                      <Form.Select
                        value={form.status}
                        disabled={!isEditing}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            status: e.target.value as TaskStatus,
                          }))
                        }
                      >
                        <option value="not_started">Neînceput</option>
                        <option value="in_progress">În lucru</option>
                        <option value="stuck">Blocat</option>
                        <option value="in_testing">În testare</option>
                        <option value="completed">Finalizat</option>
                      </Form.Select>
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Asignează</Form.Label>
                      <Form.Select
                        value={form.assignedTo}
                        disabled={!isEditing || loadingMeta}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            assignedTo: e.target.value,
                          }))
                        }
                      >
                        <option value="0">Neasignat</option>
                        {task.assignee &&
                          (task.assignedTo ?? task.assignee?.id) &&
                          !assignableMembers.some(
                            (m) => Number(m.userId) === Number(task.assignedTo ?? task.assignee?.id)
                          ) ? (
                          <option value={String(task.assignedTo ?? task.assignee?.id)}>
                            {task.assignee.firstName} {task.assignee.lastName}
                          </option>
                        ) : null}
                        {assignableMembers.map((m) => (
                          <option key={m.userId} value={String(m.userId)}>
                            {m.firstName} {m.lastName}
                          </option>
                        ))}
                      </Form.Select>
                      {loadingMeta ? (
                        <div className="small text-muted mt-1">Se încarcă membrii proiectului...</div>
                      ) : null}
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Sprint</Form.Label>
                      <Form.Select
                        value={form.sprintId}
                        disabled={!isEditing || loadingMeta}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            sprintId: e.target.value,
                          }))
                        }
                      >
                        <option value="">
                          {task.sprint?.name ? `Sprint curent: ${task.sprint.name}` : "Niciun sprint"}
                        </option>
                        {availableSprints.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.name}
                          </option>
                        ))}
                      </Form.Select>
                      {loadingMeta ? (
                        <div className="small text-muted mt-1">Se încarcă sprinturile...</div>
                      ) : null}
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Prioritate</Form.Label>
                      <Form.Select
                        value={form.priority}
                        disabled={!isEditing}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            priority: e.target.value as "" | TaskPriority,
                          }))
                        }
                      >
                        <option value="">Fără prioritate</option>
                        <option value="low">Scăzută</option>
                        <option value="medium">Mediu</option>
                        <option value="high">Ridicată</option>
                      </Form.Select>
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Termen limită</Form.Label>
                      <Form.Control
                        type="date"
                        value={form.dueDate}
                        disabled={!isEditing}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            dueDate: e.target.value,
                          }))
                        }
                      />
                    </Form.Group>

                    <Form.Group>
                      <Form.Label>Story points</Form.Label>
                      <Form.Control
                        type="number"
                        min={1}
                        max={999}
                        value={form.storyPointEstimate}
                        disabled={!isEditing}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            storyPointEstimate: e.target.value,
                          }))
                        }
                        placeholder="-"
                      />
                    </Form.Group>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </Card.Body>
        </Card>
      )}

      <Modal
        show={showAssignModal}
        onHide={() => setShowAssignModal(false)}
        centered
        size="sm"
      >
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">Asignează task</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loadingMembers ? (
            <div className="text-center py-3">
              <Spinner animation="border" size="sm" /> Se încarcă membrii...
            </div>
          ) : (
            <Form>
              <Form.Group className="mb-3">
                <Form.Label>Alege un membru:</Form.Label>
                <Form.Select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                >
                  <option value="">-- Selectează --</option>
                  {assignableMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.firstName} {m.lastName} ({m.userRoleInProject})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <div className="d-flex justify-content-end">
                <Button
                  variant="success"
                  onClick={handleAssignSubmit}
                  disabled={!selectedMemberId || assigningLoading}
                >
                  {assigningLoading ? <Spinner size="sm" /> : "Salvează"}
                </Button>
              </div>
            </Form>
          )}
        </Modal.Body>
      </Modal>
    </Container>
  );
}






