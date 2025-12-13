"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { useUser } from "@/contexts/UserContext";
import { Alert, Badge, Button, Card, Container, Spinner } from "react-bootstrap";
import {
  FaArrowLeft,
  FaAsterisk,
  FaCalendarAlt,
  FaClock,
  FaFolderOpen,
  FaUser,
} from "react-icons/fa";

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
  description: string;
  status: TaskStatus;
  priority: TaskPriority | null;
  dueDate: string | null;
  storyPointEstimate: number | null;
  createdAt?: string;
  updatedAt?: string;
  projectId: number;
  project?: { id: number; name: string } | null;
  assignee?: { firstName: string; lastName: string } | null;
  sprint?: { id: number; name: string } | null;
  isFavorite?: boolean;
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

const priorityVariant = (p: TaskPriority | null) => {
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

const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString("ro-RO") : "-";

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("ro-RO") : "-";

export default function TaskDetailsPage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const taskId = useMemo(() => Number(params?.id), [params]);
  const [task, setTask] = useState<TaskDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

    const fetchTask = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axios.get<{ task: TaskDetails }>(`/tasks/${taskId}`);
        setTask(res.data.task);
      } catch (err: any) {
        setTask(null);
        setError(err?.response?.data?.error || "Nu am putut încărca task-ul.");
      } finally {
        setLoading(false);
      }
    };

    fetchTask();
  }, [router, taskId, user, userLoading]);

  return (
    <Container className="py-4" style={{ maxWidth: 900 }}>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <Button
          variant="outline-secondary"
          size="sm"
          onClick={() => router.back()}
        >
          <FaArrowLeft className="me-2" />
          Înapoi
        </Button>

        <Link href="/my-tasks" className="text-decoration-none">
          Vezi toate task-urile mele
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
              <h4 className="mb-0">{task.title}</h4>
              <Badge bg={statusVariant(task.status)} className="text-capitalize">
                {task.status.replaceAll("_", " ")}
              </Badge>
              <Badge bg={priorityVariant(task.priority)} className="text-capitalize">
                {task.priority || "fără prioritate"}
              </Badge>
              {task.isFavorite ? (
                <Badge bg="warning" text="dark">
                  Favorit
                </Badge>
              ) : null}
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
            <p className="text-muted mb-4" style={{ whiteSpace: "pre-wrap" }}>
              {task.description || "Fără descriere."}
            </p>

            <div className="d-flex flex-wrap gap-3 small">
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
                <span>Deadline: {formatDate(task.dueDate)}</span>
              </div>

              <div className="d-flex align-items-center text-dark">
                <FaAsterisk className="me-2" />
                <span>
                  Story Points:{" "}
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
          </Card.Body>
        </Card>
      )}
    </Container>
  );
}
