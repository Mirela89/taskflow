/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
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

  useEffect(() => {
    if (userLoading) return;

    if (user?.role === "admin") {
      router.replace("/admin");
    }

    if (!user) {
      setLoadingData(false);
      return;
    }

    const fetchData = async () => {
      try {
        setError(null);
        const [projRes, taskRes] = await Promise.all([
          axios.get<{ projects: Project[] }>("/project/my-projects"),
          axios.get<{ tasks: Task[] }>("/tasks/my-tasks"),
        ]);

        setProjects(projRes.data.projects || []);
        setTasks(taskRes.data.tasks || []);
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

  if (userLoading || user?.role === "admin") {
    return null;
  }

  const isLoading = userLoading || loadingData;

  // ---- LOGICA NOUĂ PENTRU SUMAR STATUSURI ----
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
    if (p === "low") return "Low";
    if (p === "medium") return "Medium";
    return "High";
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
                {/* Iconiță decorativă (opțională, necesită bootstrap-icons instalat) */}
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
                    <Card.Title className="mb-1 text-success">Total Task-uri</Card.Title>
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
                  Vezi toate taskurile
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* --- SECȚIUNEA NOUĂ: Sumar Statusuri (5 carduri mici) --- */}
      <h5 className="mb-3">Sumar Statusuri</h5>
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
        <Col md={6}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h2 className="h5 mb-0">Proiecte recente</h2>
            <Button variant="link" className="p-0 small" onClick={() => router.push("/my-projects")}>
              Vezi toate
            </Button>
          </div>
          {projects.length === 0 ? (
            <Alert variant="light" className="border">Nu ești încă asociat cu niciun proiect.</Alert>
          ) : (
            projects.slice(0, 3).map((project) => (
              <Card key={project.id} className="mb-2 shadow-sm border-0" style={{ cursor: "pointer" }} onClick={() => router.push(`/projects/${project.id}`)}>
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <Card.Title className="h6 mb-0">{project.name}</Card.Title>
                    <Badge bg="secondary">
                      {project.userRoleInProject === "creator" ? "Creator" : project.userRoleInProject === "manager" ? "Manager" : "Membru"}
                    </Badge>
                  </div>
                  <small className="text-muted">Prioritate: {formatPriority(project.priority)}</small>
                </Card.Body>
              </Card>
            ))
          )}
        </Col>

        <Col md={6}>
            <div className="d-flex justify-content-between align-items-center mb-2">
            <h2 className="h5 mb-0">Taskurile mele recente</h2>
            <Button variant="link" className="p-0 small" onClick={() => router.push("/my-tasks")}>
              Vezi toate
            </Button>
          </div>
          {tasks.length === 0 ? (
            <Alert variant="light" className="border">Nu ai încă taskuri asignate.</Alert>
          ) : (
            tasks.slice(0, 5).map((task) => (
              <Card key={task.id} className="mb-2 shadow-sm border-0">
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <Card.Title className="h6 mb-0">{task.title}</Card.Title>
                    <Badge bg={getStatusVariant(task.status)}>{getStatusLabel(task.status)}</Badge>
                  </div>
                  <small className="text-muted">Proiect: {task.project?.name || `#${task.projectId}`}</small>
                </Card.Body>
              </Card>
            ))
          )}
        </Col>
      </Row>
    </Container>
  );
};

export default HomePage;