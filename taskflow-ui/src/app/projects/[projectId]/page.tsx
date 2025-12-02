"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { useParams, useRouter } from "next/navigation";
import {
    Spinner,
    Alert,
    Card,
    Row,
    Col,
    ListGroup,
    Button,
    Badge,
    Accordion,
    Form,
} from "react-bootstrap";

interface ProjectDetailsResponse {
    project: {
        id: number;
        name: string;
        description: string;
        dueDate: string;
        projectPriority: string;
        createdAt: string;
        updatedAt: string;
        creator: {
            id: number;
            firstName: string;
            lastName: string;
            userRole: string;
        };
    };
    members: Array<{
        userId: number;
        firstName: string;
        lastName: string;
        userRoleInProject: string;
    }>;
    tasks: Array<{
        id: number;
        title: string;
        description: string;
        status: string;
        priority: string;
        dueDate: string;
        createdAt: string;
        updatedAt: string;
        assignee: {
            id: number;
            firstName: string;
            lastName: string;
        } | null;
        sprint: {
            id: number;
            name: string;
            startDate: string;
            endDate: string;
        } | null;
    }>;
}

const formatDate = (value?: string) =>
    value ? new Date(value).toLocaleDateString("ro-RO") : "-";

const priorityVariant = (p: string) => {
    switch (p) {
        case "high":
            return "danger";
        case "medium":
            return "warning";
        case "low":
        default:
            return "success";
    }
};

const statusVariant = (s: string) => {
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
        case "finished": 
            return "success";
        default:
            return "secondary";
    }
};

export default function ProjectDetails() {
    const { projectId } = useParams();
    const router = useRouter();

    const [data, setData] = useState<ProjectDetailsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<"deadline" | "priority">("deadline");
    const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
    const [statusFilter, setStatusFilter] = useState<
        "all" | "not_started" | "in_progress" | "stuck" | "in_testing" | "completed"
    >("all");


    const [priorityFilter, setPriorityFilter] = useState<
        "all" | "low" | "medium" | "high"
    >("all");

    const STATUS_FILTER_OPTIONS = [
        { value: "all", label: "Toate" },
        { value: "not_started", label: "Neînceput" },
        { value: "in_progress", label: "În lucru" },
        { value: "stuck", label: "Blocat" }, 
        { value: "in_testing", label: "În testare" },
        { value: "completed", label: "Finalizat" }, 
    ] as const;



    useEffect(() => {
        const fetchProjectDetails = async () => {
            try {
                const res = await axios.get(`/project/${projectId}`);
                setData(res.data);
            } catch (err: any) {
                const msg =
                    err.response?.data?.error ||
                    "A apărut o eroare la preluarea datelor.";
                setError(msg);
            } finally {
                setLoading(false);
            }
        };

        fetchProjectDetails();
    }, [projectId]);

    if (loading)
        return (
            <div className="d-flex justify-content-center align-items-center py-5">
                <Spinner animation="border" />
            </div>
        );

    if (error)
        return (
            <div className="container py-4">
                <Alert variant="danger">{error}</Alert>
            </div>
        );

    if (!data) return null;

    const { project, members, tasks } = data;

    // mapăm prioritatea la un "weight" ca să putem sorta corect
    const priorityWeight: Record<string, number> = {
        high: 3,
        medium: 2,
        low: 1,
    };

    // 1) FILTRARE
    const filteredTasks = tasks.filter((t) => {
        const statusOk =
            statusFilter === "all" || t.status === statusFilter;

        const priorityOk =
            priorityFilter === "all" || t.priority === priorityFilter;

        return statusOk && priorityOk;
    });

    // 2) SORTARE (aplicată peste CE A RĂMAS din filtre)
    const sortedTasks = [...filteredTasks].sort((a, b) => {
        if (sortBy === "deadline") {
            const da = a.dueDate ? new Date(a.dueDate).getTime() : 0;
            const db = b.dueDate ? new Date(b.dueDate).getTime() : 0;
            return sortDirection === "asc" ? da - db : db - da;
        } else {
            const pa = priorityWeight[a.priority] ?? 0;
            const pb = priorityWeight[b.priority] ?? 0;
            return sortDirection === "asc" ? pa - pb : pb - pa;
        }
    });

    return (
        <div
            className="py-4"
            style={{ minHeight: "100vh", backgroundColor: "#f5f5f7" }}
        >
            <div className="container" style={{ maxWidth: "1100px" }}>
                {/* Buton back + „breadcrumb” simplu */}
                <Button
                    variant="link"
                    className="px-0 mb-3 text-decoration-none"
                    onClick={() => router.back()}
                >
                    &larr; Înapoi
                </Button>

                {/* CARD PROIECT */}
                <Card className="mb-4 shadow-sm border-0 rounded-3">
                    <Card.Body>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                            <div>
                                <h3 className="mb-1">{project.name}</h3>
                                <div className="text-muted small">
                                    ID proiect #{project.id}
                                </div>
                            </div>

                            <div className="text-end">
                                <div className="mb-1">
                                    <Badge pill bg={priorityVariant(project.projectPriority)}>
                                        Prioritate: {project.projectPriority}
                                    </Badge>
                                </div>
                                <small className="text-muted">
                                    Deadline: <strong>{formatDate(project.dueDate)}</strong>
                                </small>
                            </div>
                        </div>

                        {project.description && (
                            <p className="text-muted mb-3">{project.description}</p>
                        )}

                        <Row className="gy-2">
                            <Col xs={12} md={6}>
                                <strong>Creat de:</strong>{" "}
                                {project.creator.firstName} {project.creator.lastName} (
                                {project.creator.userRole})
                            </Col>
                            <Col xs={12} md={6} className="text-md-end">
                                <small className="text-muted">
                                    Creat la: {formatDate(project.createdAt)} · Ultima
                                    actualizare: {formatDate(project.updatedAt)}
                                </small>
                            </Col>
                        </Row>
                    </Card.Body>
                </Card>

                {/* MEMBRI PROIECT*/}
                <Accordion defaultActiveKey={undefined} className="mb-4">
                    <Accordion.Item eventKey="0">
                        <Accordion.Header>
                            <div className="d-flex flex-column">
                                <span>Membri proiect</span>
                                <small className="text-muted">
                                    {members.length} membr{members.length === 1 ? "u" : "i"}
                                </small>
                            </div>
                        </Accordion.Header>
                        <Accordion.Body>
                            {members.length === 0 ? (
                                <div className="text-muted">Niciun membru încă.</div>
                            ) : (
                                <ListGroup variant="flush">
                                    {members.map((m) => {
                                        // calculam nr. taskuri asignate membrului
                                        const assignedTasksCount = tasks.filter(
                                            (t) => t.assignee?.id === m.userId
                                        ).length;

                                        return (
                                            <ListGroup.Item
                                                key={m.userId}
                                                className="d-flex justify-content-between align-items-center"
                                            >
                                                <div className="d-flex align-items-center gap-2">
                                                    {/* Avatar simplu */}
                                                    <div
                                                        className="rounded-circle d-flex align-items-center justify-content-center"
                                                        style={{
                                                            width: 32,
                                                            height: 32,
                                                            backgroundColor: "#e9ecef",
                                                            fontSize: 14,
                                                            fontWeight: 500,
                                                        }}
                                                    >
                                                        {m.firstName[0]}
                                                        {m.lastName[0]}
                                                    </div>

                                                    <div>
                                                        <div>
                                                            {m.firstName} {m.lastName}
                                                        </div>

                                                        <small className="text-muted">
                                                            Task-uri asignate: {assignedTasksCount}
                                                        </small>
                                                    </div>
                                                </div>

                                                <Badge bg="secondary" className="text-capitalize">
                                                    {m.userRoleInProject}
                                                </Badge>
                                            </ListGroup.Item>
                                        );
                                    })}
                                </ListGroup>
                            )}
                        </Accordion.Body>
                    </Accordion.Item>
                </Accordion>


                {/* CARD TASK-URI */}
                <Card className="shadow-sm border-0 rounded-3 mb-5">
                    <Card.Header className="bg-white border-0">
                        <div className="d-flex justify-content-between align-items-center gap-2">
                            <div>
                                <h5 className="mb-0">Task-uri</h5>
                                <small className="text-muted">
                                    {tasks.length === 0
                                        ? "Nu există task-uri în acest proiect."
                                        : `${tasks.length} task${tasks.length === 1 ? "" : "-uri"}`}
                                </small>
                            </div>

                            {/* CONTROALE SORTARE */}
                            {tasks.length > 0 && (
                                <div className="sort-controls">
                                    <Form.Select
                                        size="sm"
                                        value={sortBy}
                                        onChange={(e) =>
                                            setSortBy(e.target.value as "deadline" | "priority")
                                        }
                                        className="sort-select"
                                    >
                                        <option value="deadline">Deadline</option>
                                        <option value="priority">Prioritate</option>
                                    </Form.Select>

                                    <Button
                                        size="sm"
                                        variant="light"
                                        className={`sort-direction-btn ${sortDirection === "desc" ? "sort-direction-btn--active" : ""
                                            }`}
                                        onClick={() =>
                                            setSortDirection((d) => (d === "asc" ? "desc" : "asc"))
                                        }
                                    >
                                        {/* <span className="sort-direction-label">
                                            {sortDirection === "asc" ? "Asc" : "Desc"}
                                        </span> */}
                                        <span className="sort-direction-arrow">
                                            {sortDirection === "asc" ? "↑" : "↓"}
                                        </span>
                                    </Button>
                                </div>
                            )}

                        </div>
                    </Card.Header>

                    {tasks.length === 0 ? (
                        <Card.Body className="text-muted">
                            Adaugă primul task pentru acest proiect.
                        </Card.Body>
                    ) : (
                        <Card.Body className="pt-2">

                            {/* FILTRE */}
                            <div className="task-filters mb-3">
                                <div className="task-filter-group">
                                    <span className="task-filter-label">Status</span>
                                    <div className="task-filter-chips">
                                        {STATUS_FILTER_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.value}
                                                className={`filter-chip ${statusFilter === opt.value ? "filter-chip--active" : ""
                                                    }`}
                                                onClick={() => setStatusFilter(opt.value)}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="task-filter-group">
                                    <span className="task-filter-label">Prioritate</span>
                                    <div className="task-filter-chips">
                                        <button
                                            className={`filter-chip ${priorityFilter === "all" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("all")}
                                        >
                                            Toate
                                        </button>
                                        <button
                                            className={`filter-chip ${priorityFilter === "low" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("low")}
                                        >
                                            Low
                                        </button>
                                        <button
                                            className={`filter-chip ${priorityFilter === "medium" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("medium")}
                                        >
                                            Medium
                                        </button>
                                        <button
                                            className={`filter-chip ${priorityFilter === "high" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("high")}
                                        >
                                            High
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* LISTA TASK-URI FILTRATE + SORTATE */}
                            <ListGroup variant="flush">
                                {sortedTasks.map((task) => (
                                    <ListGroup.Item key={task.id} className="py-3">
                                        {/* Titlu + Status */}
                                        <div className="d-flex justify-content-between align-items-start">
                                            <h6 className="mb-1">{task.title}</h6>
                                            <Badge
                                                pill
                                                bg={statusVariant(task.status)}
                                                className="text-capitalize"
                                            >
                                                {task.status.replace("_", " ")}
                                            </Badge>
                                        </div>

                                        {/* Descriere */}
                                        {task.description && (
                                            <p className="text-muted small mb-2">{task.description}</p>
                                        )}

                                        {/* Info */}
                                        <div className="small text-muted">
                                            <div>
                                                <strong>Responsabil:</strong>{" "}
                                                {task.assignee
                                                    ? `${task.assignee.firstName} ${task.assignee.lastName}`
                                                    : "Niciunul"}
                                            </div>

                                            <div>
                                                <strong>Prioritate:</strong> {task.priority}
                                            </div>

                                            <div>
                                                <strong>Deadline:</strong> {formatDate(task.dueDate)}
                                            </div>

                                            <div>
                                                <strong>Sprint:</strong>{" "}
                                                {task.sprint ? task.sprint.name : "Niciun sprint"}
                                            </div>
                                        </div>
                                    </ListGroup.Item>
                                ))}

                                {sortedTasks.length === 0 && (
                                    <div className="text-muted small px-2">
                                        Nu există task-uri care să corespundă filtrelor selectate.
                                    </div>
                                )}
                            </ListGroup>
                        </Card.Body>
                    )}
                </Card>
            </div>
        </div>
    );
}
