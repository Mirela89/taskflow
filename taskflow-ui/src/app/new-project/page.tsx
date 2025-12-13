/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRouter } from "next/navigation";
import type { NextPage } from "next";
import { useEffect, useRef, useState } from "react";
import axios from "@/lib/axios";
import { useUser } from "@/contexts/UserContext";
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
interface CreateProjectForm {
  name: string;
  description: string;
  priority: "low" | "medium" | "high" | "";
  dueDate: string; // "" sau "2025-11-30"
}

const validationSchema = Yup.object().shape({
  name: Yup.string()
    .required("Numele proiectului este obligatoriu.")
    .min(3, "Minim 3 caractere.")
    .max(100, "Maxim 100 de caractere."),
  description: Yup.string()
    .required("Descrierea este obligatorie.")
    .min(10, "Minim 10 caractere.")
    .max(500, "Maxim 500 de caractere."),
  priority: Yup.mixed<"low" | "medium" | "high" | "">().oneOf(
    ["", "low", "medium", "high"],
    "Prioritatea trebuie să fie low, medium sau high."
  ),
  dueDate: Yup.string()
    .nullable()
    .test(
      "is-future-date",
      "Data limită trebuie să fie în viitor.",
      (value) => {
        if (!value) return true; // câmp opțional
        const today = new Date();
        const selected = new Date(value);
        return selected > today;
      }
    ),
});

const CreateProjectPage: NextPage = () => {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [serverError, setServerError] = useState<string | null>(null);
  const hasRedirected = useRef(false);

  useEffect(() => {
    if (userLoading) return;
    if (hasRedirected.current) return;

    if (!user) {
      hasRedirected.current = true;
      toast.info("Trebuie să fii autentificat pentru a crea proiecte.", {
        toastId: "auth-required",
      });
      router.replace("/login");
      return;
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
    return null;
  }

  const initialValues: CreateProjectForm = {
    name: "",
    description: "",
    priority: "",
    dueDate: "",
  };

  const handleSubmit = async (values: CreateProjectForm) => {
    setServerError(null);

    try {
      await axios.post("/project/new-project", {
        name: values.name,
        description: values.description,
        priority: values.priority || undefined,
        dueDate: values.dueDate || undefined,
      });

      toast.success("Proiect creat cu succes.");
      router.push("/my-projects");
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        "A apărut o eroare la crearea proiectului.";
      setServerError(msg);
    }
  };

  return (
    <Container className="py-4">
      <Row className="justify-content-center">
        <Col md={8} lg={6}>
          <h2 className="mb-4 text-center">Creează proiect nou</h2>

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
                <BootstrapForm.Group className="mb-3" controlId="name">
                  <BootstrapForm.Label>Nume proiect</BootstrapForm.Label>
                  <Field
                    name="name"
                    type="text"
                    className="form-control"
                    placeholder="Ex: TaskFlow – aplicație de management"
                  />
                  <div className="text-danger small">
                    <ErrorMessage name="name" />
                  </div>
                </BootstrapForm.Group>

                <BootstrapForm.Group className="mb-3" controlId="description">
                  <BootstrapForm.Label>Descriere</BootstrapForm.Label>
                  <Field
                    as="textarea"
                    rows={3}
                    name="description"
                    className="form-control"
                    placeholder="Scopul, obiectivele și contextul proiectului..."
                  />
                  <div className="text-danger small">
                    <ErrorMessage name="description" />
                  </div>
                </BootstrapForm.Group>

                <BootstrapForm.Group className="mb-3" controlId="priority">
                  <BootstrapForm.Label>Prioritate</BootstrapForm.Label>
                  <Field as="select" name="priority" className="form-control">
                    <option value="">Selectează...</option>
                    <option value="low">Scăzută</option>
                    <option value="medium">Mediu</option>
                    <option value="high">Ridicată</option>
                  </Field>
                  <div className="text-danger small">
                    <ErrorMessage name="priority" />
                  </div>
                </BootstrapForm.Group>

                <BootstrapForm.Group className="mb-4" controlId="dueDate">
                  <BootstrapForm.Label>
                    Data limită (opțional)
                  </BootstrapForm.Label>
                  <Field name="dueDate" type="date" className="form-control" />
                  <div className="text-danger small">
                    <ErrorMessage name="dueDate" />
                  </div>
                </BootstrapForm.Group>

                <div className="d-flex justify-content-between">
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => router.push("/my-projects")}
                  >
                    Înapoi
                  </Button>

                  <Button
                    variant="primary"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Se creează..." : "Creează proiect"}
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

export default CreateProjectPage;
