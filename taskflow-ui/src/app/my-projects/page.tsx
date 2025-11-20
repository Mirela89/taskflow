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

const MyProjectsPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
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
    if (p === "low") return "Low";
    if (p === "medium") return "Medium";
    return "High";
  };

  return (
    <Container className="py-4">
      <Row className="mb-3">
        <Col className="d-flex justify-content-between align-items-center">
          <h2>Proiectele mele</h2>

          {/* Dacă vrei să limitezi butonul la manager/admin, poți condiționa pe user.role */}
          <Link href="/create" className="btn btn-primary">
            + Proiect nou
          </Link>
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
              Nu ești asociat cu niciun proiect încă. Poți începe prin a{" "}
              <Link href="/create">crea un proiect nou</Link>.
            </Alert>
          </Col>
        </Row>
      ) : (
        <Row>
          {projects.map((project) => (
            <Col md={4} className="mb-3" key={project.id}>
              <Card
                style={{ cursor: "pointer", height: "100%" }}
                onClick={() => router.push(`/projects/${project.id}`)}
              >
                <Card.Body>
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
                    <span>Prioritate: {formatPriority(project.priority)}</span>
                    {project.dueDate && (
                      <span>
                        Deadline:{" "}
                        {new Date(project.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Container>
  );
};

export default MyProjectsPage;