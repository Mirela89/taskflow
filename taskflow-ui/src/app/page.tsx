// export default function Home() {
//   return (
//     <div className="m-4">
//       <h1 className="text-center">Pagina principală</h1>
//     </div>
//   );
// }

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

type TaskStatus =
  | "not_started"
  | "in_progress"
  | "stuck"
  | "in_testing"
  | "finished";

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

    if (!user) {
      // dacă nu e logat, nu mai facem request-uri
      setLoadingData(false);
      return;
    }

    const fetchData = async () => {
      try {
        setError(null);
        const [projRes, taskRes] = await Promise.all([
          axios.get<{ projects: Project[] }>("/project/my-projects"),
          axios.get<{ tasks: Task[] }>("/project/my-tasks"),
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

  const isLoading = userLoading || loadingData;

  // ---- Helpers pentru afișare ----
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress");
  const today = new Date();
  const tasksDueSoon = tasks.filter((t) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate);
    const diffDays = (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 2; // azi sau în următoarele 2 zile
  });

  const getStatusVariant = (status: TaskStatus) => {
    switch (status) {
      case "not_started":
        return "secondary";
      case "in_progress":
        return "primary";
      case "stuck":
        return "danger";
      case "in_testing":
        return "warning";
      case "finished":
        return "success";
      default:
        return "secondary";
    }
  };

  const getStatusLabel = (status: TaskStatus) => {
    switch (status) {
      case "not_started":
        return "Neînceput";
      case "in_progress":
        return "În lucru";
      case "stuck":
        return "Blocat";
      case "in_testing":
        return "În testare";
      case "finished":
        return "Finalizat";
      default:
        return status;
    }
  };

  const formatPriority = (p: Project["priority"]) => {
    if (!p) return "Nespecificată";
    if (p === "low") return "Low";
    if (p === "medium") return "Medium";
    return "High";
  };

  // =========================================================
  // 1) Vedere pentru utilizator NEAUTENTIFICAT – mini landing
  // =========================================================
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
              <Button
                variant="primary"
                size="lg"
                onClick={() => router.push("/login")}
              >
                Autentificare
              </Button>
              <Button
                variant="outline-primary"
                size="lg"
                onClick={() => router.push("/register")}
              >
                Înregistrare
              </Button>
            </div>

            <Row className="g-4 text-start">
              <Col md={4}>
                <h5>Proiecte clare</h5>
                <p className="text-muted small">
                  Creează proiecte, stabilește priorități și termene limită
                  pentru întreaga echipă.
                </p>
              </Col>
              <Col md={4}>
                <h5>Taskuri organizate</h5>
                <p className="text-muted small">
                  Distribuie taskuri, urmărește statusul și vezi cine
                  lucrează la ce.
                </p>
              </Col>
              <Col md={4}>
                <h5>Focus pe rezultate</h5>
                <p className="text-muted small">
                  Vizualizează rapid ce este în lucru, ce este blocat și ce
                  a fost finalizat.
                </p>
              </Col>
            </Row>
          </Col>
        </Row>
      </Container>
    );
  }

  // =========================================================
  // 2) Loading state pentru user logat
  // =========================================================
  if (isLoading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
      </Container>
    );
  }

  // =========================================================
  // 3) Dashboard pentru utilizator AUTENTIFICAT
  // =========================================================
  return (
    <Container className="py-4">
      {/* Header + statistici */}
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
          <Col>
            <Alert variant="danger">{error}</Alert>
          </Col>
        </Row>
      )}

      {/* Cards statistici */}
      <Row className="g-3 mb-4">
        <Col md={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <Card.Title className="mb-1">Proiectele mele</Card.Title>
              <Card.Text className="display-6 fw-semibold">
                {projects.length}
              </Card.Text>
              <small className="text-muted">
                Proiecte în care ești creator, manager sau membru.
              </small>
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

        <Col md={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <Card.Title className="mb-1">Taskurile mele</Card.Title>
              <Card.Text className="display-6 fw-semibold">
                {tasks.length}
              </Card.Text>
              <small className="text-muted">
                Taskuri care îți sunt asignate în toate proiectele.
              </small>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <Card.Title className="mb-1">În lucru acum</Card.Title>
              <Card.Text className="display-6 fw-semibold">
                {inProgressTasks.length}
              </Card.Text>
              <small className="text-muted">
                Taskuri cu status „În lucru” în acest moment.
              </small>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Proiecte recente + Taskuri recente */}
      <Row className="g-4">
        {/* Proiecte recente */}
        <Col md={6}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h2 className="h5 mb-0">Proiecte recente</h2>
            <Button
              variant="link"
              className="p-0 small"
              onClick={() => router.push("/my-projects")}
            >
              Vezi toate
            </Button>
          </div>

          {projects.length === 0 ? (
            <Alert variant="light" className="border">
              Nu ești încă asociat cu niciun proiect. Creează unul nou din
              meniul de sus.
            </Alert>
          ) : (
            projects.slice(0, 3).map((project) => (
              <Card
                key={project.id}
                className="mb-2 shadow-sm border-0"
                style={{ cursor: "pointer" }}
                onClick={() => router.push("/my-projects")}
              >
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <Card.Title className="h6 mb-0">
                      {project.name}
                    </Card.Title>
                    <Badge bg="secondary">
                      {project.userRoleInProject === "creator"
                        ? "Creator"
                        : project.userRoleInProject === "manager"
                        ? "Manager"
                        : "Membru"}
                    </Badge>
                  </div>
                  <Card.Text className="mb-1 small text-muted">
                    {project.description?.length > 120
                      ? project.description.slice(0, 120) + "…"
                      : project.description}
                  </Card.Text>
                  <small className="text-muted">
                    Prioritate: {formatPriority(project.priority)}
                    {project.dueDate &&
                      ` • Deadline: ${new Date(
                        project.dueDate
                      ).toLocaleDateString()}`}
                  </small>
                </Card.Body>
              </Card>
            ))
          )}
        </Col>

        {/* Taskuri recente */}
        <Col md={6}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h2 className="h5 mb-0">Taskurile mele recente</h2>
          </div>

          {tasks.length === 0 ? (
            <Alert variant="light" className="border">
              Nu ai încă taskuri asignate. Vei vedea aici ultimele taskuri
              care îți sunt repartizate.
            </Alert>
          ) : (
            tasks
              .slice() // copie
              .sort((a, b) => {
                // sortăm după dueDate (mai apropiat mai sus)
                const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
                const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
                return ad - bd;
              })
              .slice(0, 5)
              .map((task) => (
                <Card key={task.id} className="mb-2 shadow-sm border-0">
                  <Card.Body>
                    <div className="d-flex justify-content-between align-items-start mb-1">
                      <Card.Title className="h6 mb-0">
                        {task.title}
                      </Card.Title>
                      <Badge bg={getStatusVariant(task.status)}>
                        {getStatusLabel(task.status)}
                      </Badge>
                    </div>
                    <small className="text-muted d-block">
                      Proiect:{" "}
                      {task.project?.name
                        ? task.project.name
                        : `#${task.projectId}`}
                    </small>
                    {task.dueDate && (
                      <small className="text-muted">
                        Deadline:{" "}
                        {new Date(task.dueDate).toLocaleDateString()}
                      </small>
                    )}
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