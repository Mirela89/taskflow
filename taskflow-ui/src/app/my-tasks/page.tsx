/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import type { NextPage } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import axios from "../../lib/axios";
import {
  Container,
  Row,
  Col,
  Card,
  Spinner,
  Alert,
  Badge,
  Form,
  Button,
  Modal,
} from "react-bootstrap";
import {
  FaStar,
  FaRegStar,
  FaRegStickyNote,
  FaUser,
  FaCalendarAlt,
  FaClock,
  FaAsterisk,
  FaTrash,
  FaUserPlus
} from "react-icons/fa";
import { useUser } from "../../contexts/UserContext";
import { toast } from "react-toastify";
import { formatDate, formatDateTime } from "@/lib/dateFormat";

export enum TaskStatus {
  NotStarted = "not_started",
  InProgress = "in_progress",
  Stuck = "stuck",
  InTesting = "in_testing",
  Finished = "completed",
}

interface Task {
  id: number;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: "low" | "medium" | "high";
  dueDate?: string;
  storyPointEstimate?: number;
  updatedAt?: string;
  projectId: number;
  isFavorite?: boolean;
  assignedTo?: number;
  assignee?: {
    id?: number;
    firstName: string;
    lastName: string;
  };
  project?: {
    name: string;
  };
  sprint?: {
    name: string;
  }
}

interface ProjectMember {
  userId: number;
  firstName: string;
  lastName: string;
  userRoleInProject: "member" | "manager";
}

interface UserPublicData {
  firstName: string;
  lastName: string;
}

const MyTasksPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [togglingFavoriteId, setTogglingFavoriteId] = useState<number | null>(null);
  const [projectRoles, setProjectRoles] = useState<Record<number, string>>({});
  const [commentCounts, setCommentCounts] = useState<Record<number, number>>({});
  const [loadingCommentCounts, setLoadingCommentCounts] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [activeTaskForAssign, setActiveTaskForAssign] = useState<Task | null>(null);
  const [assignableMembers, setAssignableMembers] = useState<ProjectMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);
  const [userPublic, setUserPublic] = useState<UserPublicData | null>(null);

  const canSeeTeamTasks = Object.values(projectRoles).some(
    (r) => r === "manager" || r === "creator"
  );

  const favoritesOnly = useMemo(() => {
    const fav = searchParams.get("favorites");
    return fav === "1" || fav === "true";
  }, [searchParams]);

  const visibleTasks = favoritesOnly ? tasks.filter((t) => t.isFavorite) : tasks;

  useEffect(() => {
    if (tasks.length === 0) return;
    let cancelled = false;
    const fetchCounts = async () => {
      try {
        setLoadingCommentCounts(true);
        const entries = await Promise.all(
          tasks.map(async (task) => {
            try {
              const res = await axios.get<{ comments: Array<{ id: number }> }>(
                `/tasks/comments/all/${task.id}`
              );
              return [task.id, res.data.comments?.length ?? 0] as const;
            } catch {
              return [task.id, 0] as const;
            }
          })
        );
        if (!cancelled) {
          setCommentCounts((prev) => {
            const next = { ...prev };
            entries.forEach(([id, count]) => {
              next[id] = count;
            });
            return next;
          });
        }
      } finally {
        if (!cancelled) setLoadingCommentCounts(false);
      }
    };
    fetchCounts();
    return () => {
      cancelled = true;
    };
  }, [tasks]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) return;

    const loadUserPublic = async () => {
      try {
        const res = await axios.get<{ user: UserPublicData }>("/user/user-public-data");
        setUserPublic(res.data.user);
      } catch {
        setUserPublic(null);
      }
    };

    loadUserPublic();
  }, [user, userLoading]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }


    const fetchAllData = async () => {
      try {
        setLoading(true);
        const myTasksRes = await axios.get<{ tasks: Task[] }>("/tasks/my-tasks", {
          params: favoritesOnly ? { isFavorite: true } : undefined,
        });
        let allTasks: Task[] = myTasksRes.data.tasks || [];
        const myProjectsRes = await axios.get<{ projects: any[] }>("/project/my-projects");
        const allProjects = myProjectsRes.data.projects || [];
        const rolesMap: Record<number, string> = {};
        allProjects.forEach((p) => {
          rolesMap[p.id] = p.userRoleInProject;
        });
        setProjectRoles(rolesMap);
        // În modul "Favorite" ne bazăm strict pe filtrarea backend-ului
        // ca să nu includem task-uri non-favorite în listă.
        if (!favoritesOnly) {
          const managedProjects = allProjects.filter(
            (p) => p.userRoleInProject === "manager" || p.userRoleInProject === "creator"
          );
          if (managedProjects.length > 0) {
            const projectPromises = managedProjects.map((p) =>
              axios.get(`/project/${p.id}`)
            );
            const projectResponses = await Promise.all(projectPromises);
            projectResponses.forEach((res) => {
              const projectData = res.data;
              const projectTasks = projectData.tasks || [];
              const projectName = projectData.project.name;
              const formattedTasks: Task[] = projectTasks.map((t: any) => ({
                ...t,
                projectId: projectData.project.id,
                project: { name: projectName },
                assignedTo: t.assignedTo ?? t.assignee?.id ?? undefined,
                assignee: t.assignee
                  ? {
                    id: t.assignee.id,
                    firstName: t.assignee.firstName,
                    lastName: t.assignee.lastName,
                  }
                  : undefined,
              }));
              allTasks = [...allTasks, ...formattedTasks];
            });
          }
        }
        const uniqueTasksMap = new Map<number, Task>();
        allTasks.forEach(t => {
          const existing = uniqueTasksMap.get(t.id);
          if (existing) {
            uniqueTasksMap.set(t.id, {
              ...existing,
              ...t,
              assignedTo: t.assignedTo ?? existing.assignedTo,
              assignee: t.assignee ?? existing.assignee,
              isFavorite: Boolean(existing.isFavorite) || Boolean(t.isFavorite),
            });
          } else {
            uniqueTasksMap.set(t.id, t);
          }
        });
        const uniqueTasks = Array.from(uniqueTasksMap.values());
        setTasks(uniqueTasks);
      } catch (err: any) {
        console.error(err);
        setError(err.response?.data?.error || "A apărut o eroare la preluarea datelor.");
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, [favoritesOnly, user, userLoading, router]);

  const handleDeleteTask = async (task: Task) => {
    if (!confirm(`Ești sigur că vrei să ștergi task-ul "${task.title}"?`)) return;
    try {
      setDeletingTaskId(task.id);
      await axios.delete(`/tasks/${task.id}`);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      toast.success("Task șters cu succes.");
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Nu s-a putut șterge task-ul.");
    } finally {
      setDeletingTaskId(null);
    }
  };

  const handleOpenAssignModal = async (task: Task) => {
    setActiveTaskForAssign(task);
    setShowAssignModal(true);
    setLoadingMembers(true);
    setAssignableMembers([]);
    setSelectedMemberId(task.assignedTo ? task.assignedTo.toString() : "");
    try {
      const res = await axios.get(`/project/${task.projectId}`);
      if (res.data && res.data.members) {
        setAssignableMembers(res.data.members);
      }
    } catch (err) {
      toast.error("Nu am putut încărca membrii.");
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleAssignSubmit = async () => {
    if (!activeTaskForAssign) return;
    // const targetId = selectedMemberId ? Number(selectedMemberId) : null;
    const targetId = selectedMemberId ? Number(selectedMemberId) : 0;
    try {
      setAssigningLoading(true);
      await axios.post("/tasks/assign-task", {
        taskId: activeTaskForAssign.id,
        memberId: targetId
      });
      const selectedMemberDetails = assignableMembers.find(m => m.userId == targetId);
      setTasks(prevTasks => prevTasks.map(task => {
        if (task.id === activeTaskForAssign.id) {
          const newAssignee = selectedMemberDetails
            ? {
              id: selectedMemberDetails.userId,
              firstName: selectedMemberDetails.firstName,
              lastName: selectedMemberDetails.lastName
            }
            : undefined;
          return {
            ...task,
            // assignedTo: targetId || undefined,
            // assignee: newAssignee
            assignedTo: targetId === 0 ? undefined : targetId,
            assignee: targetId === 0 ? undefined : newAssignee
          };
        }
        return task;
      }));
      toast.success("Task asignat cu succes!");
      setShowAssignModal(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Eroare la asignare.");
    } finally {
      setAssigningLoading(false);
    }
  };

  const handleToggleFavorite = async (task: Task) => {
    if (togglingFavoriteId === task.id) return;
    if (!user) {
      toast.error("Trebuie să fii autentificat pentru a gestiona favoritele.");
      return;
    }

    const userRole = projectRoles[task.projectId];
    const canManage = userRole === "manager" || userRole === "creator";
    const assignedUserId = task.assignedTo ?? task.assignee?.id ?? null;
    // const isAssignedToMe = assignedUserId != null && Number(assignedUserId) === Number(user.id);
    const myFirstName = (userPublic?.firstName ?? user.firstName ?? "").toLowerCase();
    const myLastName = (userPublic?.lastName ?? "").toLowerCase();

    const isAssignedToMe =
      (assignedUserId != null && user?.id != null && Number(assignedUserId) === Number(user.id)) ||
      (!!task.assignee &&
        task.assignee.firstName?.toLowerCase() === myFirstName &&
        task.assignee.lastName?.toLowerCase() === myLastName);

    if (canManage && !isAssignedToMe) {
      toast.info("Poți adăuga la favorite doar task-urile asignate ție.");
      return;
    }

    try {
      setTogglingFavoriteId(task.id);
      if (task.isFavorite) {
        await axios.delete(`/tasks/favorites/${task.id}`);
        toast.info("Task eliminat de la favorite.");
      } else {
        await axios.post(`/tasks/favorites/add`, { taskId: task.id });
        toast.success("Task adăugat la favorite!");
      }
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isFavorite: !t.isFavorite } : t)));
    } catch (err) {
      toast.error("Eroare favorite.");
    } finally {
      setTogglingFavoriteId(null);
    }
  };

  const handleStatusChange = async (taskId: number, newStatus: string) => {
    try {
      setUpdatingTaskId(taskId);
      await axios.put(`/tasks/${taskId}`, { status: newStatus });
      setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, status: newStatus as TaskStatus, updatedAt: new Date().toISOString() } : t));
      toast.success("Status actualizat!");
    } catch (err) {
      toast.error("Eroare actualizare status.");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const formatPriority = (p: string) => {
    if (p === "low") return <Badge bg="success">Scăzută</Badge>;
    if (p === "medium") return <Badge bg="warning" text="dark">Mediu</Badge>;
    if (p === "high") return <Badge bg="danger">Ridicată</Badge>;
    return <Badge bg="secondary">Nespecificată</Badge>;
  };

  const getBorderColor = (status: TaskStatus) => {
    switch (status) {
      case TaskStatus.Finished: return '#198754';
      case TaskStatus.Stuck: return '#dc3545';
      case TaskStatus.InProgress: return '#0d6efd';
      case TaskStatus.InTesting: return '#ffc107';
      default: return '#dee2e6';
    }
  };

  if (userLoading || loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" variant="primary" />
      </Container>
    );
  }

  if (!user) return null;

  return (
    <Container className="py-4">
      <div className="mb-3">
        <Button
          variant="link"
          className="px-0 mb-3 text-decoration-none"
          onClick={() => router.back()}
        >
          &larr; Înapoi
        </Button>
      </div>
      <Row className="mb-4">
        <Col>
          <h2>
            {canSeeTeamTasks ? "Task-urile mele și ale echipei" : "Task-urile mele"}
          </h2>
          <p className="text-muted">
            {canSeeTeamTasks
              ? "Aici vezi task-urile tale și toate task-urile din proiectele administrate."
              : "Aici vezi task-urile asignate ție."}
          </p>
        </Col>
        <Col xs="auto" className="d-flex align-items-start">
          <div className="d-flex gap-2">
            <Button
              variant={favoritesOnly ? "outline-secondary" : "secondary"}
              size="sm"
              onClick={() => {
                router.replace("/my-tasks");
              }}
            >
              Toate
            </Button>
            <Button
              variant={favoritesOnly ? "warning" : "outline-warning"}
              size="sm"
              onClick={() => {
                router.replace("/my-tasks?favorites=1");
              }}
            >
              Favorite
            </Button>
          </div>
        </Col>
      </Row>
      {error && <Alert variant="danger">{error}</Alert>}
      {visibleTasks.length === 0 && !error ? (
        <Alert variant="info">
          {favoritesOnly
            ? "Nu există task-uri favorite momentan."
            : "Nu există task-uri vizibile momentan."}
        </Alert>
      ) : (
        <Row>
          {visibleTasks
            .sort((a, b) => (b.isFavorite === a.isFavorite ? 0 : b.isFavorite ? 1 : -1))
            .map((task) => {
              const userRole = projectRoles[task.projectId];
              const canManage = userRole === "manager" || userRole === "creator";
              const assignedUserId = task.assignedTo ?? task.assignee?.id ?? null;

              const myFirstName = (userPublic?.firstName ?? user?.firstName ?? "").toLowerCase();
              const myLastName = (userPublic?.lastName ?? "").toLowerCase();

              const isAssignedToMe =
                (assignedUserId != null && user?.id != null && Number(assignedUserId) === Number(user.id)) ||
                (!!task.assignee &&
                  task.assignee.firstName?.toLowerCase() === myFirstName &&
                  task.assignee.lastName?.toLowerCase() === myLastName);

              const canToggleStar = !canManage || isAssignedToMe;

              return (
                <Col md={6} lg={4} className="mb-4" key={task.id}>
                  <Card
                    className="h-100 shadow-sm"
                    style={{ borderTop: `4px solid ${getBorderColor(task.status)}`, cursor: "pointer" }}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/task/${task.id}?projectId=${task.projectId}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/task/${task.id}?projectId=${task.projectId}`);
                      }
                    }}
                  >
                    <Card.Header className="d-flex justify-content-between align-items-center bg-white">
                      <div className="d-flex align-items-center gap-2">
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!canToggleStar) {
                              toast.info("Poți adăuga la favorite doar task-urile asignate ție.");
                              return;
                            }
                            handleToggleFavorite(task);
                          }}
                          style={{
                            cursor: canToggleStar ? "pointer" : "not-allowed",
                            opacity: canToggleStar ? 1 : 0.35,
                            display: "flex",
                            alignItems: "center",
                          }}
                          title={
                            canToggleStar
                              ? task.isFavorite
                                ? "Elimină de la favorite"
                                : "Adaugă la favorite"
                              : "Doar task-urile asignate ție pot fi favorite"
                          }
                        >
                          {togglingFavoriteId === task.id ? (
                            <Spinner animation="border" size="sm" variant="warning" className="me-1" />
                          ) : task.isFavorite ? (
                            <FaStar className="text-warning fs-5 me-1" />
                          ) : (
                            <FaRegStar className="text-muted fs-5 me-1" />
                          )}
                        </div>

                        <div
                          className="d-flex align-items-center text-muted"
                          title={`Comentarii: ${commentCounts[task.id] ?? 0}`}
                        >
                          <FaRegStickyNote className="fs-6" />
                          <span className="ms-1 small">
                            {loadingCommentCounts && commentCounts[task.id] === undefined
                              ? "..."
                              : commentCounts[task.id] ?? 0}
                          </span>
                        </div>

                        <small className="text-muted fw-bold ms-1 text-truncate" style={{ maxWidth: '150px' }}>
                          {task.project?.name || "Proiect necunoscut"}
                        </small>
                      </div>
                      {formatPriority(task.priority)}
                    </Card.Header>

                    <Card.Body>
                      <div className="d-flex justify-content-between align-items-start">
                        <Card.Title>
                          <Link
                            href={`/task/${task.id}?projectId=${task.projectId}`}
                            className="text-decoration-none text-dark hover-primary"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {task.title}
                          </Link>
                        </Card.Title>
                      </div>

                      <Card.Text className="text-muted small mb-3">
                        {task.description || "Fără descriere"}
                      </Card.Text>

                      <div className="mb-2 small text-primary fw-bold d-flex align-items-center">
                        <FaUser className="me-2" />
                        {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName}` : "Neasignat"}
                      </div>

                      {task.dueDate && (
                        <div className="mb-2 small text-danger d-flex align-items-center">
                          <FaCalendarAlt className="me-2" />
                          Deadline: {formatDate(task.dueDate)}
                        </div>
                      )}

                      {task.storyPointEstimate !== undefined && (
                        <div className="mb-2 small text-dark d-flex align-items-center">
                          <FaAsterisk className="me-2" />
                          Story Points: {task.storyPointEstimate}
                        </div>
                      )}

                      {task.updatedAt && (
                        <div className="mb-3 small text-muted d-flex align-items-center">
                          <FaClock className="me-2" />
                          Actualizat: {formatDateTime(task.updatedAt)}
                        </div>
                      )}

                      <hr />

                      <Form.Group controlId={`status-${task.id}`}>
                        <Form.Label className="small fw-bold">Modifică Status:</Form.Label>
                        <div className="d-flex align-items-center gap-2">
                          <Form.Select
                            size="sm"
                            value={task.status}
                            disabled={updatingTaskId === task.id}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleStatusChange(task.id, e.target.value)}
                            style={{
                              borderLeft: "4px solid",
                              borderLeftColor: task.status === TaskStatus.Finished ? '#198754' : '#0d6efd'
                            }}
                          >
                            <option value={TaskStatus.NotStarted}>⚪ Neînceput</option>
                            <option value={TaskStatus.InProgress}>🔵 În lucru</option>
                            <option value={TaskStatus.Stuck}>🔴 Blocat</option>
                            <option value={TaskStatus.InTesting}>🟡 În testare</option>
                            <option value={TaskStatus.Finished}>🟢 Finalizat</option>
                          </Form.Select>

                          {updatingTaskId === task.id && (
                            <Spinner size="sm" animation="border" variant="primary" />
                          )}
                        </div>
                      </Form.Group>
                    </Card.Body>

                    {canManage && (
                      <Card.Footer className="bg-white border-top-0 d-flex justify-content-end gap-2 pb-3">
                        <Button
                          variant="outline-primary"
                          size="sm"
                          title="Asignează utilizator"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAssignModal(task);
                          }}
                        >
                          <FaUserPlus /> Asignează
                        </Button>

                        <Button
                          variant="outline-danger"
                          size="sm"
                          title="Șterge Task"
                          disabled={deletingTaskId === task.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTask(task);
                          }}
                        >
                          {deletingTaskId === task.id ? <Spinner size="sm" /> : <FaTrash />}
                        </Button>
                      </Card.Footer>
                    )}
                  </Card>
                </Col>
              );
            })}
        </Row>
      )}
      <Modal show={showAssignModal} onHide={() => setShowAssignModal(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">Asignează Task</Modal.Title>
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
                  <option value="">Neasignat</option>
                  {assignableMembers.map(member => (
                    <option key={member.userId} value={member.userId}>
                      {member.firstName} {member.lastName} ({member.userRoleInProject})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <div className="d-flex justify-content-end">
                <Button
                  variant="success"
                  onClick={handleAssignSubmit}
                  disabled={assigningLoading}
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
};

export default MyTasksPage;
