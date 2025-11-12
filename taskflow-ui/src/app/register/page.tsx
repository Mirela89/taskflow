/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import {
  Container,
  Row,
  Col,
  Form,
  Button,
  Alert,
  Spinner,
} from "react-bootstrap";
import {
  Formik,
  Form as FormikForm,
  Field,
  ErrorMessage,
  FormikHelpers,
} from "formik";
import * as Yup from "yup";
import { useState } from "react";

interface RegisterData {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .email("Adresa de email nu este validă")
      .required("Adresa de email este necesară"),
    firstName: Yup.string()
      .min(
        3,
        "Prenumele trebuie să conțină între 3 și 32 de caractere."
      )
      .max(
        32,
        "Prenumele trebuie să conțină între 3 și 32 de caractere."
      )
      .required("Prenumele este necesar"),
    lastName: Yup.string()
      .min(
        3,
        "Numele trebuie să conțină între 3 și 32 de caractere."
      )
      .max(
        32,
        "Numele trebuie să conțină între 3 și 32 de caractere."
      )
      .required("Numele este necesar"),
    password: Yup.string()
      .min(8, "Parola trebuie să conțină cel puțin 8 caractere")
      .required("Parola este necesară"),
  });

  const initialValues: RegisterData = {
    email: "",
    firstName: "",
    lastName: "",
    password: "",
  };

  const handleSubmit = async (
    values: RegisterData,
    formikHelpers: FormikHelpers<RegisterData>
  ) => {
    setLoading(true);
    setGlobalError(null);

    try {
      await axios.post("/auth/register", {
        email: values.email,
        firstName: values.firstName,
        lastName: values.lastName,
        password: values.password,
        // userRole: "admin"
      });

      router.push("/login");
    } catch (err: any) {
      const response = err.response;

      if (response?.data?.errors && Array.isArray(response.data.errors)) {
        const fieldErrors: Array<{ path: string; msg: string }> =
          response.data.errors;

        fieldErrors.forEach(({ path, msg }) => {
          if (path === "email" || path === "firstName" || path === "lastName" || path === "password") {
            formikHelpers.setFieldError(path as keyof RegisterData, msg);
          }
        });
      } else {
        setGlobalError(response?.data?.error || "Eroare la înregistrare.");
      }
    } finally {
      setLoading(false);
      formikHelpers.setSubmitting(false);
    }
  };

  return (
    <Container
      className="d-flex justify-content-center align-items-center"
      style={{ minHeight: "70vh" }}
    >
      <Row className="w-100">
        <Col xs={12} md={6} lg={4} className="mx-auto">
          <h2 className="mb-4 text-center">Înregistrare</h2>

          {globalError && (
            <Alert
              variant="danger"
              onClose={() => setGlobalError(null)}
              dismissible
            >
              {globalError}
            </Alert>
          )}

          <Formik
            initialValues={initialValues}
            validationSchema={validationSchema}
            onSubmit={handleSubmit}
          >
            {({ isSubmitting, touched, errors }) => (
              <FormikForm noValidate>
                <Form.Group controlId="email" className="mb-3">
                  <Form.Label>Adresă de email</Form.Label>
                  <Field
                    name="email"
                    type="email"
                    as={Form.Control}
                    placeholder="email@exemplu.ro"
                    isInvalid={touched.email && !!errors.email}
                  />
                  <Form.Control.Feedback type="invalid">
                    <ErrorMessage name="email" />
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group controlId="firstName" className="mb-3">
                  <Form.Label>Prenume</Form.Label>
                  <Field
                    name="firstName"
                    type="text"
                    as={Form.Control}
                    placeholder="prenume"
                    isInvalid={touched.firstName && !!errors.firstName}
                  />
                  <Form.Control.Feedback type="invalid">
                    <ErrorMessage name="firstName" />
                  </Form.Control.Feedback>
                </Form.Group>


                <Form.Group controlId="lastName" className="mb-3">
                  <Form.Label>Nume</Form.Label>
                  <Field
                    name="lastName"
                    type="text"
                    as={Form.Control}
                    placeholder="nume"
                    isInvalid={touched.lastName && !!errors.lastName}
                  />
                  <Form.Control.Feedback type="invalid">
                    <ErrorMessage name="lastName" />
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group controlId="password" className="mb-3">
                  <Form.Label>Parolă</Form.Label>
                  <Field
                    name="password"
                    type="password"
                    as={Form.Control}
                    placeholder="parolă"
                    isInvalid={touched.password && !!errors.password}
                  />
                  <Form.Control.Feedback type="invalid">
                    <ErrorMessage name="password" />
                  </Form.Control.Feedback>
                </Form.Group>

                <div className="d-grid">
                  <Button
                    variant="primary"
                    type="submit"
                    disabled={isSubmitting || loading}
                  >
                    {loading ? (
                      <>
                        <Spinner
                          as="span"
                          animation="border"
                          size="sm"
                          role="status"
                          aria-hidden="true"
                          className="me-2"
                        />
                        Se înregistrează…
                      </>
                    ) : (
                      "Înregistrare"
                    )}
                  </Button>
                </div>
              </FormikForm>
            )}
          </Formik>
        </Col>
      </Row>
    </Container>
  );
}
