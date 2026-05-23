/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import type { NextPage } from "next";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { formatDate } from "@/lib/dateFormat";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Badge,
  Form,
  Modal,
} from "react-bootstrap";
import { useUser } from "@/contexts/UserContext";
import { toast } from "react-toastify";
import Link from "next/link";

type ProjectRole = "creator" | "manager" | "member";

interface Project {
  id: number;
  name: string;
  description: string;
  priority: "low" | "medium" | "high" | null;
  dueDate: string | null;
  createdAt: string;
  userRoleInProject: ProjectRole;
}

interface ProjectMember {
  userId: number;
  firstName: string;
  lastName: string;
  userRoleInProject: "member" | "manager";
}

const MyProjectsPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ---- state pentru formularul de adăugare membru ----
  // const [showAddMemberFor, setShowAddMemberFor] = useState<number | null>(null);
  const [addMemberProjectId, setAddMemberProjectId] = useState<number | null>(
    null,
  );
  const [newUserEmail, setNewUserEmail] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<"member" | "manager">(
    "member",
  );
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberError, setAddMemberError] = useState<string | null>(null);

  // ---- state pentru formularul de adăugare task ----
  // const [showAddTaskFor, setShowAddTaskFor] = useState<number | null>(null);
  const [addTaskProjectId, setAddTaskProjectId] = useState<number | null>(null);
  const [loadingTaskMeta, setLoadingTaskMeta] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState<
    "not_started" | "in_progress" | "stuck" | "in_testing" | "finished"
  >("not_started");
  const [taskPriority, setTaskPriority] = useState<
    "" | "low" | "medium" | "high"
  >("");
  const [taskStoryPoints, setTaskStoryPoints] = useState<number>(0);
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskAssignedTo, setTaskAssignedTo] = useState("");
  const [addTaskLoading, setAddTaskLoading] = useState(false);
  const [addTaskError, setAddTaskError] = useState<string | null>(null);
  const hasRedirected = useRef(false);
  const [projectMembers, setProjectMembers] = useState<
    Record<number, ProjectMember[]>
  >({});

  type ProjectSprint = { id: number; name: string };

  const [projectSprints, setProjectSprints] = useState<
    Record<number, ProjectSprint[]>
  >({});
  const [taskSprintId, setTaskSprintId] = useState<string>("");

  const showAddMemberModal = addMemberProjectId !== null;
  const showAddTaskModal = addTaskProjectId !== null;

  const currentMembers = addTaskProjectId
    ? projectMembers[addTaskProjectId] || []
    : [];

  const currentSprints = addTaskProjectId
    ? projectSprints[addTaskProjectId] || []
    : [];

  const activeProjectName = useMemo(() => {
    const id = addMemberProjectId ?? addTaskProjectId;
    if (!id) return null;
    return projects.find((p) => p.id === id)?.name ?? null;
  }, [addMemberProjectId, addTaskProjectId, projects]);

  useEffect(() => {
    if (userLoading) return;
    if (hasRedirected.current) return;

    if (!user) {
      hasRedirected.current = true;
      toast.info("Trebuie să fii autentificat pentru a vedea proiectele.");
      router.replace("/login");
      return;
    }

    const fetchProjects = async () => {
      try {
        const res = await axios.get<{ projects: Project[] }>(
          "/project/my-projects",
        );
        setProjects(res.data.projects);
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            "A apărut o eroare la preluarea proiectelor.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [user, userLoading, router]);

  if (userLoading || loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
      </Container>
    );
  }

  if (!user) return null;

  const formatRole = (role: ProjectRole) => {
    if (role === "creator") return "Creator";
    if (role === "manager") return "Manager";
    return "Membru";
  };

  const formatPriority = (p: Project["priority"]) => {
    if (!p) return "Nespecificată";
    if (p === "low") return "Scăzută";
    if (p === "medium") return "Mediu";
    return "Ridicată";
  };

  // Încarcă membrii proiectului dacă nu i-am încărcat deja
  const loadProjectMembers = async (projectId: number) => {
    // dacă i-am mai încărcat, nu mai facem request
    if (projectMembers[projectId]) return;

    try {
      const res = await axios.get<{
        project: any;
        members: ProjectMember[];
        tasks: any[];
        sprints?: { id: number; name: string }[];
      }>(`/project/${projectId}`);

      setProjectMembers((prev) => ({
        ...prev,
        [projectId]: res.data.members,
      }));

      setProjectSprints((prev) => ({
        ...prev,
        [projectId]: (res.data.sprints || []).map((s) => ({
          id: s.id,
          name: s.name,
        })),
      }));
    } catch (err: any) {
      console.error("Eroare la preluarea membrilor proiectului:", err);
      toast.error("Nu s-au putut încărca membrii proiectului.");
    }
  };

  // ---- Membri ----
  const handleOpenAddMember = (projectId: number) => {
    setAddMemberProjectId(projectId);
    setNewUserEmail("");
    setNewUserRole("member");
    setAddMemberError(null);
  };

  const handleCloseAddMember = () => {
    setAddMemberProjectId(null);
    setNewUserEmail("");
    setNewUserRole("member");
    setAddMemberError(null);
  };

  const handleAddMember = async () => {
    setAddMemberError(null);

    if (!addMemberProjectId) return;

    if (!newUserEmail.trim()) {
      setAddMemberError("Adresa de email este obligatorie.");
      return;
    }
    if (!newUserEmail.includes("@")) {
      setAddMemberError("Te rog introdu o adresă de email validă.");
      return;
    }

    try {
      setAddMemberLoading(true);
      await axios.post("/project/add-member", {
        projectId: addMemberProjectId,
        newUserEmail,
        newUserRole,
      });

      toast.success("Membru adăugat cu succes.");
      handleCloseAddMember();
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        "A apărut o eroare la adăugarea membrului.";
      setAddMemberError(msg);
    } finally {
      setAddMemberLoading(false);
    }
  };

  // ---- Taskuri ----
  const handleOpenAddTask = async (projectId: number) => {
    setAddTaskProjectId(projectId);

    setTaskTitle("");
    setTaskDescription("");
    setTaskStatus("not_started");
    setTaskPriority("");
    setTaskStoryPoints(0);
    setTaskDueDate("");
    setTaskAssignedTo("");
    setAddTaskError(null);
    setTaskSprintId("");

    setLoadingTaskMeta(true);
    await loadProjectMembers(projectId); // aici se încarcă și sprints la tine
    setLoadingTaskMeta(false);
  };

  const handleCloseAddTask = () => {
    setAddTaskProjectId(null);

    setTaskTitle("");
    setTaskDescription("");
    setTaskStatus("not_started");
    setTaskPriority("");
    setTaskStoryPoints(0);
    setTaskDueDate("");
    setTaskAssignedTo("");
    setAddTaskError(null);
    setTaskSprintId("");
  };

  const handleAddTask = async () => {
    setAddTaskError(null);

    if (!addTaskProjectId) return;

    if (!taskTitle.trim()) {
      setAddTaskError("Titlul taskului este obligatoriu.");
      return;
    }

    let storyPointEstimateNumber: number | undefined = undefined;
    if (taskStoryPoints !== 0) {
      if (
        !Number.isInteger(taskStoryPoints) ||
        taskStoryPoints < 1 ||
        taskStoryPoints > 999
      ) {
        setAddTaskError(
          "Story points trebuie să fie un număr întreg între 1 și 999.",
        );
        return;
      }
      storyPointEstimateNumber = taskStoryPoints;
    }

    const priority = taskPriority === "" ? undefined : taskPriority;
    const sprintId = taskSprintId ? Number(taskSprintId) : undefined;
    const assignedToNumber = taskAssignedTo
      ? Number(taskAssignedTo)
      : undefined;

    try {
      setAddTaskLoading(true);
      await axios.post("/tasks/add", {
        projectId: addTaskProjectId,
        title: taskTitle.trim(),
        description: taskDescription.trim() || undefined,
        status: taskStatus,
        priority,
        storyPointEstimate: storyPointEstimateNumber,
        dueDate: taskDueDate || undefined,
        assignedTo: assignedToNumber,
        sprintId,
      });

      toast.success("Task creat cu succes.");
      handleCloseAddTask();
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        "A apărut o eroare la crearea taskului.";
      setAddTaskError(msg);
    } finally {
      setAddTaskLoading(false);
    }
  };

  return (
    <Container className="py-4">
      <Row className="mb-3">
        <Col className="d-flex justify-content-between align-items-center">
          <h2>Proiectele mele</h2>

          {(user?.role === "manager" || user?.role === "admin") && (
            <Link href="/new-project" className="btn btn-primary">
              + Proiect nou
            </Link>
          )}
        </Col>
      </Row>

      {error && (
        <Row className="mb-3">
          <Col>
            <Alert variant="danger">{error}</Alert>
          </Col>
        </Row>
      )}

      {projects.length === 0 ? (
        <Row className="align-items-stretch">
          {/* Card placeholder gri */}
          <Col md={4} className="mb-3 d-flex">
            <Card
              className="h-100 w-100"
              style={{
                opacity: 0.4,
                filter: "grayscale(100%)",
                pointerEvents: "none",
              }}
            >
              <Card.Body style={{ display: "flex", flexDirection: "column" }}>
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <Card.Title className="mb-0">Nume proiect</Card.Title>
                  <Badge bg="secondary">Creator</Badge>
                </div>
                <Card.Text className="text-muted">
                  Descrierea proiectului va apărea aici. Poți adăuga o descriere
                  când creezi proiectul.
                </Card.Text>
                <div className="mt-auto">
                  <div className="d-flex justify-content-between small text-muted">
                    <span>Prioritate: Medie</span>
                    <span>Deadline: 01.01.2026</span>
                  </div>
                </div>
              </Card.Body>
              <Card.Footer>
                <div className="d-flex flex-wrap gap-2">
                  <Button variant="outline-primary" size="sm" disabled>
                    Adaugă membru
                  </Button>
                  <Button variant="outline-success" size="sm" disabled>
                    Adaugă task
                  </Button>
                </div>
              </Card.Footer>
            </Card>
          </Col>

          {/* Card call-to-action */}
          <Col md={4} className="mb-3 d-flex">
            <Card
              className="h-100 w-100 border-primary"
              style={{ borderStyle: "dashed", borderWidth: "2px" }}
            >
              <Card.Body
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  padding: "32px",
                }}
              >
                <div style={{ fontSize: "36px", marginBottom: "16px" }}>📁</div>
                <Card.Title style={{ fontWeight: 600, marginBottom: "10px" }}>
                  {user?.role === "manager" || user?.role === "admin"
                    ? "Creează primul tău proiect"
                    : "Niciun proiect încă"}
                </Card.Title>
                <Card.Text
                  className="text-muted"
                  style={{ fontSize: "14px", marginBottom: "20px" }}
                >
                  {user?.role === "manager" || user?.role === "admin"
                    ? "Organizează activitățile echipei tale într-un singur loc."
                    : "Nu ești încă asociat cu niciun proiect. Așteaptă să fii adăugat de un manager."}
                </Card.Text>
                {(user?.role === "manager" || user?.role === "admin") && (
                  <Link href="/new-project" className="btn btn-primary">
                    + Proiect nou
                  </Link>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      ) : (
        <Row className="align-items-stretch">
          {projects.map((project) => {
            const canManageMembers =
              project.userRoleInProject === "creator" ||
              project.userRoleInProject === "manager";

            // add-task este permis doar pentru creator (conform backend-ului actual)
            const canAddTasks =
              project.userRoleInProject === "creator" ||
              project.userRoleInProject === "manager";

            return (
              <Col md={4} className="mb-3 d-flex" key={project.id}>
                <Card className="h-100 w-100 project-card">
                  <Card.Body
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                    }}
                    onClick={() => router.push(`/projects/${project.id}`)}
                  >
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <Card.Title className="mb-0">{project.name}</Card.Title>
                      <Badge bg="secondary">
                        {formatRole(project.userRoleInProject)}
                      </Badge>
                    </div>

                    <Card.Text>
                      {project.description?.length > 120
                        ? project.description.slice(0, 120) + "…"
                        : project.description}
                    </Card.Text>

                    <div className="mt-auto">
                      <div className="d-flex justify-content-between small text-muted">
                        <span>
                          Prioritate: {formatPriority(project.priority)}
                        </span>
                        {project.dueDate && (
                          <span>Deadline: {formatDate(project.dueDate)}</span>
                        )}
                      </div>
                    </div>
                  </Card.Body>

                  {(canManageMembers || canAddTasks) && (
                    <Card.Footer>
                      {/* butoane de acțiune */}
                      <div className="d-flex flex-wrap gap-2 mb-2">
                        {canManageMembers && (
                          <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={() => handleOpenAddMember(project.id)}
                          >
                            Adaugă membru
                          </Button>
                        )}

                        {canAddTasks && (
                          <Button
                            variant="outline-success"
                            size="sm"
                            onClick={() => handleOpenAddTask(project.id)}
                          >
                            Adaugă task
                          </Button>
                        )}
                      </div>

                      {/* formular adăugare membru */}
                      {/* ---- MODAL: Adaugă membru ---- */}
                      <Modal
                        show={showAddMemberModal}
                        onHide={handleCloseAddMember}
                        centered
                      >
                        <Modal.Header closeButton>
                          <Modal.Title>
                            Adaugă membru în{" "}
                            {activeProjectName ? (
                              <span className="text-muted fw-normal">
                                „{activeProjectName}”
                              </span>
                            ) : null}
                          </Modal.Title>
                        </Modal.Header>

                        <Modal.Body>
                          {addMemberError && (
                            <Alert variant="danger" className="py-1 mb-2">
                              {addMemberError}
                            </Alert>
                          )}

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Email utilizator
                            </Form.Label>
                            <Form.Control
                              type="email"
                              value={newUserEmail}
                              onChange={(e) => setNewUserEmail(e.target.value)}
                              placeholder="exemplu@domeniu.com"
                            />
                          </Form.Group>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Rol în proiect
                            </Form.Label>
                            <Form.Select
                              value={newUserRole}
                              onChange={(e) =>
                                setNewUserRole(
                                  e.target.value as "member" | "manager",
                                )
                              }
                            >
                              <option value="member">Membru</option>
                              <option value="manager">Manager</option>
                            </Form.Select>
                          </Form.Group>
                        </Modal.Body>

                        <Modal.Footer>
                          <Button
                            variant="secondary"
                            onClick={handleCloseAddMember}
                            disabled={addMemberLoading}
                          >
                            Anulează
                          </Button>
                          <Button
                            variant="primary"
                            onClick={handleAddMember}
                            disabled={addMemberLoading}
                          >
                            {addMemberLoading ? "Se adaugă..." : "Confirmă"}
                          </Button>
                        </Modal.Footer>
                      </Modal>

                      {/* ---- MODAL: Adaugă task ---- */}
                      <Modal
                        show={showAddTaskModal}
                        onHide={handleCloseAddTask}
                        centered
                        size="lg"
                        scrollable
                      >
                        <Modal.Header closeButton>
                          <Modal.Title>
                            Adaugă task în{" "}
                            {activeProjectName ? (
                              <span className="text-muted fw-normal">
                                „{activeProjectName}”
                              </span>
                            ) : null}
                          </Modal.Title>
                        </Modal.Header>

                        <Modal.Body>
                          {addTaskError && (
                            <Alert variant="danger" className="py-1 mb-2">
                              {addTaskError}
                            </Alert>
                          )}

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">Titlu task</Form.Label>
                            <Form.Control
                              type="text"
                              value={taskTitle}
                              onChange={(e) => setTaskTitle(e.target.value)}
                              placeholder="Ex: Implementare login"
                            />
                          </Form.Group>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">Descriere</Form.Label>
                            <Form.Control
                              as="textarea"
                              rows={2}
                              value={taskDescription}
                              onChange={(e) =>
                                setTaskDescription(e.target.value)
                              }
                              placeholder="Detalii despre task..."
                            />
                          </Form.Group>

                          <Row className="mb-2">
                            <Col xs={6}>
                              <Form.Group>
                                <Form.Label className="mb-1">Status</Form.Label>
                                <Form.Select
                                  value={taskStatus}
                                  onChange={(e) =>
                                    setTaskStatus(e.target.value as any)
                                  }
                                >
                                  <option value="not_started">Neînceput</option>
                                  <option value="in_progress">În lucru</option>
                                  <option value="stuck">Blocat</option>
                                  <option value="in_testing">În testare</option>
                                  <option value="finished">Finalizat</option>
                                </Form.Select>
                              </Form.Group>
                            </Col>

                            <Col xs={6}>
                              <Form.Group>
                                <Form.Label className="mb-1">
                                  Prioritate
                                </Form.Label>
                                <Form.Select
                                  value={taskPriority}
                                  onChange={(e) =>
                                    setTaskPriority(e.target.value as any)
                                  }
                                >
                                  <option value="">Selectează...</option>
                                  <option value="low">Scăzută</option>
                                  <option value="medium">Mediu</option>
                                  <option value="high">Ridicată</option>
                                </Form.Select>
                              </Form.Group>
                            </Col>
                          </Row>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Estimare Story Points
                            </Form.Label>
                            <Form.Control
                              type="number"
                              min={0}
                              max={999}
                              step={1}
                              value={taskStoryPoints}
                              onChange={(e) =>
                                setTaskStoryPoints(
                                  e.target.value === ""
                                    ? 0
                                    : Number(e.target.value),
                                )
                              }
                            />
                            <Form.Text className="text-muted">
                              0 înseamnă că nu are o estimare.
                            </Form.Text>
                          </Form.Group>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Membru responsabil (opțional)
                            </Form.Label>
                            <Form.Select
                              value={taskAssignedTo}
                              onChange={(e) =>
                                setTaskAssignedTo(e.target.value)
                              }
                              disabled={loadingTaskMeta}
                            >
                              <option value="">Neasignat</option>
                              {currentMembers.map((m) => (
                                <option key={m.userId} value={String(m.userId)}>
                                  {m.firstName} {m.lastName}
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Sprint (opțional)
                            </Form.Label>
                            <Form.Select
                              value={taskSprintId}
                              onChange={(e) => setTaskSprintId(e.target.value)}
                              disabled={loadingTaskMeta}
                            >
                              <option value="">Fără sprint</option>
                              {currentSprints.map((sp) => (
                                <option key={sp.id} value={String(sp.id)}>
                                  {sp.name}
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>

                          <Form.Group className="mb-2">
                            <Form.Label className="mb-1">
                              Deadline (opțional)
                            </Form.Label>
                            <Form.Control
                              type="date"
                              value={taskDueDate}
                              onChange={(e) => setTaskDueDate(e.target.value)}
                            />
                          </Form.Group>
                        </Modal.Body>

                        <Modal.Footer>
                          <Button
                            variant="secondary"
                            onClick={handleCloseAddTask}
                            disabled={addTaskLoading}
                          >
                            Anulează
                          </Button>
                          <Button
                            variant="success"
                            onClick={handleAddTask}
                            disabled={addTaskLoading}
                          >
                            {addTaskLoading ? "Se salvează..." : "Creează task"}
                          </Button>
                        </Modal.Footer>
                      </Modal>
                    </Card.Footer>
                  )}
                </Card>
              </Col>
            );
          })}
        </Row>
      )}
    </Container>
  );
};

export default MyProjectsPage;
