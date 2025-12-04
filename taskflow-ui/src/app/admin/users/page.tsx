"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/contexts/UserContext";
import axios from "@/lib/axios";
import {
    Container,
    Row,
    Col,
    Spinner,
    Alert,
    ListGroup,
    Button,
    Badge,
    Card,
    Form,
} from "react-bootstrap";
import { toast } from "react-toastify";

type UserRole = "admin" | "manager" | "user";

interface AdminListUser {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    userRole: UserRole;
    isActive: boolean;
    isConfirmed?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export default function AdminUsersPage() {
    const { user, loading: userLoading } = useUser();
    const router = useRouter();

    const [users, setUsers] = useState<AdminListUser[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [actionError, setActionError] = useState<string | null>(null);
    const [actionLoadingEmail, setActionLoadingEmail] = useState<string | null>(null);
    const [actionType, setActionType] = useState<"activate" | "deactivate" | "delete" | null>(null);

    const [roleChangeLoadingEmail, setRoleChangeLoadingEmail] = useState<string | null>(null);
    const [roleChangeError, setRoleChangeError] = useState<string | null>(null);

    // Protecție: doar admin are voie aici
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

    // Fetch users din backend
    useEffect(() => {
        if (!user || user.role !== "admin") return;

        const fetchUsers = async () => {
            try {
                setLoadingUsers(true);
                const res = await axios.get<{ users: AdminListUser[] }>("/admin/users");
                setUsers(res.data.users);
            } catch (err: any) {
                const msg =
                    err.response?.data?.error ||
                    "A apărut o eroare la preluarea listei de utilizatori.";
                setError(msg);
            } finally {
                setLoadingUsers(false);
            }
        };

        fetchUsers();
    }, [user]);

    // Grupare utilizatori după prima literă a prenumelui
    const groupedUsers = useMemo(() => {
        const groups: Record<string, AdminListUser[]> = {};

        users.forEach((u) => {
            const firstLetter = u.firstName?.[0]?.toUpperCase() ?? "#";
            const key = /[A-ZĂÂÎȘȚ]/i.test(firstLetter) ? firstLetter : "#";

            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(u);
        });

        // sortăm utilizatorii în interiorul fiecărei grupe
        Object.keys(groups).forEach((letter) => {
            groups[letter].sort((a, b) => {
                const nameA = `${a.firstName} ${a.lastName}`.toLowerCase();
                const nameB = `${b.firstName} ${b.lastName}`.toLowerCase();
                return nameA.localeCompare(nameB);
            });
        });

        return groups;
    }, [users]);

    // literele în ordine alfabetică
    const sortedLetters = useMemo(() => {
        return Object.keys(groupedUsers).sort((a, b) => {
            if (a === "#") return 1;
            if (b === "#") return -1;
            return a.localeCompare(b);
        });
    }, [groupedUsers]);

    // Loader global
    if (userLoading || !user || user.role !== "admin") {
        return (
            <Container className="py-5 text-center">
                <Spinner animation="border" role="status" />
            </Container>
        );
    }

    const handleActivate = async (email: string) => {
        setActionError(null);
        setActionLoadingEmail(email);
        setActionType("activate");

        try {
            await axios.patch("/admin/activate-user", {
                targetEmail: email,
            });

            toast.success(`Utilizatorul ${email} a fost activat.`);

            // actualizăm local lista
            setUsers(prev =>
                prev.map(u =>
                    u.email === email ? { ...u, isActive: true } : u
                )
            );
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la activarea utilizatorului.";
            setActionError(msg);
        } finally {
            setActionLoadingEmail(null);
            setActionType(null);
        }
    };

    const handleDeactivate = async (email: string) => {
        setActionError(null);
        setActionLoadingEmail(email);
        setActionType("deactivate");

        try {
            await axios.patch("/admin/deactivate-user", {
                targetEmail: email,
            });

            toast.success(`Utilizatorul ${email} a fost dezactivat.`);

            setUsers((prev) =>
                prev.map((u) =>
                    u.email === email ? { ...u, isActive: false } : u
                )
            );
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la dezactivarea utilizatorului.";
            setActionError(msg);
        } finally {
            setActionLoadingEmail(null);
            setActionType(null);
        }
    };

    const handleDelete = async (email: string) => {
        setActionError(null);

        const confirmDelete = window.confirm(
            `Sigur vrei să ștergi definitiv utilizatorul ${email}?`
        );
        if (!confirmDelete) return;

        setActionLoadingEmail(email);
        setActionType("delete");

        try {
            await axios.delete("/admin/delete-user", {
                data: { targetEmail: email },
            });

            toast.success(`Utilizatorul ${email} a fost șters.`);

            setUsers((prev) => prev.filter((u) => u.email !== email));
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la ștergerea utilizatorului.";
            setActionError(msg);
        } finally {
            setActionLoadingEmail(null);
            setActionType(null);
        }
    };

    const formatRole = (role: AdminListUser["userRole"]) => {
        if (role === "admin") return "Admin";
        if (role === "manager") return "Manager";
        return "User";
    };

    const handleChangeRole = async (email: string, newRole: UserRole) => {
        setRoleChangeError(null);
        setRoleChangeLoadingEmail(email);

        try {
            await axios.patch("/admin/userRole", {
                targetEmail: email,
                newRole,
            });

            setUsers((prev) =>
                prev.map((u) =>
                    u.email === email ? { ...u, userRole: newRole } : u
                )
            );
            toast.success(`Rolul utilizatorului ${email} a fost schimbat în ${formatRole(newRole)}.`);
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la schimbarea rolului.";
            setRoleChangeError(msg);
        } finally {
            setRoleChangeLoadingEmail(null);
        }
    };

    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.isActive).length;
    const inactiveUsers = totalUsers - activeUsers;

    const getInitials = (firstName: string, lastName: string) => {
        const f = firstName?.[0] ?? "";
        const l = lastName?.[0] ?? "";
        return (f + l).toUpperCase();
    };

    const currentUserEmail = user?.email;

    return (
        <Container className="py-4 admin-users-page">
            <Button
                variant="link"
                className="px-0 mb-3 text-decoration-none"
                onClick={() => router.back()}
            >
                &larr; Înapoi
            </Button>

            {/* Header + statistici */}
            <Row className="mb-4">
                <Col>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                        <div>
                            <h2 className="mb-1">Administrare utilizatori</h2>
                            <p className="text-muted mb-0">
                                Gestionează ușor rolurile, statusul și conturile utilizatorilor din platformă.
                            </p>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            <Badge bg="primary" className="admin-stat-badge">
                                Total: {totalUsers}
                            </Badge>
                            <Badge bg="success" className="admin-stat-badge">
                                Activi: {activeUsers}
                            </Badge>
                            <Badge bg="secondary" className="admin-stat-badge">
                                Inactivi: {inactiveUsers}
                            </Badge>
                        </div>
                    </div>
                </Col>
            </Row>

            {error && (
                <Row className="mb-3">
                    <Col>
                        <Alert variant="danger" onClose={() => setError(null)} dismissible>
                            {error}
                        </Alert>
                    </Col>
                </Row>
            )}

            {actionError && (
                <Row className="mb-3">
                    <Col>
                        <Alert
                            variant="warning"
                            onClose={() => setActionError(null)}
                            dismissible
                        >
                            {actionError}
                        </Alert>
                    </Col>
                </Row>
            )}

            {roleChangeError && (
                <Row className="mb-3">
                    <Col>
                        <Alert
                            variant="warning"
                            onClose={() => setRoleChangeError(null)}
                            dismissible
                        >
                            {roleChangeError}
                        </Alert>
                    </Col>
                </Row>
            )}

            {loadingUsers ? (
                <Row>
                    <Col className="text-center py-5">
                        <Spinner animation="border" role="status" />
                    </Col>
                </Row>
            ) : users.length === 0 ? (
                <Row>
                    <Col>
                        <Card className="shadow-sm">
                            <Card.Body className="text-center py-5">
                                <h5 className="mb-2">Nu există utilizatori în sistem.</h5>
                                <p className="text-muted mb-0">
                                    În momentul în care utilizatorii se vor înregistra, vor apărea aici.
                                </p>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            ) : (
                <Row>
                    <Col>
                        {sortedLetters.map((letter) => (
                            <Card className="mb-3 shadow-sm border-0 admin-letter-card" key={letter}>
                                <Card.Header className="admin-letter-header d-flex justify-content-between align-items-center">
                                    <div className="d-flex align-items-center gap-2">
                                        <span className="admin-letter-circle">
                                            {letter === "#" ? "?" : letter}
                                        </span>
                                        <strong>
                                            {letter === "#" ? "Altele" : `Litera „${letter}”`}
                                        </strong>
                                    </div>
                                    <Badge bg="light" text="dark">
                                        {groupedUsers[letter].length} utilizator
                                        {groupedUsers[letter].length > 1 ? "i" : ""}
                                    </Badge>
                                </Card.Header>

                                <ListGroup variant="flush">
                                    {groupedUsers[letter].map((u) => {
                                        const isLoadingThis = actionLoadingEmail === u.email;
                                        const isCurrentAdmin = u.email === currentUserEmail;

                                        return (
                                            <ListGroup.Item
                                                key={u.id}
                                                className="d-flex justify-content-between align-items-start flex-wrap admin-user-item"
                                            >
                                                {/* STÂNGA: Avatar + info */}
                                                <div className="d-flex align-items-start flex-grow-1">
                                                    <div className="admin-user-avatar rounded-circle d-flex align-items-center justify-content-center me-3">
                                                        <span>{getInitials(u.firstName, u.lastName)}</span>
                                                    </div>

                                                    <div className="d-flex flex-column">
                                                        <span className="admin-user-name">
                                                            {u.firstName} {u.lastName}
                                                        </span>
                                                        <span className="text-muted small">{u.email}</span>

                                                        <div className="mt-2 d-flex flex-wrap gap-2">
                                                            <Badge bg="secondary">Rol: {formatRole(u.userRole)}</Badge>
                                                            <Badge bg={u.isActive ? "success" : "danger"}>
                                                                {u.isActive ? "Activ" : "Dezactivat"}
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                </div>


                                                {/* DREAPTA: Schimbă rol + butoane */}
                                                {!isCurrentAdmin && (
                                                    <div className="d-flex flex-column align-items-end gap-2 mt-3 mt-md-0 admin-right-panel">
                                                        <div className="admin-role-select-wrapper w-100">
                                                            <Form.Select
                                                                size="sm"
                                                                value={u.userRole}
                                                                disabled={roleChangeLoadingEmail === u.email}
                                                                onChange={(e) =>
                                                                    handleChangeRole(u.email, e.target.value as UserRole)
                                                                }
                                                            >
                                                                <option value="user">User</option>
                                                                <option value="manager">Manager</option>
                                                                <option value="admin">Admin</option>
                                                            </Form.Select>
                                                        </div>

                                                        <div className="d-flex gap-2">
                                                            <Button
                                                                variant={u.isActive ? "warning" : "success"}
                                                                size="sm"
                                                                disabled={isLoadingThis}
                                                                onClick={() => {
                                                                    if (u.isActive) {
                                                                        handleDeactivate(u.email);
                                                                    } else {
                                                                        handleActivate(u.email);
                                                                    }
                                                                }}
                                                            >
                                                                {isLoadingThis
                                                                    ? (actionType === "deactivate" ? "Se dezactivează..." : "Se activează...")
                                                                    : u.isActive
                                                                        ? "Dezactivează"
                                                                        : "Activează"}
                                                            </Button>

                                                            <Button
                                                                variant="outline-danger"
                                                                size="sm"
                                                                disabled={isLoadingThis}
                                                                onClick={() => handleDelete(u.email)}
                                                            >
                                                                {isLoadingThis && actionType === "delete"
                                                                    ? "Se șterge..."
                                                                    : "Șterge"}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </ListGroup.Item>
                                        );
                                    })}
                                </ListGroup>
                            </Card>
                        ))}
                    </Col>
                </Row>
            )}
        </Container>
    );
}