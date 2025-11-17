"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { Formik, Form as FormikForm, Field } from "formik";
import Link from "next/link";
import {
  Container,
  Row,
  Col,
  Spinner,
  ButtonGroup,
  Button,
  Form as BootstrapForm,
  Alert,
} from "react-bootstrap";
import { useUser } from "@/contexts/UserContext";
import { toast } from "react-toastify";

interface UserData {
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

interface FormData {
  email: string;
  firstName: string;
  lastName: string;
  accRole: string;
  passwordPlaceholder: string; // câmp doar pentru afișare
}

const AccountPage: NextPage = () => {
  const [userProfileData, setUserProfileData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: userLoading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      setTimeout(() => {
        toast.info("Trebuie să vă autentificați pentru a continua.");
        router.replace("/login");
      }, 1000);
    }

    // const fetchUser = async () => {
    //   try {
    //     const apiResponse = await axios.get<{ user: UserData }>("/user/user-public-data");
    //     setUserProfileData(apiResponse.data.user);
    //     // eslint-disable-next-line @typescript-eslint/no-explicit-any
    //   } catch (err: any) {
    //     setError(
    //       err.response?.data?.error || "Eroare preluare date utilizator."
    //     );
    //   } finally {
    //     setLoading(false);
    //   }
    // };

    const fetchUser = async () => {
      try {
        const [publicRes, lightRes] = await Promise.all([
          axios.get<{ user: { email: string; firstName: string; lastName: string } }>(
            "/user/user-public-data"
          ),
          axios.get<{ firstName: string; role: string }>("/user/light-profile-data"),
        ]);

        const publicUser = publicRes.data.user;
        const lightData = lightRes.data;

        setUserProfileData({
          email: publicUser.email,
          firstName: publicUser.firstName,
          lastName: publicUser.lastName,
          role: lightData.role, 
        });
      } catch (err: any) {
        setError(err.response?.data?.error || "Eroare preluare date utilizator.");
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [router, user, userLoading]);

  if (loading) {
    return (
      <Container className="text-center py-4">
        <p>Se încarcă datele contului…</p>
        <Spinner
          animation="border"
          role="status"
          style={{ width: "2rem", height: "2rem" }}
        >
          <span className="visually-hidden">Se încarcă...</span>
        </Spinner>
      </Container>
    );
  }

  if (!user) {
    return (
      <Container className="text-center py-5">
        <Alert variant="danger">Trebuie să fiți autentificat.</Alert>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="py-4">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  if (!userProfileData) {
    return null;
  }

  const formData: FormData = {
    email: userProfileData.email,
    firstName: userProfileData.firstName,
    lastName: userProfileData.lastName,
    accRole:
    userProfileData.role === "user"
      ? "user"
      : userProfileData.role === "manager"
      ? "manager"
      : userProfileData.role === "admin"
      ? "admin"
      : userProfileData.role, // fallback, dacă mai adaug roluri
    passwordPlaceholder: "********", // nu afișăm parola reală
  };


  return (
    <Container className="py-4">
      <Row>
        {/* <Col md={3}>
          <ButtonGroup vertical className="w-100">
            {userProfileData.type === "seller" && (
              <>
                <Button
                  variant="outline-primary"
                  className="border-bottom-0"
                  onClick={() => router.push("/myaccount/photos")}
                >
                  Fotografiile mele
                </Button>
                <Button
                  variant="outline-primary"
                  className="border-bottom-0"
                  onClick={() => router.push(`/user/${userProfileData.firstName}`)}
                >
                  Vezi profil public
                </Button>
              </>
            )}

            {userProfileData.type === "owner" && (
              <Button
                variant="outline-primary"
                className="border-bottom-0"
                onClick={() => router.push("/owner")}
              >
                Retragere fonduri platformă
              </Button>
            )}

            {userProfileData.role === "admin" && (
              <Button
                variant="outline-primary"
                className="border-bottom-0"
                onClick={() => router.push("/admin")}
              >
                Admin platformă
              </Button>
            )}

          </ButtonGroup>
        </Col> */}

        <Col md={9}>
          <h2 className="mb-4">Contul meu</h2>

          <Formik initialValues={formData} onSubmit={() => {}}>
            <FormikForm>
              <BootstrapForm.Group className="mb-3" controlId="email">
                <BootstrapForm.Label>Email</BootstrapForm.Label>
                <Field
                  name="email"
                  type="email"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="firstName">
                <BootstrapForm.Label>Prenume</BootstrapForm.Label>
                <Field
                  name="firstName"
                  type="text"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="lastName">
                <BootstrapForm.Label>Nume</BootstrapForm.Label>
                <Field
                  name="lastName"
                  type="text"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>
              
              <BootstrapForm.Group className="mb-3" controlId="role">
                <BootstrapForm.Label>Rol</BootstrapForm.Label>
                <Field
                name="accRole"
                type="text"
                className="form-control"
                disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="password">
                <BootstrapForm.Label>Parolă</BootstrapForm.Label>
                <Field
                  name="passwordPlaceholder"
                  type="password"
                  className="form-control"
                  disabled
                />
                <small className="text-muted">
                  Parola nu este afișată din motive de securitate.  
                </small>
                <Link
                  href="/change-password"
                  style={{
                    color: "#0d6efd",
                    textDecoration: "underline",
                    cursor: "pointer",
                    fontSize: "0.9rem",
                    fontWeight: 500
                  }}
                  >
                    Schimbă parola
                  </Link>
              </BootstrapForm.Group>


            </FormikForm>
          </Formik>
        </Col>
      </Row>
    </Container>
  );
};

export default AccountPage;