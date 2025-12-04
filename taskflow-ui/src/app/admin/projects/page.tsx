"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { useUser } from "@/contexts/UserContext";

import {
    Container,
    Row,
    Col,
    Spinner,
    Alert,
    Card,
    Badge,
    Form,
    Button,
    Pagination,
} from "react-bootstrap";

type AdminProject = {
    id: number;
    name?: string;
    title?: string;
    description?: string;
    status?: string;
    createdAt?: string;
    updatedAt?: string;
    creatorEmail?: string | null;
};

type ProjectsResponse = {
    projects: AdminProject[];
    pagination: {
        totalProjects: number;
        totalPages: number;
        currentPage: number;
        pageSize: number;
    };
};

const PAGE_SIZE = 16;

export default function AdminProjectsPage() {
    const { user, loading: userLoading } = useUser();
    const router = useRouter();

    const [projects, setProjects] = useState<AdminProject[]>([]);
    const [totalProjects, setTotalProjects] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [creatorEmailFilter, setCreatorEmailFilter] = useState("");
    const [appliedCreatorEmail, setAppliedCreatorEmail] = useState<string | undefined>(undefined);

    //doar admin are voie aici
    useEffect(() => {
        if (userLoading) return;

        if (!user) {
            router.replace("/login");
            return;
        }

        if (user.role !== "admin") {
            router.replace("/");
            return;
        }
    }, [user, userLoading, router]);

    const fetchProjects = useCallback(
        async (pageToLoad: number, creatorEmail?: string) => {
            if (!user || user.role !== "admin") return;

            setLoading(true);
            setError(null);

            try {
                const res = await axios.get<ProjectsResponse>("/admin/all-projects", {
                    params: {
                        page: pageToLoad,
                        limit: PAGE_SIZE,
                        creatorEmail: creatorEmail || undefined,
                    },
                });

                setProjects(res.data.projects);
                setTotalProjects(res.data.pagination.totalProjects);
                setTotalPages(res.data.pagination.totalPages || 1);
                setPage(res.data.pagination.currentPage);
            } catch (err: any) {
                const msg =
                    err?.response?.data?.error ||
                    "A apărut o eroare la încărcarea proiectelor.";
                setError(msg);
            } finally {
                setLoading(false);
            }
        },
        [user]
    );

    // prima încărcare + reîncărcare la schimbarea filtrului aplicat / paginii
    useEffect(() => {
        if (!user || user.role !== "admin") return;
        fetchProjects(page, appliedCreatorEmail);
    }, [user, fetchProjects, page, appliedCreatorEmail]);

    // dacă încă se încarcă userul / redirectăm
    if (userLoading || !user || user.role !== "admin") {
        return (
            <Container className="py-5 text-center">
                <Spinner animation="border" role="status" />
            </Container>
        );
    }

    const handleApplyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        setAppliedCreatorEmail(
            creatorEmailFilter.trim() !== "" ? creatorEmailFilter.trim() : undefined
        );
    };

    const handleClearFilter = () => {
        setCreatorEmailFilter("");
        setAppliedCreatorEmail(undefined);
        setPage(1);
    };

    const handlePageChange = (newPage: number) => {
        if (newPage < 1 || newPage > totalPages || newPage === page) return;
        setPage(newPage);
    };

    const formatDate = (value?: string) => {
        if (!value) return "–";
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return "–";
        return d.toLocaleString();
    };

    const getProjectTitle = (p: AdminProject) =>
        p.title || p.name || `Proiect #${p.id}`;

    return (
        <Container className="py-4 admin-projects-page">
            <Button
                variant="link"
                className="px-0 mb-3 text-decoration-none"
                onClick={() => router.back()}
            >
                &larr; Înapoi
            </Button>

            {/* Header + sumar */}
            <Row className="mb-4">
                <Col>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                        <div>
                            <h2 className="mb-1">Administrare proiecte</h2>
                            <p className="text-muted mb-0">
                                Vizualizează și filtrează toate proiectele create în platformă.
                            </p>
                        </div>

                        <div className="text-end">
                            <div className="small text-muted">Total proiecte</div>
                            <div className="h4 mb-0">{totalProjects}</div>
                        </div>
                    </div>
                </Col>
            </Row>

            {/* Filtru după creatorEmail */}
            <Row className="mb-3">
                <Col>
                    <Card className="shadow-sm border-0">
                        <Card.Body>
                            <Form
                                className="d-flex flex-wrap gap-2 align-items-end"
                                onSubmit={handleApplyFilter}
                            >
                                <Form.Group className="me-2 flex-grow-1" controlId="creatorEmailFilter">
                                    <Form.Label className="mb-1">Filtrează după emailul creatorului</Form.Label>
                                    <Form.Control
                                        type="email"
                                        placeholder="ex: user@domeniu.com"
                                        value={creatorEmailFilter}
                                        onChange={(e) => setCreatorEmailFilter(e.target.value)}
                                    />
                                </Form.Group>

                                <div className="d-flex flex-wrap gap-2">
                                    <Button type="submit" variant="primary">
                                        Aplică filtru
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline-secondary"
                                        onClick={handleClearFilter}
                                        disabled={!appliedCreatorEmail && creatorEmailFilter === ""}
                                    >
                                        Resetează
                                    </Button>
                                </div>
                            </Form>

                            {appliedCreatorEmail && (
                                <div className="mt-2 small text-muted">
                                    Filtru activ: creatorEmail = <strong>{appliedCreatorEmail}</strong>
                                </div>
                            )}
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Erori globale */}
            {error && (
                <Row className="mb-3">
                    <Col>
                        <Alert
                            variant="danger"
                            dismissible
                            onClose={() => setError(null)}
                        >
                            {error}
                        </Alert>
                    </Col>
                </Row>
            )}

            {/* Lista de proiecte */}
            {loading ? (
                <Row>
                    <Col className="text-center py-5">
                        <Spinner animation="border" role="status" />
                    </Col>
                </Row>
            ) : projects.length === 0 ? (
                <Row>
                    <Col>
                        <Card className="shadow-sm border-0">
                            <Card.Body className="py-5 text-center">
                                <h5 className="mb-2">Nu există proiecte de afișat.</h5>
                                <p className="text-muted mb-0">
                                    Încearcă să schimbi filtrul sau revino mai târziu.
                                </p>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            ) : (
                <>
                    <Row xs={1} md={2} xl={3} className="g-3">
                        {projects.map((p) => (
                            <Col key={p.id}>
                                <Card className="h-100 shadow-sm border-0 admin-project-card">
                                    <Card.Body className="d-flex flex-column">
                                        <div className="d-flex justify-content-between align-items-start mb-2">
                                            <Card.Title className="h5 mb-0">
                                                {getProjectTitle(p)}
                                            </Card.Title>
                                            {p.status && (
                                                <Badge bg="secondary" className="ms-2 text-capitalize">
                                                    {p.status}
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="mb-2 small text-muted">
                                            <div>
                                                <strong>Creator:</strong>{" "}
                                                {p.creatorEmail ?? <span className="fst-italic">necunoscut</span>}
                                            </div>
                                            <div>
                                                <strong>Creat la:</strong> {formatDate(p.createdAt)}
                                            </div>
                                            {p.updatedAt && (
                                                <div>
                                                    <strong>Ultima modificare:</strong>{" "}
                                                    {formatDate(p.updatedAt)}
                                                </div>
                                            )}
                                        </div>

                                        {p.description && (
                                            <Card.Text className="flex-grow-1 mb-3">
                                                {p.description.length > 180
                                                    ? p.description.slice(0, 180) + "..."
                                                    : p.description}
                                            </Card.Text>
                                        )}

                                        {!p.description && (
                                            <Card.Text className="flex-grow-1 mb-3 text-muted small fst-italic">
                                                Acest proiect nu are o descriere setată.
                                            </Card.Text>
                                        )}

                                    </Card.Body>
                                </Card>
                            </Col>
                        ))}
                    </Row>

                    {/* Paginare */}
                    {totalPages > 1 && (
                        <Row className="mt-4">
                            <Col className="d-flex justify-content-center">
                                <Pagination>
                                    <Pagination.Prev
                                        onClick={() => handlePageChange(page - 1)}
                                        disabled={page <= 1}
                                    />
                                    {Array.from({ length: totalPages }).map((_, idx) => {
                                        const pageno = idx + 1;
                                        return (
                                            <Pagination.Item
                                                key={pageno}
                                                active={pageno === page}
                                                onClick={() => handlePageChange(pageno)}
                                            >
                                                {pageno}
                                            </Pagination.Item>
                                        );
                                    })}
                                    <Pagination.Next
                                        onClick={() => handlePageChange(page + 1)}
                                        disabled={page >= totalPages}
                                    />
                                </Pagination>
                            </Col>
                        </Row>
                    )}
                </>
            )}
        </Container>
    );
}