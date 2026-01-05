"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "@/lib/axios";
import { taskPriorityLabel, taskStatusLabel } from "@/lib/taskLabels";
import { formatDate } from "@/lib/dateFormat";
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
    ProgressBar,
    Modal,
} from "react-bootstrap";
import {
    FaStar,
    FaRegStar,
    FaRegStickyNote,
    FaUser,
    FaCalendarAlt,
    FaClock,
    FaAsterisk,
    FaFire,
    FaArrowUp,
    FaArrowDown,
    FaGripLines,
} from "react-icons/fa";
import { toast } from "react-toastify";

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
        storyPointEstimate: number | null;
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
    sprints: Array<{
        id: number;
        name: string;
        description: string | null;
        startDate: string | null;
        endDate: string | null;
    }>;
}

interface ProjectProgressResponse {
    progress: number; // procent 0–100
    tasks: {
        totalTasks: number;
        completedTasks: number;
        remainingTasks: number;
    };
    storyPoints: {
        totalStoryPoints: number;
        completedStoryPoints: number;
        remainingStoryPoints: number;
        estimatedTasks: number;
        unestimatedTasks: number;
    };
}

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

const priorityIcon = (p: string) => {
    switch (p) {
        case "high":
            return <FaArrowUp className="text-danger me-1" />;
        case "medium":
            return <FaGripLines className="text-warning me-1" />;
        case "low":
        default:
            return <FaArrowDown className="text-muted me-1" />;
    }
};



