"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import { useRouter } from "next/navigation";
import { useUser } from "@/contexts/UserContext";
import axios from "@/lib/axios";
import {
    Container,
    Row,
    Col,
    Form,
    Button,
    Alert,
    Spinner,
    Card,
} from "react-bootstrap";
import { toast } from "react-toastify";

const AdminUsersPage: NextPage = () => {
    const { user, loading: userLoading } = useUser();
    const router = useRouter();

    // ID-ul de utilizator pe care vrem să-l administrăm
    const [userIdInput, setUserIdInput] = useState<string>("");

    // state pentru erori / loading locale
    const [actionError, setActionError] = useState<string | null>(null);
    const [deactivateLoading, setDeactivateLoading] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);

    // Protecție: doar admin-ul are voie pe pagina asta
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

    // Dacă încă se încarcă user-ul sau urmează redirect, afișăm loader
    if (userLoading || !user || user.role !== "admin") {
        return (
            <Container className="py-5 text-center">
                <Spinner animation="border" role="status" />
            </Container>
        );
    }

    const parseUserId = (): number | null => {
        const num = Number(userIdInput);
        if (!num || num <= 0 || !Number.isInteger(num)) {
            setActionError("Te rog introdu un ID de utilizator valid (număr întreg pozitiv).");
            return null;
        }
        return num;
    };

    const handleDeactivate = async () => {
        setActionError(null);
        const userId = parseUserId();
        if (!userId) return;

        try {
            setDeactivateLoading(true);

            await axios.patch(`/admin/user/${userId}/deactivate`);

            toast.success("Utilizatorul a fost dezactivat.");
        } catch (err: any) {
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la dezactivarea utilizatorului.";
            setActionError(msg);
        } finally {
            setDeactivateLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionError(null);
        const userId = parseUserId();
        if (!userId) return;

        // mică confirmare de siguranță
        const confirmDelete = window.confirm(
            `Ești sigur că vrei să ștergi definitiv utilizatorul cu ID ${userId}?`
        );
        if (!confirmDelete) return;

        try {
            setDeleteLoading(true);

            await axios.delete(`/admin/user/${userId}/delete`);

            toast.success("Utilizatorul a fost șters.");
            setUserIdInput("");
        } catch (err: any) {
            console.log(err.response?.status, err.response?.data);
            const msg =
                err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                "A apărut o eroare la ștergerea utilizatorului.";
            setActionError(msg);
        } finally {
            setDeleteLoading(false);
        }
    };

    return (
        <Container className="py-4">
            <Button
                variant="link"
                className="px-0 mb-3 text-decoration-none"
                onClick={() => router.back()}
            >
                &larr; Înapoi
            </Button>
            <Row className="mb-3">
                <Col>
                    <h2>Administrare utilizatori</h2>
                    <p className="text-muted mb-0">
                        De aici poți <strong>dezactiva</strong> sau <strong>șterge</strong> utilizatori după ID.
                    </p>
                </Col>
            </Row>

            <Row>
                <Col md={6}>
                    <Card>
                        <Card.Body>
                            <Card.Title>Acțiuni rapide asupra unui utilizator</Card.Title>
                            <Card.Text>
                                Introdu ID-ul unui utilizator și aplică una dintre acțiunile de mai jos.
                            </Card.Text>

                            {actionError && (
                                <Alert
                                    variant="danger"
                                    onClose={() => setActionError(null)}
                                    dismissible
                                >
                                    {actionError}
                                </Alert>
                            )}

                            <Form.Group className="mb-3" controlId="userIdInput">
                                <Form.Label>ID utilizator</Form.Label>
                                <Form.Control
                                    type="number"
                                    min={1}
                                    value={userIdInput}
                                    onChange={(e) => setUserIdInput(e.target.value)}
                                    placeholder="Ex: 5"
                                />
                            </Form.Group>

                            <div className="d-flex gap-2">
                                <Button
                                    variant="warning"
                                    onClick={handleDeactivate}
                                    disabled={deactivateLoading || deleteLoading}
                                >
                                    {deactivateLoading ? "Se dezactivează..." : "Dezactivează utilizator"}
                                </Button>

                                <Button
                                    variant="danger"
                                    onClick={handleDelete}
                                    disabled={deleteLoading || deactivateLoading}
                                >
                                    {deleteLoading ? "Se șterge..." : "Șterge utilizator"}
                                </Button>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    );
};

export default AdminUsersPage;