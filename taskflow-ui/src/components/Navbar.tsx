"use client";

import {
  Navbar,
  Nav,
  Container,
  NavDropdown,
  Placeholder,
} from "react-bootstrap";
import { useRouter } from "next/navigation";
import { useUser } from "@/contexts/UserContext";
import { useSessionChecker } from "@/hooks/useSessionChecker";
import Image from "next/image";
import NotificationsDropdown from "@/components/NotificationsDropdown";

export default function AppNavbar() {
  const router = useRouter();

  const { user, loading } = useUser();

  useSessionChecker();

  return (
    <>
      <Navbar bg="light" expand="lg">
        <Container>
          <Navbar.Brand className="" onClick={() => router.push("/")} style={{ cursor: "pointer" }}>
            <Image src={"/logo.png"} alt="" width={30} height={24} className="d-inline-block align-text-top mx-2" />
            TaskFlow
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-navbar" />
          <Navbar.Collapse id="main-navbar">
            {user && (
              <Nav className="me-auto">
                <Nav.Link onClick={() => router.push("/my-projects")}>
                  Proiecte
                </Nav.Link>

                <Nav.Link onClick={() => router.push("/my-tasks")}>
                  Task-urile mele
                </Nav.Link>

                {user?.role === "admin" && (
                  <Nav.Link onClick={() => router.push("/admin")}>
                    Admin Panel
                  </Nav.Link>
                )}
              </Nav>
            )}

            <Nav className="ms-auto align-items-center">
              {loading && (
                <>
                  <Placeholder as={Nav.Link} animation="glow" className="me-2">
                    <Placeholder xs={4} />
                  </Placeholder>
                  <Placeholder as={Nav.Link} animation="glow">
                    <Placeholder xs={4} />
                  </Placeholder>
                </>
              )}

              {!loading && !user && (
                <>
                  <Nav.Link onClick={() => router.push("/login")}>
                    Conectare
                  </Nav.Link>
                  <Nav.Link onClick={() => router.push("/register")}>
                    Înregistrare
                  </Nav.Link>
                </>
              )}

              {!loading && user && (
                <>
                  <NotificationsDropdown />
                  <NavDropdown title={`Salut, ${user.firstName}`} align="end">
                    <NavDropdown.Item onClick={() => router.push("/my-account")}>
                      Contul meu
                    </NavDropdown.Item>
                    <NavDropdown.Divider />
                    <NavDropdown.Item onClick={() => router.push("/logout")}>
                      Deconectare
                    </NavDropdown.Item>
                  </NavDropdown>
                </>
              )}
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </>
  );
}