export default function ProjectDetails() {
    const { projectId } = useParams();
    const router = useRouter();
    const [data, setData] = useState<ProjectDetailsResponse | null>(null);
    const [progressData, setProgressData] = useState<ProjectProgressResponse | null>(null);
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
    const [sprintFilter, setSprintFilter] = useState<"all" | string>("all");

    const STATUS_FILTER_OPTIONS = [
        { value: "all", label: "Toate" },
        { value: "not_started", label: "Neînceput" },
        { value: "in_progress", label: "În lucru" },
        { value: "stuck", label: "Blocat" },
        { value: "in_testing", label: "În testare" },
        { value: "completed", label: "Finalizat" },
    ] as const;

    const [showSprintModal, setShowSprintModal] = useState(false);
    const [creatingSprint, setCreatingSprint] = useState(false);
    const [createSprintError, setCreateSprintError] = useState<string | null>(null);

    const [sprintName, setSprintName] = useState("");
    const [sprintDescription, setSprintDescription] = useState("");
    const [sprintStartDate, setSprintStartDate] = useState(""); // yyyy-mm-dd
    const [sprintEndDate, setSprintEndDate] = useState("");     // yyyy-mm-dd


    useEffect(() => {
        const fetchProjectDetails = async () => {
            try {
                const [projectRes, progressRes] = await Promise.all([
                    axios.get<ProjectDetailsResponse>(`/project/${projectId}`),
                    axios.get<ProjectProgressResponse>(`/project/${projectId}/progress`),
                ]);
                setData(projectRes.data);
                setProgressData(progressRes.data);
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

    const { project, members, tasks, sprints } = data;

    // Filtrare dupa sprint
    const sprintOptions = [
        { value: "all", label: "Toate sprint-urile" },
        { value: "none", label: "Fără sprint" },
        ...(sprints || []).map((s) => ({ value: String(s.id), label: s.name })),
    ];

    // Story points pe bucket-uri (stil Jira)
    let spTodo = 0;
    let spInProgress = 0;
    let spDone = 0;
    let spTotal = 0;

    for (const task of tasks) {
        if (task.storyPointEstimate == null) continue;

        const sp = Number(task.storyPointEstimate);
        if (!Number.isFinite(sp)) continue;

        spTotal += sp;

        if (task.status === "completed" || task.status === "finished") {
            spDone += sp;
        } else if (task.status === "not_started") {
            spTodo += sp;
        } else {
            // in_progress, stuck, in_testing etc.
            spInProgress += sp;
        }
    }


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

        const sprintOk =
            sprintFilter === "all" ||
            (sprintFilter === "none" && !t.sprint) ||
            (sprintFilter !== "none" && String(t.sprint?.id ?? "") === sprintFilter);

        return statusOk && priorityOk && sprintOk;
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

    // 3) CREARE SPRINT
    const handleCreateSprint = async () => {
        setCreateSprintError(null);

        if (!sprintName.trim()) {
            setCreateSprintError("Numele sprintului este obligatoriu.");
            return;
        }

        // opțional: verificare interval date
        if (sprintStartDate && sprintEndDate) {
            const sd = new Date(sprintStartDate).getTime();
            const ed = new Date(sprintEndDate).getTime();
            if (sd > ed) {
                setCreateSprintError("Data de start nu poate fi după data de final.");
                return;
            }
        }

        setCreatingSprint(true);
        try {
            await axios.post("/sprints/add-sprint", {
                projectId: Number(projectId),
                name: sprintName.trim(),
                description: sprintDescription.trim() || null,
                startDate: sprintStartDate || null,
                endDate: sprintEndDate || null,
            });

            // închidem modalul
            setShowSprintModal(false);

            // reset form
            setSprintName("");
            setSprintDescription("");
            setSprintStartDate("");
            setSprintEndDate("");

            // refresh data ca să vezi sprint-ul în listă
            const res = await axios.get(`/project/${projectId}`);
            setData(res.data);

            toast?.success?.("Sprint creat cu succes!");
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "Eroare la crearea sprintului.";
            setCreateSprintError(msg);
        } finally {
            setCreatingSprint(false);
        }
    };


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

                {/* SPRINTURI PROIECT */}
                <Accordion defaultActiveKey={undefined} className="mb-4">
                    <Accordion.Item eventKey="0">
                        <Accordion.Header>
                            <div className="d-flex flex-column">
                                <span>Sprint-uri</span>
                                <small className="text-muted">
                                    {sprints.length} sprint{sprints.length === 1 ? "" : "-uri"}
                                </small>
                            </div>
                        </Accordion.Header>

                        <Accordion.Body>

                            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                                <small className="text-muted">
                                    Sprint-uri active în proiect
                                </small>

                                <Button
                                    size="sm"
                                    variant="primary"
                                    onClick={() => setShowSprintModal(true)}
                                >
                                    + Sprint
                                </Button>
                            </div>

                            {sprints.length === 0 ? (
                                <div className="text-muted">Nu există sprint-uri pentru acest proiect.</div>
                            ) : (
                                <ListGroup variant="flush">
                                    {sprints.map((sp) => {
                                        const sprintTasks = tasks.filter((t) => t.sprint?.id === sp.id);
                                        const sprintDone = sprintTasks.filter((t) => t.status === "completed").length;

                                        const sprintProgress =
                                            sprintTasks.length === 0 ? 0 : (sprintDone / sprintTasks.length) * 100;

                                        return (
                                            <ListGroup.Item key={sp.id} className="py-3">
                                                <div className="d-flex justify-content-between align-items-start">
                                                    <div style={{ flex: 1 }}>
                                                        <h6 className="mb-1">{sp.name}</h6>

                                                        {sp.description && (
                                                            <p className="small text-muted mb-2">{sp.description}</p>
                                                        )}

                                                        <div className="small text-muted">
                                                            <div>
                                                                <strong>Perioadă:</strong> {formatDate(sp.startDate)} –{" "}
                                                                {formatDate(sp.endDate)}
                                                            </div>
                                                            <div>
                                                                <strong>Task-uri:</strong> {sprintTasks.length} total,{" "}
                                                                {sprintDone} finalizate
                                                            </div>
                                                        </div>

                                                        <ProgressBar
                                                            now={sprintProgress}
                                                            className="mt-2"
                                                            style={{ maxWidth: 280 }}
                                                            label={`${Math.round(sprintProgress)}%`}
                                                        />
                                                    </div>

                                                    <Badge bg="secondary">Sprint #{sp.id}</Badge>
                                                </div>
                                            </ListGroup.Item>
                                        );
                                    })}
                                </ListGroup>
                            )}
                        </Accordion.Body>
                    </Accordion.Item>
                </Accordion>

                {/* CARD PROGRES PROIECT */}
                {progressData && (
                    <Card className="mb-4 shadow-sm border-0 rounded-3">
                        <Card.Body>
                            <Row className="gy-3">
                                <Col md={6}>
                                    <h5 className="mb-2">Progres task-uri</h5>
                                    <p className="small text-muted mb-1">
                                        Task-uri finalizate:{" "}
                                        <strong>
                                            {progressData.tasks.completedTasks} / {progressData.tasks.totalTasks}
                                        </strong>
                                    </p>
                                    <ProgressBar
                                        now={progressData.progress}
                                    // label={`${progressData.progress.toFixed(0)}%`}
                                    />

                                    <p className="small text-muted mt-3">
                                        {progressData.tasks.completedTasks}/{progressData.tasks.totalTasks} task-uri completate
                                        ({progressData.progress.toFixed(0)}%) •{" "}
                                        {progressData.tasks.remainingTasks} task-uri în așteptare
                                    </p>


                                    {progressData.tasks.totalTasks === 0 && (
                                        <p className="small text-muted mt-2 mb-0">
                                            Nu există încă task-uri în acest proiect.
                                        </p>
                                    )}
                                </Col>

                                <Col md={6}>
                                    <h5 className="mb-2">Progres story points</h5>
                                    <p className="small text-muted mb-1">
                                        Story points finalizate:{" "}
                                        <strong>
                                            {progressData.storyPoints.completedStoryPoints} /{" "}
                                            {progressData.storyPoints.totalStoryPoints}
                                        </strong>
                                    </p>

                                    <ProgressBar>
                                        <ProgressBar
                                            now={
                                                progressData.storyPoints.totalStoryPoints === 0
                                                    ? 0
                                                    : (progressData.storyPoints.completedStoryPoints /
                                                        progressData.storyPoints.totalStoryPoints) * 100
                                            }
                                            key={1}
                                            variant="success"
                                        />
                                    </ProgressBar>

                                    <div
                                        className="small text-muted mt-2 d-flex"
                                        style={{ gap: "20px" }}
                                    >
                                        <div>
                                            {/* STORY POINT SQUARES + TEXT */}
                                            {spTotal > 0 && (
                                                <div className="mt-3 d-flex align-items-start gap-3 flex-wrap">

                                                    {/* STÂNGA: pătrățele */}
                                                    <div className="d-flex align-items-center gap-2">
                                                        <div
                                                            className="sp-square sp-square--todo"
                                                            title={`To Do: ${spTodo} din ${spTotal} (story points)`}
                                                        >
                                                            {spTodo}
                                                        </div>

                                                        <div
                                                            className="sp-square sp-square--inprogress"
                                                            title={`În lucru: ${spInProgress} din ${spTotal} (story points)`}
                                                        >
                                                            {spInProgress}
                                                        </div>

                                                        <div
                                                            className="sp-square sp-square--done"
                                                            title={`Finalizate: ${spDone} din ${spTotal} (story points)`}
                                                        >
                                                            {spDone}
                                                        </div>
                                                    </div>

                                                    {/* DREAPTA: textele */}
                                                    <div className="small text-muted d-flex flex-column">
                                                        <span>
                                                            Task-uri estimate: <strong>{progressData.storyPoints.estimatedTasks}</strong>
                                                        </span>

                                                        <span>
                                                            Task-uri neestimate: <strong>{progressData.storyPoints.unestimatedTasks}</strong>
                                                        </span>
                                                    </div>

                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                )}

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
                                    {/* Sprint filter */}
                                    <Form.Select
                                        size="sm"
                                        value={sprintFilter}
                                        onChange={(e) => setSprintFilter(e.target.value)}
                                        style={{ width: 220 }}
                                    >
                                        {sprintOptions.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </Form.Select>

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
                                            Scăzută
                                        </button>
                                        <button
                                            className={`filter-chip ${priorityFilter === "medium" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("medium")}
                                        >
                                            Mediu
                                        </button>
                                        <button
                                            className={`filter-chip ${priorityFilter === "high" ? "filter-chip--active" : ""
                                                }`}
                                            onClick={() => setPriorityFilter("high")}
                                        >
                                            Ridicată
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* LISTA TASK-URI FILTRATE + SORTATE */}
                            <ListGroup variant="flush">
                                {sortedTasks.map((task) => (
                                    <ListGroup.Item
                                        key={task.id}
                                        className="py-3 task-card"
                                    >
                                        {/* ROW 1: Icon + Titlu + Status */}
                                        <div className="d-flex justify-content-between align-items-start mb-1">
                                            <div className="d-flex align-items-center gap-2">
                                                <FaRegStickyNote className="text-muted" />
                                                <Link
                                                    href={`/task/${task.id}?projectId=${projectId}`}
                                                    className="text-decoration-none text-dark"
                                                >
                                                    <span className="mb-0 fw-semibold">{task.title}</span>
                                                </Link>
                                            </div>

                                            <Badge
                                                pill
                                                bg={statusVariant(task.status)}
                                                className="text-capitalize"
                                            >
                                                {taskStatusLabel(task.status)}
                                            </Badge>
                                        </div>

                                        {/* Descriere */}
                                        {task.description && (
                                            <p className="text-muted small mb-2">{task.description}</p>
                                        )}

                                        {/* ROW 2: meta info cu iconițe */}
                                        <div className="d-flex flex-wrap align-items-center gap-3 small text-muted">
                                            {/* Prioritate */}
                                            <div className="d-flex align-items-center">
                                                {priorityIcon(task.priority)}
                                                <span className="me-1">Prioritate:</span>
                                                <span className="text-capitalize">{taskPriorityLabel(task.priority)}</span>
                                            </div>

                                            {/* Story points */}
                                            {task.storyPointEstimate !== null && (
                                                <div className="d-flex align-items-center">
                                                    <FaAsterisk className="me-1 text-warning" />
                                                    <span>{task.storyPointEstimate} SP</span>
                                                </div>
                                            )}

                                            {/* Responsabil */}
                                            <div className="d-flex align-items-center">
                                                <FaUser className="me-1" />
                                                <span>
                                                    {task.assignee
                                                        ? `${task.assignee.firstName} ${task.assignee.lastName}`
                                                        : "Neasignat"}
                                                </span>
                                            </div>

                                            {/* Deadline */}
                                            <div className="d-flex align-items-center">
                                                <FaCalendarAlt className="me-1" />
                                                <span>Deadline: {formatDate(task.dueDate)}</span>
                                            </div>

                                            {/* Sprint */}
                                            <div className="d-flex align-items-center">
                                                <FaClock className="me-1" />
                                                <span>Sprint: {task.sprint ? task.sprint.name : "Niciun sprint"}</span>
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

                {/* Modal creare sprint */}
                <Modal show={showSprintModal} onHide={() => setShowSprintModal(false)} centered>
                    <Modal.Header closeButton>
                        <Modal.Title>Creează sprint</Modal.Title>
                    </Modal.Header>

                    <Modal.Body>
                        {createSprintError && (
                            <Alert variant="danger" onClose={() => setCreateSprintError(null)} dismissible>
                                {createSprintError}
                            </Alert>
                        )}

                        <Form>
                            <Form.Group className="mb-3">
                                <Form.Label>Nume sprint</Form.Label>
                                <Form.Control
                                    value={sprintName}
                                    onChange={(e) => setSprintName(e.target.value)}
                                    placeholder="ex: Sprint 3"
                                />
                            </Form.Group>

                            <Form.Group className="mb-3">
                                <Form.Label>Descriere (opțional)</Form.Label>
                                <Form.Control
                                    as="textarea"
                                    rows={3}
                                    value={sprintDescription}
                                    onChange={(e) => setSprintDescription(e.target.value)}
                                    placeholder="Obiectivele sprintului..."
                                />
                            </Form.Group>

                            <Row className="g-2">
                                <Col md={6}>
                                    <Form.Group className="mb-2">
                                        <Form.Label>Data start</Form.Label>
                                        <Form.Control
                                            type="date"
                                            value={sprintStartDate}
                                            onChange={(e) => setSprintStartDate(e.target.value)}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-2">
                                        <Form.Label>Data final</Form.Label>
                                        <Form.Control
                                            type="date"
                                            value={sprintEndDate}
                                            onChange={(e) => setSprintEndDate(e.target.value)}
                                        />
                                    </Form.Group>
                                </Col>
                            </Row>
                        </Form>
                    </Modal.Body>

                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowSprintModal(false)} disabled={creatingSprint}>
                            Anulează
                        </Button>
                        <Button variant="primary" onClick={handleCreateSprint} disabled={creatingSprint}>
                            {creatingSprint ? "Se creează..." : "Creează"}
                        </Button>
                    </Modal.Footer>
                </Modal>
            </div>
        </div>
    );
}
