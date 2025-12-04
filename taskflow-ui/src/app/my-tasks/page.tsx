/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import { useRouter } from "next/navigation";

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

// Importuri Icons
import { 
  FaStar, 
  FaRegStar, 
  FaRegStickyNote, 
  FaUser, 
  FaCalendarAlt, 
  FaClock,
  FaAsterisk,
} from "react-icons/fa";

import { useUser } from "../../contexts/UserContext";
import { toast } from "react-toastify";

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
    firstName: string;
    lastName: string;
  };
  project?: {
    name: string;
  };
}

interface Comment {
  id: number;
  taskId: number;
  authorId: number;
  body: string;
  createdAt: string;
}

const MyTasksPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [togglingFavoriteId, setTogglingFavoriteId] = useState<number | null>(null);

  // --- Comments State ---
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [activeTaskForComments, setActiveTaskForComments] = useState<Task | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      console.log("Trebuie să fii autentificat.");
      router.replace("/login");
      return;
    }

    const fetchTasks = async () => {
      try {
        const res = await axios.get<{ tasks: Task[] }>("/tasks/my-tasks"); 
        setTasks(res.data.tasks);
      } catch (err: any) {
        console.error(err);
        setError(
          err.response?.data?.error || "A apărut o eroare la preluarea task-urilor."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTasks();
  }, [user, userLoading, router]);

  // --- LOGICA NOTITE PENTRU VIITOR ---
  const handleOpenComments = async (task: Task) => {
    setActiveTaskForComments(task);
    setShowCommentsModal(true);
    setLoadingComments(true);
    setComments([]); 

    try {
      const res = await axios.get<{ comments: Comment[] }>(`/tasks/${task.id}/comments`); // todo endpoint comentarii
      setComments(res.data.comments);
    } catch (err) {
      console.error(err);
      toast.error("Nu am putut încărca notițele.");
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async () => {
    if (!activeTaskForComments || !newCommentText.trim()) return;

    try {
      const res = await axios.post(`/tasks/${activeTaskForComments.id}/comments`, { // todo endpoint comentarii
        content: newCommentText,
      });
      setComments([...comments, res.data.comment]);
      setNewCommentText(""); 
    } catch (err) {
      console.error(err);
      toast.error("Nu am putut salva notița.");
    }
  };

  const handleToggleFavorite = async (task: Task) => {
    if (togglingFavoriteId === task.id) return; 

    try {
      setTogglingFavoriteId(task.id);
      
      if (task.isFavorite) {
        await axios.delete(`/tasks/favorites/${task.id}`);
        toast.info("Task eliminat de la favorite.");
      } else {
        await axios.post(`/tasks/favorites/add`, { taskId: task.id });
        toast.success("Task adăugat la favorite!");
      }

      setTasks((prevTasks) =>
        prevTasks.map((t) =>
          t.id === task.id ? { ...t, isFavorite: !t.isFavorite } : t
        )
      );
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || "Nu s-a putut actualiza starea de favorit.");
    } finally {
      setTogglingFavoriteId(null);
    }
  };

  const handleStatusChange = async (taskId: number, newStatus: string) => {
    try {
      setUpdatingTaskId(taskId);
      await axios.put(`/tasks/${taskId}`, {
        status: newStatus,
      });

      setTasks((prevTasks) =>
        prevTasks.map((t) =>
          t.id === taskId 
            ? { 
                ...t, 
                status: newStatus as TaskStatus,
                updatedAt: new Date().toISOString()
              } 
            : t
        )
      );
      toast.success("Status actualizat cu succes!");
    } catch (err: any) {
      console.error(err);
      toast.error(
        err.response?.data?.error || "Eroare la actualizarea statusului."
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const formatPriority = (p: string) => {
    if (p === "low") return <Badge bg="success">Low</Badge>;
    if (p === "medium") return <Badge bg="warning" text="dark">Medium</Badge>;
    if (p === "high") return <Badge bg="danger">High</Badge>;
    return <Badge bg="secondary">Nespecificat</Badge>;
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
          <h2>Task-urile mele & ale Echipei</h2>
          <p className="text-muted">Gestionează task-urile asignate ție și proiectele tale.</p>
        </Col>
      </Row>

      {error && <Alert variant="danger">{error}</Alert>}

      {tasks.length === 0 && !error ? (
        <Alert variant="info">Nu există task-uri vizibile momentan.</Alert>
      ) : (
        <Row>
          {tasks
            .sort((a, b) => (b.isFavorite === a.isFavorite ? 0 : b.isFavorite ? 1 : -1))
            .map((task) => (
            <Col md={6} lg={4} className="mb-4" key={task.id}>
              <Card 
                className="h-100 shadow-sm"
                style={{ borderTop: `4px solid ${getBorderColor(task.status)}` }}
              >
                <Card.Header className="d-flex justify-content-between align-items-center bg-white">
                    <div className="d-flex align-items-center gap-2">
                        {/* --- BUTON FAVORITE --- */}
                        <div 
                           onClick={() => handleToggleFavorite(task)}
                           style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                           title={task.isFavorite ? "Elimină de la favorite" : "Adaugă la favorite"}
                        >
                            {togglingFavoriteId === task.id ? (
                                <Spinner animation="border" size="sm" variant="warning" className="me-1" />
                            ) : task.isFavorite ? (
                                <FaStar className="text-warning fs-5 me-1" />
                            ) : (
                                <FaRegStar className="text-muted fs-5 me-1" />
                            )}
                        </div>
                        
                        {/* --- BUTON NOTIȚE --- */}
                        <Button 
                          variant="light" 
                          size="sm" 
                          className="p-1 border-0 text-muted d-flex align-items-center"
                          onClick={() => handleOpenComments(task)}
                          title="Vezi/Adaugă notițe"
                        >
                          <FaRegStickyNote className="fs-6" />
                        </Button>

                        <small className="text-muted fw-bold ms-1 text-truncate" style={{maxWidth: '150px'}}>
                          {task.project?.name || "Proiect necunoscut"}
                        </small>
                    </div>
                    {formatPriority(task.priority)}
                </Card.Header>
                
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start">
                    <Card.Title>{task.title}</Card.Title>
                  </div>

                  <Card.Text className="text-muted small mb-3">
                    {task.description || "Fără descriere"}
                  </Card.Text>

                  <div className="mb-2 small text-primary fw-bold d-flex align-items-center">
                    <FaUser className="me-2" /> 
                    {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName}` : "Nenasignat"}
                  </div>

                  {task.dueDate && (
                    <div className="mb-2 small text-danger d-flex align-items-center">
                      <FaCalendarAlt className="me-2" /> 
                      Deadline: {new Date(task.dueDate).toLocaleDateString()}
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
                      Actualizat: {new Date(task.updatedAt).toLocaleString()}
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
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* MODAL NOTIȚE */}
      <Modal show={showCommentsModal} onHide={() => setShowCommentsModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Notițe: {activeTaskForComments?.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="bg-light" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {loadingComments ? (
            <div className="text-center py-3">
              <Spinner animation="border" size="sm" /> Se încarcă notițele...
            </div>
          ) : (
            <>
              {comments.length === 0 ? (
                <p className="text-muted text-center">Nu există notițe pentru acest task.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {comments.map((comment) => (
                    <Card key={comment.id} className="border-0 shadow-sm">
                      <Card.Body className="py-2 px-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <small className="fw-bold text-primary">Autor #{comment.authorId}</small>
                          <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {new Date(comment.createdAt).toLocaleString()}
                          </small>
                        </div>
                        <div className="text-dark" style={{ whiteSpace: 'pre-wrap' }}>
                          {comment.body}
                        </div>
                      </Card.Body>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <div className="w-100">
            <Form.Group className="mb-2">
              <Form.Control
                as="textarea"
                rows={2}
                placeholder="Scrie o notiță..."
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
              />
            </Form.Group>
            <div className="d-flex justify-content-end">
              <Button 
                variant="primary" 
                size="sm" 
                onClick={handleAddComment}
                disabled={!newCommentText.trim()}
              >
                Adaugă Notiță
              </Button>
            </div>
          </div>
        </Modal.Footer>
      </Modal>

    </Container>
  );
};

export default MyTasksPage;