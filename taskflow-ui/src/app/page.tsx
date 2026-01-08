/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { formatDate, isPast } from "@/lib/dateFormat";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Badge,
} from "react-bootstrap";
import { useUser } from "@/contexts/UserContext";
import { FaRegStickyNote } from "react-icons/fa";

type ProjectRole = "creator" | "manager" | "member";

interface Project {
  id: number;
  name: string;
  description: string;
  priority: "low" | "medium" | "high" | null;
  dueDate: string | null;
  userRoleInProject: ProjectRole;
}

// Tipul pentru statusurile task-urilor
type TaskStatus =
  | "not_started"
  | "in_progress"
  | "stuck"
  | "in_testing"
  | "completed";

interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  dueDate: string | null;
  projectId: number;
  project?: {
    id: number;
    name: string;
  } | null;
}

const HomePage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();

  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<number, number>>({});
  const [loadingCommentCounts, setLoadingCommentCounts] = useState(false);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      setLoadingData(false);
      return;
    }

    const fetchData = async () => {
      try {
        setError(null);
        
        // 1. Luăm proiectele mele
        const projRes = await axios.get<{ projects: Project[] }>("/project/my-projects");
        const allProjects = projRes.data.projects || [];
        setProjects(allProjects);

        // 2. Luăm task-urile asignate mie (implicit)
        const myTasksRes = await axios.get<{ tasks: Task[] }>("/tasks/my-tasks");
        let allTasks = myTasksRes.data.tasks || [];

        // 3. Identificăm proiectele unde suntem Manager/Creator
        const managedProjects = allProjects.filter(
            (p) => p.userRoleInProject === "manager" || p.userRoleInProject === "creator"
        );

        // 4. Dacă avem proiecte administrate, luăm TOATE task-urile din ele
        if (managedProjects.length > 0) {
            const projectPromises = managedProjects.map(p => axios.get(`/project/${p.id}`));
            const projectResponses = await Promise.all(projectPromises);

            projectResponses.forEach((res) => {
                const projectData = res.data;
                const projectTasks = projectData.tasks || [];
                const projectName = projectData.project.name;

                // Formatăm task-urile pentru a se potrivi cu structura dashboard-ului
                const formattedTasks: Task[] = projectTasks.map((t: any) => ({
                    id: t.id,
                    title: t.title,
                    status: t.status,
                    dueDate: t.dueDate,
                    projectId: projectData.project.id,
                    project: { id: projectData.project.id, name: projectName }
                }));

                allTasks = [...allTasks, ...formattedTasks];
            });
        }

        // 5. Eliminăm duplicatele (un task poate fi și asignat mie și într-un proiect manageriat)
        const uniqueTasksMap = new Map();
        allTasks.forEach(t => uniqueTasksMap.set(t.id, t));
        const uniqueTasks = Array.from(uniqueTasksMap.values()) as Task[];

        setTasks(uniqueTasks);

      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            "A apărut o eroare la încărcarea datelor din dashboard."
        );
      } finally {
        setLoadingData(false);
      }
    };

    fetchData();
  }, [user, userLoading]);

  useEffect(() => {
    if (tasks.length === 0) return;
    let cancelled = false;

    const fetchCommentCounts = async () => {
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

    fetchCommentCounts();
    return () => {
      cancelled = true;
    };
  }, [tasks]);

  if (userLoading) {
    return null;
  }

  const isLoading = userLoading || loadingData;
  const canSeeTeamTasks = projects.some(
    (p) => p.userRoleInProject === "manager" || p.userRoleInProject === "creator"
  );

  // ---- LOGICA STATISTICI ----
  const countByStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status).length;

  const stats = [
    { label: "Neînceput", count: countByStatus("not_started"), variant: "secondary", icon: "⚪" },
    { label: "În lucru", count: countByStatus("in_progress"), variant: "primary", icon: "🔵" },
    { label: "Blocat", count: countByStatus("stuck"), variant: "danger", icon: "🔴" },
    { label: "În testare", count: countByStatus("in_testing"), variant: "warning", icon: "🟡" },
    { label: "Finalizat", count: countByStatus("completed"), variant: "success", icon: "🟢" },
  ];

  const getStatusVariant = (status: TaskStatus) => {
    switch (status) {
      case "not_started": return "secondary";
      case "in_progress": return "primary";
      case "stuck": return "danger";
      case "in_testing": return "warning";
      case "completed": return "success";
      default: return "secondary";
    }
  };

  const getStatusLabel = (status: TaskStatus) => {
    switch (status) {
      case "not_started": return "Neînceput";
      case "in_progress": return "În lucru";
      case "stuck": return "Blocat";
      case "in_testing": return "În testare";
      case "completed": return "Finalizat";
      default: return status;
    }
  };

  const formatPriority = (p: Project["priority"]) => {
    if (!p) return "Nespecificată";
    if (p === "low") return "Scăzută";
    if (p === "medium") return "Mediu";
    return "Ridicată";
  };

  // 1) Vedere pentru utilizator NEAUTENTIFICAT
  if (!isLoading && !user) {
    return (
      <Container className="py-5">
        <Row className="justify-content-center">
          <Col md={8} lg={7} className="text-center">
            <h1 className="mb-3">TaskFlow</h1>
            <p className="lead text-muted mb-4">
              Organizează proiectele, taskurile și echipa într-un singur loc.
            </p>
            <div className="d-flex justify-content-center gap-3 mb-5">
              <Button variant="primary" size="lg" onClick={() => router.push("/login")}>
                Autentificare
              </Button>
              <Button variant="outline-primary" size="lg" onClick={() => router.push("/register")}>
                Înregistrare
              </Button>
            </div>
          </Col>
        </Row>
      </Container>
    );
  }

  // 2) Loading state
  if (isLoading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
      </Container>
    );
  }

  // 3) Dashboard pentru utilizator AUTENTIFICAT
  return (
    <Container className="py-4">
      {/* Header */}
      <Row className="mb-4">
        <Col>
          <h1 className="h3 mb-1">
            Bine ai revenit{user?.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="text-muted mb-3">
            O privire rapidă asupra proiectelor și taskurilor tale din TaskFlow.
          </p>
        </Col>
      </Row>

      {error && (
        <Row className="mb-3">
          <Col><Alert variant="danger">{error}</Alert></Col>
        </Row>
      )}

      {/* Cards Principale (Totaluri) */}
      <Row className="g-3 mb-4">
        <Col md={6}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                    <Card.Title className="mb-1 text-primary">Proiectele mele</Card.Title>
                    <Card.Text className="display-5 fw-bold mb-0">
                        {projects.length}
                    </Card.Text>
                </div>
                {/* Iconiță decorativă (bootstrap-icons) */}
                <i className="bi bi-folder fs-1 text-muted opacity-25"></i>
              </div>
              <div className="mt-3">
                <Button
                  variant="outline-primary"
                  size="sm"
                  onClick={() => router.push("/my-projects")}
                >
                  Vezi toate proiectele
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                    <Card.Title className="mb-1 text-success">
                      {canSeeTeamTasks ? "Total task-uri vizibile" : "Total task-uri ale mele"}
                    </Card.Title>
                    <Card.Text className="display-5 fw-bold mb-0">
                        {tasks.length}
                    </Card.Text>
                </div>
                <i className="bi bi-list-check fs-1 text-muted opacity-25"></i>
              </div>
              <div className="mt-3">
                 <Button
                  variant="outline-success"
                  size="sm"
                  onClick={() => router.push("/my-tasks")}
                >
                  {canSeeTeamTasks
                    ? "Vezi task-urile mele și ale echipei"
                    : "Vezi task-urile mele"}
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* --- SECȚIUNEA: Sumar Statusuri (5 carduri mici) --- */}
      <h5 className="mb-3">Sumar Statusuri (General)</h5>
      <Row className="g-3 mb-5">
        {stats.map((stat) => (
            <Col key={stat.label} xs={6} md={2} className="flex-grow-1">
                <Card 
                  className={`text-center h-100 border-${stat.variant} shadow-sm`} 
                  style={{borderBottomWidth: "4px"}}
                >
                    <Card.Body className="p-3">
                        <h3 className="fw-bold mb-1">{stat.count}</h3>
                        <div className="small text-muted fw-bold text-uppercase" style={{fontSize: '0.75rem'}}>
                            {stat.icon} {stat.label}
                        </div>
                    </Card.Body>
                </Card>
            </Col>
        ))}
      </Row>

      {/* Liste recente */}
      <Row className="g-4">
        
        {/* --- COLOANA PROIECTE CU DETALII EXTINSE --- */}
        {/* --- COLOANA PROIECTE CU DETALII EXTINSE --- */}
        <Col md={6}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Header className="bg-white border-0 pt-3 pb-0 d-flex justify-content-between align-items-center">
               <h5 className="mb-0">Proiecte recente</h5>
               <Button variant="link" className="p-0 small text-decoration-none" onClick={() => router.push("/my-projects")}>
                  Vezi toate proiectele
               </Button>
            </Card.Header>
            <Card.Body>
              <div 
                className="pe-2"
                style={{ maxHeight: "350px", overflowY: "auto", scrollbarWidth: "thin" }}
              >
                {projects.length === 0 ? (
                    <Alert variant="light" className="border text-center">Nu ești încă asociat cu niciun proiect.</Alert>
                ) : (
                    projects.map((project) => {
                        // 1. Filtrăm task-urile acestui proiect
                        const pTasks = tasks.filter(t => t.projectId === project.id);
                        
                        // 2. Calculăm TOATE statusurile individual
                        const notStarted = pTasks.filter(t => t.status === 'not_started').length;
                        const inProgress = pTasks.filter(t => t.status === 'in_progress').length;
                        const stuck = pTasks.filter(t => t.status === 'stuck').length;
                        const inTesting = pTasks.filter(t => t.status === 'in_testing').length;
                        const completed = pTasks.filter(t => t.status === 'completed').length;
                        
                        return (
                            <Card key={project.id} className="mb-3 shadow-sm border-0 bg-light" style={{ cursor: "pointer" }} onClick={() => router.push(`/projects/${project.id}`)}>
                                <Card.Body className="p-3">
                                    {/* Header Card Proiect (Rămâne neschimbat) */}
                                    <div className="d-flex justify-content-between align-items-start mb-2">
                                        <div>
                                            {/* Titlu negru și îngroșat */}
                                            <Card.Title className="h6 mb-1 text-dark fw-bold">
                                                {project.name}
                                            </Card.Title>
                                            
                                            <div className="d-flex gap-2 align-items-center">
                                                <Badge bg="secondary" style={{fontSize: '0.65rem', fontWeight: 'normal'}}>
                                                    {project.userRoleInProject === "creator" ? "Creator" : project.userRoleInProject === "manager" ? "Manager" : "Membru"}
                                                </Badge>
                                                {project.dueDate && (
                                                    <small className={`d-flex align-items-center ${isPast(project.dueDate) ? "text-danger fw-bold" : "text-muted"}`}>
                                                        <i className="bi bi-calendar-event me-1"></i> 
                                                        Deadline: {formatDate(project.dueDate)}
                                                    </small>
                                                )}
                                            </div>
                                        </div>
                                        <Badge
                                          bg={
                                            !project.priority
                                              ? "secondary"
                                              : project.priority === "high"
                                                ? "danger"
                                                : project.priority === "medium"
                                                  ? "warning"
                                                  : "success"
                                          }
                                        >
                                          {formatPriority(project.priority)}
                                        </Badge>
                                    </div>

                                    <hr className="my-2 opacity-25"/>

                                    {/* --- SUMAR DETALIAT STATUSURI --- */}
                                    <div className="d-flex flex-wrap align-items-center gap-3 small text-muted mt-2" style={{fontSize: '0.75rem'}}>
                                        
                                        {/* Neînceput */}
                                        <div className="d-flex align-items-center" title="Neînceput">
                                            <span style={{color: '#6c757d'}}>●</span>&nbsp;
                                            {notStarted} <span className="d-none d-sm-inline ms-1">Noi</span>
                                        </div>

                                        {/* În Lucru */}
                                        <div className="d-flex align-items-center" title="În Lucru">
                                            <span className="text-primary">●</span>&nbsp;
                                            {inProgress} <span className="d-none d-sm-inline ms-1">Lucru</span>
                                        </div>

                                        {/* Blocat */}
                                        <div className="d-flex align-items-center" title="Blocat">
                                            <span className={stuck > 0 ? "text-danger fw-bold" : "text-muted"}>●</span>&nbsp;
                                            <span className={stuck > 0 ? "text-danger fw-bold" : ""}>{stuck} <span className="d-none d-sm-inline ms-1">Blocat</span></span>
                                        </div>

                                        {/* În Testare */}
                                        <div className="d-flex align-items-center" title="În Testare">
                                            <span className="text-warning">●</span>&nbsp;
                                            {inTesting} <span className="d-none d-sm-inline ms-1">Test</span>
                                        </div>

                                        {/* Finalizat */}
                                        <div className="d-flex align-items-center ms-auto" title="Finalizat">
                                            <span className="text-success">●</span>&nbsp;
                                            <strong>{completed}</strong> <span className="d-none d-sm-inline ms-1">Gata</span>
                                        </div>

                                    </div>
                                </Card.Body>
                            </Card>
                        );
                    })
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* --- COLOANA TASK-URI CU SCROLL --- */}
        <Col md={6}>
           <Card className="h-100 shadow-sm border-0">
            <Card.Header className="bg-white border-0 pt-3 pb-0 d-flex justify-content-between align-items-center">
               <h5 className="mb-0">
                 {canSeeTeamTasks
                   ? "Task-urile mele și ale echipei"
                   : "Task-urile mele"}
               </h5>
               <Button variant="link" className="p-0 small text-decoration-none" onClick={() => router.push("/my-tasks")}>
                  {canSeeTeamTasks
                    ? "Vezi task-urile mele și ale echipei"
                    : "Vezi task-urile mele"}
               </Button>
            </Card.Header>
            <Card.Body>
              {/* CONTAINER SCROLL TASK-URI */}
              <div 
                className="pe-2"
                style={{ 
                    maxHeight: "350px", // Aceeași înălțime ca la proiecte
                    overflowY: "auto", 
                    scrollbarWidth: "thin"
                }}
              >
                  {tasks.length === 0 ? (
                    <Alert variant="light" className="border text-center">Nu există task-uri de afișat.</Alert>
                  ) : (
                    // Scoatem .slice(0, 5) ca să vedem mai multe prin scroll
                    tasks.map((task) => (
                        <Card
                          key={task.id}
                          className="mb-2 shadow-sm border-0 bg-light"
                          style={{ cursor: "pointer" }}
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
                        <Card.Body className="p-3">
                          <div className="d-flex justify-content-between align-items-start mb-1">
                            <Link
                              href={`/task/${task.id}?projectId=${task.projectId}`}
                              className="text-decoration-none fw-bold text-dark"
                              style={{ fontSize: "0.95rem" }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {task.title}
                            </Link>
                            <Badge bg={getStatusVariant(task.status)} style={{minWidth: '70px'}}>{getStatusLabel(task.status)}</Badge>
                          </div>
                          <div className="d-flex justify-content-between align-items-center mt-2">
                             <small className="text-muted fst-italic">
                                {task.project?.name || `#${task.projectId}`}
                             </small>
                             <div className="d-flex align-items-center gap-2">
                               {task.dueDate && (
                                  <small className={isPast(task.dueDate) ? "text-danger fw-bold" : "text-muted"}>
                                     {formatDate(task.dueDate)}
                                  </small>
                               )}
                               <small className="text-muted d-flex align-items-center">
                                 <FaRegStickyNote className="me-1" />
                                 {loadingCommentCounts && commentCounts[task.id] === undefined
                                   ? "..."
                                   : commentCounts[task.id] ?? 0}
                               </small>
                             </div>
                          </div>
                        </Card.Body>
                      </Card>
                    ))
                  )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default HomePage;
