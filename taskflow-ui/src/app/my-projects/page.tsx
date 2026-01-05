/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState } from "react";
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
  const [showAddMemberFor, setShowAddMemberFor] = useState<number | null>(null);
  const [newUserEmail, setNewUserEmail] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<"member" | "manager">(
    "member"
  );
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberError, setAddMemberError] = useState<string | null>(null);

  // ---- state pentru formularul de adăugare task ----
  const [showAddTaskFor, setShowAddTaskFor] = useState<number | null>(null);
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

  const [projectSprints, setProjectSprints] = useState<Record<number, ProjectSprint[]>>({});
  const [taskSprintId, setTaskSprintId] = useState<string>("");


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
          "/project/my-projects"
        );
        setProjects(res.data.projects);
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
          "A apărut o eroare la preluarea proiectelor."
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
        [projectId]: (res.data.sprints || []).map((s) => ({ id: s.id, name: s.name })),
      }));

    } catch (err: any) {
      console.error("Eroare la preluarea membrilor proiectului:", err);
      toast.error("Nu s-au putut încărca membrii proiectului.");
    }
  };

  // ---- Membri ----
  const handleOpenAddMember = (projectId: number) => {
    setShowAddMemberFor((current) =>
      current === projectId ? null : projectId
    );
    setNewUserEmail("");
    setNewUserRole("member");
    setAddMemberError(null);
  };

  const handleAddMember = async (projectId: number) => {
    setAddMemberError(null);

    // validare minimală pentru email
    if (!newUserEmail.trim()) {
      setAddMemberError("Adresa de email este obligatorie.");
      return;
    }

    // (opțional) o validare foarte simplă de formă
    if (!newUserEmail.includes("@")) {
      setAddMemberError("Te rog introdu o adresă de email validă.");
      return;
    }

    try {
      setAddMemberLoading(true);
      await axios.post("/project/add-member", {
        projectId,
        newUserEmail,
        newUserRole,
      });

      toast.success("Membru adăugat cu succes.");
      setShowAddMemberFor(null);
      setNewUserEmail("");
      setNewUserRole("member");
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
    // dacă apăsăm a doua oară, închidem formularul
    setShowAddTaskFor((current) => (current === projectId ? null : projectId));

    setTaskTitle("");
    setTaskDescription("");
    setTaskStatus("not_started");
    setTaskPriority("");
    setTaskStoryPoints(0);
    setTaskDueDate("");
    setTaskAssignedTo("");
    setAddTaskError(null);
    setTaskSprintId("");

    // încărcăm membrii pentru acest proiect (dacă nu sunt deja)
    await loadProjectMembers(projectId);
  };

  const handleAddTask = async (projectId: number) => {
    setAddTaskError(null);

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
          "Story points trebuie să fie un număr întreg între 1 și 999."
        );
        return;
      }
      storyPointEstimateNumber = taskStoryPoints;
    }

    const priority = taskPriority === "" ? undefined : taskPriority;
    const sprintId = taskSprintId ? Number(taskSprintId) : undefined;

    // validare opțională pentru assignedTo
    let assignedToNumber: number | undefined = undefined;
    if (taskAssignedTo.trim() !== "") {
      const parsed = Number(taskAssignedTo);
      if (!parsed || parsed <= 0 || !Number.isInteger(parsed)) {
        setAddTaskError(
          "ID-ul utilizatorului trebuie să fie un număr întreg pozitiv."
        );
        return;
      }
      assignedToNumber = parsed;
    }

    try {
      setAddTaskLoading(true);
      await axios.post("/tasks/add", {
        projectId,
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
      setShowAddTaskFor(null);
      setTaskTitle("");
      setTaskDescription("");
      setTaskStatus("not_started");
      setTaskPriority("");
      setTaskStoryPoints(0);
      setTaskDueDate("");
      setTaskAssignedTo("");
      setTaskSprintId("");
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
        <Row>
          <Col>
            <Alert variant="info">
              Nu ai încă niciun proiect.{" "}
              <Link href="/new-project">Creează un proiect nou</Link>.
            </Alert>
          </Col>
        </Row>
      ) : (
        <Row>
          {projects.map((project) => {
            const canManageMembers =
              project.userRoleInProject === "creator" ||
              project.userRoleInProject === "manager";

            // add-task este permis doar pentru creator (conform backend-ului actual)
            const canAddTasks =
              project.userRoleInProject === "creator" ||
              project.userRoleInProject === "manager";

            return (
              <Col md={4} className="mb-3" key={project.id}>
                <Card style={{ height: "100%" }}>
                  <Card.Body
                    style={{ cursor: "pointer" }}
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

                    <div className="d-flex justify-content-between small text-muted mt-3">
                      <span>
                        Prioritate: {formatPriority(project.priority)}
                      </span>
                      {project.dueDate && (
                        <span>
                          Deadline:{" "}
                          {formatDate(project.dueDate)}
                        </span>
                      )}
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
                            {showAddMemberFor === project.id
                              ? "Anulează"
                              : "Adaugă membru"}
                          </Button>
                        )}

                        {canAddTasks && (
                          <Button
                            variant="outline-success"
                            size="sm"
                            onClick={() => handleOpenAddTask(project.id)}
                          >
                            {showAddTaskFor === project.id
                              ? "Anulează task"
                              : "Adaugă task"}
                          </Button>
                        )}
                      </div>

                      {/* formular adăugare membru */}
                      {canManageMembers && showAddMemberFor === project.id && (
                        <div className="mt-2">
                          {addMemberError && (
                            <Alert variant="danger" className="py-1 mb-2">
                              {addMemberError}
                            </Alert>
                          )}

                          <Form.Group
                            className="mb-2"
                            controlId={`userEmail-${project.id}`}
                          >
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

                          <Form.Group
                            className="mb-2"
                            controlId={`role-${project.id}`}
                          >
                            <Form.Label className="mb-1">
                              Rol în proiect
                            </Form.Label>
                            <Form.Select
                              value={newUserRole}
                              onChange={(e) =>
                                setNewUserRole(
                                  e.target.value as "member" | "manager"
                                )
                              }
                            >
                              <option value="member">Membru</option>
                              <option value="manager">Manager</option>
                            </Form.Select>
                          </Form.Group>

                          <div className="d-flex justify-content-end">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleAddMember(project.id)}
                              disabled={addMemberLoading}
                            >
                              {addMemberLoading
                                ? "Se adaugă..."
                                : "Confirmă adăugarea"}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* formular adăugare task */}
                      {canAddTasks && showAddTaskFor === project.id && (
                        <div className="mt-3">
                          {addTaskError && (
                            <Alert variant="danger" className="py-1 mb-2">
                              {addTaskError}
                            </Alert>
                          )}

                          <Form.Group
                            className="mb-2"
                            controlId={`taskTitle-${project.id}`}
                          >
                            <Form.Label className="mb-1">Titlu task</Form.Label>
                            <Form.Control
                              type="text"
                              value={taskTitle}
                              onChange={(e) => setTaskTitle(e.target.value)}
                              placeholder="Ex: Implementare login"
                            />
                          </Form.Group>

                          <Form.Group
                            className="mb-2"
                            controlId={`taskDesc-${project.id}`}
                          >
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
                              <Form.Group
                                controlId={`taskStatus-${project.id}`}
                              >
                                <Form.Label className="mb-1">Status</Form.Label>
                                <Form.Select
                                  value={taskStatus}
                                  onChange={(e) =>
                                    setTaskStatus(
                                      e.target.value as
                                      | "not_started"
                                      | "in_progress"
                                      | "stuck"
                                      | "in_testing"
                                      | "finished"
                                    )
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
                              <Form.Group
                                controlId={`taskPriority-${project.id}`}
                              >
                                <Form.Label className="mb-1">
                                  Prioritate
                                </Form.Label>
                                <Form.Select
                                  value={taskPriority}
                                  onChange={(e) =>
                                    setTaskPriority(
                                      e.target.value as
                                      | ""
                                      | "low"
                                      | "medium"
                                      | "high"
                                    )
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

                          <Form.Group
                            controlId={`storyPointEstimate-${project.id}`}
                          >
                            <Form.Label className="mb-1">
                              Estimare Story Points
                            </Form.Label>
                            <Form.Control
                              type="number"
                              min={0}
                              max={999}
                              step={1}
                              value={taskStoryPoints}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTaskStoryPoints(
                                  val === "" ? 0 : Number(val)
                                );
                              }}
                            />
                            <Form.Text className="text-muted">
                              0 înseamnă că nu are o estimare.
                            </Form.Text>
                          </Form.Group>

                          <Form.Group
                            className="mb-2"
                            controlId={`taskAssignedTo-${project.id}`}
                          >
                            <Form.Label className="mb-1">
                              Membru responsabil (opțional)
                            </Form.Label>

                            <Form.Select
                              value={taskAssignedTo}
                              onChange={(e) =>
                                setTaskAssignedTo(e.target.value)
                              }
                            >
                              <option value="">Neasignat</option>

                              {(projectMembers[project.id] || []).map(
                                (member) => (
                                  <option
                                    key={member.userId}
                                    value={member.userId.toString()}
                                  >
                                    {member.firstName} {member.lastName}
                                  </option>
                                )
                              )}
                            </Form.Select>

                            <Form.Text className="text-muted">
                              Lasă „Neasignat” dacă nu vrei să atribui încă
                              taskul.
                            </Form.Text>
                          </Form.Group>

                          <Form.Group className="mb-2" controlId={`taskSprint-${project.id}`}>
                            <Form.Label className="mb-1">Sprint (opțional)</Form.Label>

                            <Form.Select
                              value={taskSprintId}
                              onChange={(e) => setTaskSprintId(e.target.value)}
                            >
                              <option value="">Fără sprint</option>

                              {(projectSprints[project.id] || []).map((sp) => (
                                <option key={sp.id} value={String(sp.id)}>
                                  {sp.name}
                                </option>
                              ))}
                            </Form.Select>

                            <Form.Text className="text-muted">
                              Selectează un sprint sau lasă „Fără sprint”.
                            </Form.Text>
                          </Form.Group>

                          <Form.Group
                            className="mb-2"
                            controlId={`taskDue-${project.id}`}
                          >
                            <Form.Label className="mb-1">
                              Deadline (opțional)
                            </Form.Label>
                            <Form.Control
                              type="date"
                              value={taskDueDate}
                              onChange={(e) => setTaskDueDate(e.target.value)}
                            />
                          </Form.Group>

                          <div className="d-flex justify-content-end">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => handleAddTask(project.id)}
                              disabled={addTaskLoading}
                            >
                              {addTaskLoading
                                ? "Se salvează..."
                                : "Creează task"}
                            </Button>
                          </div>
                        </div>
                      )}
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
