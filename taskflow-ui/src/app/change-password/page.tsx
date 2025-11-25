"use client";

import { useRouter } from "next/navigation";
import { useUser } from "@/contexts/UserContext";
import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import type { NextPage } from "next";
import {
  Container,
  Row,
  Col,
  Form as BootstrapForm,
  Button,
  Spinner,
  Alert,
} from "react-bootstrap";
import { Formik, Form as FormikForm, Field, ErrorMessage } from "formik";
import * as Yup from "yup";
import { toast } from "react-toastify";

interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

const validationSchema = Yup.object().shape({
  currentPassword: Yup.string().required("Parola curentă este obligatorie."),
  newPassword: Yup.string()
    .required("Parola nouă este obligatorie.")
    .min(8, "Parola trebuie să aibă cel puțin 8 caractere.")
    .matches(/[A-Z]/, "Parola trebuie să conțină cel puțin o literă mare.")
    .matches(/[a-z]/, "Parola trebuie să conțină cel puțin o literă mică.")
    .matches(/[0-9]/, "Parola trebuie să conțină cel puțin o cifră.")
    .matches(/[^A-Za-z0-9]/, "Parola trebuie să conțină cel puțin un simbol."),
  confirmNewPassword: Yup.string()
    .oneOf([Yup.ref("newPassword")], "Parolele nu coincid.")
    .required("Confirmarea parolei este obligatorie."),
});

const ChangePasswordPage: NextPage = () => {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      // dacă nu e logat, îl trimitem la login
      router.replace("/login");
      toast.info("Trebuie să vă autentificați pentru a continua.");
    }
  }, [user, userLoading, router]);

  if (userLoading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
      </Container>
    );
  }

  if (!user) {
    // cât timp se face redirect-ul
    return null;
  }

  const initialValues: ChangePasswordForm = {
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  };

  const handleSubmit = async (values: ChangePasswordForm) => {
    setServerError(null);

    try {
      await axios.post("/user/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      toast.success("Parola a fost schimbată cu succes.");
      router.push("/my-account");
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        "A apărut o eroare la schimbarea parolei.";
      setServerError(msg);
    }
  };

  return (
    <Container className="py-4">
      <Row className="justify-content-center">
        <Col md={6}>
          <h2 className="mb-4 text-center">Schimbare parolă</h2>

          {serverError && (
            <Alert variant="danger" className="mb-3">
              {serverError}
            </Alert>
          )}

          <Formik
            initialValues={initialValues}
            validationSchema={validationSchema}
            onSubmit={handleSubmit}
          >
            {({ isSubmitting }) => (
              <FormikForm>
                <BootstrapForm.Group className="mb-3" controlId="currentPassword">
                  <BootstrapForm.Label>Parola curentă</BootstrapForm.Label>
                  <Field
                    name="currentPassword"
                    type="password"
                    className="form-control"
                  />
                  <div className="text-danger small">
                    <ErrorMessage name="currentPassword" />
                  </div>
                </BootstrapForm.Group>

                <BootstrapForm.Group className="mb-3" controlId="newPassword">
                  <BootstrapForm.Label>Parola nouă</BootstrapForm.Label>
                  <Field
                    name="newPassword"
                    type="password"
                    className="form-control"
                  />
                  <div className="text-danger small">
                    <ErrorMessage name="newPassword" />
                  </div>
                  <small className="text-muted">
                    Parola trebuie să conțină minim 8 caractere, o literă mare,
                    una mică, o cifră și un simbol.
                  </small>
                </BootstrapForm.Group>

                <BootstrapForm.Group
                  className="mb-4"
                  controlId="confirmNewPassword"
                >
                  <BootstrapForm.Label>Confirmă parola nouă</BootstrapForm.Label>
                  <Field
                    name="confirmNewPassword"
                    type="password"
                    className="form-control"
                  />
                  <div className="text-danger small">
                    <ErrorMessage name="confirmNewPassword" />
                  </div>
                </BootstrapForm.Group>

                <div className="d-flex justify-content-between">
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => router.push("/my-account")}
                  >
                    Înapoi la cont
                  </Button>

                  <Button
                    variant="primary"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Se salvează..." : "Schimbă parola"}
                  </Button>
                </div>
              </FormikForm>
            )}
          </Formik>
        </Col>
      </Row>
    </Container>
  );
};

export default ChangePasswordPage;