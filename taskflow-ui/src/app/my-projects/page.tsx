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

const MyProjectsPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // state pentru formularul de adăugare membru
  const [showAddMemberFor, setShowAddMemberFor] = useState<number | null>(null);
  const [newUserId, setNewUserId] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<"member" | "manager">("member");
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberError, setAddMemberError] = useState<string | null>(null);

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

  const handleOpenAddMember = (projectId: number) => {
    setShowAddMemberFor((current) => (current === projectId ? null : projectId));
    setNewUserId("");
    setNewUserRole("member");
    setAddMemberError(null);
  };

  const handleAddMember = async (projectId: number) => {
    setAddMemberError(null);

    const parsedId = Number(newUserId);
    if (!parsedId || parsedId <= 0 || !Number.isInteger(parsedId)) {
      setAddMemberError("ID utilizator trebuie să fie un număr întreg pozitiv.");
      return;
    }

    try {
      setAddMemberLoading(true);
      await axios.post("/project/add-member", {
        projectId,
        newUserId: parsedId,
        newUserRole: newUserRole,
      });

      toast.success("Membru adăugat cu succes.");
      setShowAddMemberFor(null);
      setNewUserId("");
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

  return (
    <Container className="py-4">
      <Row className="mb-3">
        <Col className="d-flex justify-content-between align-items-center">
          <h2>Proiectele mele</h2>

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
              Nu ai încă niciun proiect.
              {" "}
              <Link href="/create">Creează un proiect nou</Link>.
            </Alert>
          </Col>
        </Row>
      ) : (
        <Row>
          {projects.map((project) => {
            const canManageMembers =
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
                      <Card.Title className="mb-0">
                        {project.name}
                      </Card.Title>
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

                  {canManageMembers && (
                    <Card.Footer>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleOpenAddMember(project.id)}
                      >
                        {showAddMemberFor === project.id
                          ? "Anulează"
                          : "Adaugă membru"}
                      </Button>

                      {showAddMemberFor === project.id && (
                        <div className="mt-3">
                          {addMemberError && (
                            <Alert variant="danger" className="py-1 mb-2">
                              {addMemberError}
                            </Alert>
                          )}

                          <Form.Group className="mb-2" controlId={`userId-${project.id}`}>
                            <Form.Label className="mb-1">
                              ID utilizator
                            </Form.Label>
                            <Form.Control
                              type="number"
                              min={1}
                              value={newUserId}
                              onChange={(e) => setNewUserId(e.target.value)}
                              placeholder="Ex: 3"
                            />
                          </Form.Group>

                          <Form.Group className="mb-2" controlId={`role-${project.id}`}>
                            <Form.Label className="mb-1">
                              Rol în proiect
                            </Form.Label>
                            <Form.Select
                              value={newUserRole}
                              onChange={(e) =>
                                setNewUserRole(e.target.value as "member" | "manager")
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