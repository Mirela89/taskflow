"use client";

import type { NextPage } from "next";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Container, Row, Col, Card, Button, Spinner, Alert } from "react-bootstrap";
import { useUser } from "@/contexts/UserContext";

const AdminPage: NextPage = () => {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (userLoading) return;

    // nu e logat → trimite la login
    if (!user) {
      router.replace("/login");
      return;
    }

    // este logat dar NU este admin → trimite la home-ul normal
    if (user.role !== "admin") {
      router.replace("/my-projects");
      return;
    }
  }, [user, userLoading, router]);

  // cât timp se încarcă user-ul sau facem redirect, afișăm un spinner
  if (userLoading || !user || user.role !== "admin") {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
      </Container>
    );
  }

  // aici știm sigur că este ADMIN
  return (
    <Container className="py-4">
      <Row className="mb-4">
        <Col>
          <h2>Panou administrator</h2>
          <p className="text-muted mb-0">
            Salut, <strong>{user.firstName}</strong>! De aici poți gestiona utilizatorii și activitatea din aplicație.
          </p>
        </Col>
      </Row>

      <Row className="g-3">
        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>Gestionare utilizatori</Card.Title>
              <Card.Text>
                Vezi lista de utilizatori, dezactivează sau șterge conturi problemă.
              </Card.Text>
              {/* deocamdată doar un placeholder; poți crea ulterior /admin/users */}
              <Button
                variant="primary"
                onClick={() => router.push("/admin/users")}
              >
                Deschide lista de utilizatori
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>Gestionare proiecte</Card.Title>
              <Card.Text>
                Vezi numărul total de proiecte și gestionează-le pe toate.
              </Card.Text>
              <Button
                variant="primary"
                onClick={() => router.push("/admin/projects")}
              >
                Deschide lista de proiecte
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>Setări aplicație (Placeholder)</Card.Title>
              <Card.Text>
                Zonă pentru setări globale ale platformei sau configurări avansate.
              </Card.Text>
              <Button
                variant="outline-secondary"
                disabled
              >
                În curând
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminPage;