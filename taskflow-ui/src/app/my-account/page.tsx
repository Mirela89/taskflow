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
  <Container className="py-5">
    <Row className="justify-content-center">
      <Col md={8} lg={7}>
        {/* Titlu + buton editare */}
        <div className="d-flex justify-content-between align-items-start mb-4">
          <div>
            <h1 className="h3 mb-1">Contul meu</h1>
            <p className="text-muted mb-0">
              Vezi și modifică informațiile contului tău TaskFlow.
            </p>
          </div>

          <Button
            variant="outline-primary"
            size="sm"
            onClick={() => router.push("/my-account/edit")}
          >
            Editează profilul
          </Button>
        </div>

        {/* Card cu datele de profil */}
        <div className="account-card border-0 shadow-sm rounded-4 p-4 bg-white">
          <Formik initialValues={formData} onSubmit={() => {}}>
            <FormikForm>
              <BootstrapForm.Group className="mb-3" controlId="email">
                <BootstrapForm.Label className="fw-semibold small text-uppercase text-muted">
                  Email
                </BootstrapForm.Label>
                <Field
                  name="email"
                  type="email"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="firstName">
                <BootstrapForm.Label className="fw-semibold small text-uppercase text-muted">
                  Prenume
                </BootstrapForm.Label>
                <Field
                  name="firstName"
                  type="text"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="lastName">
                <BootstrapForm.Label className="fw-semibold small text-uppercase text-muted">
                  Nume
                </BootstrapForm.Label>
                <Field
                  name="lastName"
                  type="text"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              <BootstrapForm.Group className="mb-3" controlId="role">
                <BootstrapForm.Label className="fw-semibold small text-uppercase text-muted">
                  Rol
                </BootstrapForm.Label>
                <Field
                  name="accRole"
                  type="text"
                  className="form-control"
                  disabled
                />
              </BootstrapForm.Group>

              {/* Parola – placeholder + link schimbare */}
              <BootstrapForm.Group className="mb-0" controlId="password">
                <BootstrapForm.Label className="fw-semibold small text-uppercase text-muted">
                  Parolă
                </BootstrapForm.Label>
                <Field
                  name="passwordPlaceholder"
                  type="password"
                  className="form-control"
                  disabled
                />

                <div className="d-flex flex-wrap justify-content-between align-items-center mt-1">
                  <small className="text-muted">
                    Parola nu este afișată din motive de securitate.
                  </small>

                  <button
                    type="button"
                    className="btn btn-link p-0 ms-1 account-link"
                    onClick={() => router.push("/change-password")}
                  >
                    Schimbă parola
                  </button>
                </div>
              </BootstrapForm.Group>
            </FormikForm>
          </Formik>
        </div>
      </Col>
    </Row>
  </Container>
);

};

export default AccountPage;