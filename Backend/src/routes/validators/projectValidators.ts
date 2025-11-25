import { body, param } from "express-validator";

export const createProjectValidator = [
  body("name")
    .exists()
    .withMessage("Numele proiectului este obligatoriu.")
    .isString()
    .isLength({ min: 3, max: 100 })
    .withMessage("Numele proiectului trebuie să aibă între 3 și 100 de caractere."),
  body("description")
    .exists()
    .withMessage("Descrierea proiectului este obligatorie.")
    .isString()
    .isLength({ min: 10, max: 500 })
    .withMessage("Descrierea proiectului trebuie să aibă între 10 și 500 de caractere."),
  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Prioritatea trebuie să fie low, medium sau high."),
  body("dueDate")
    .optional()
    .isISO8601()
    .withMessage("Data limită trebuie să fie în format valid (YYYY-MM-DD).")
    .custom((value) => {
      if (value && new Date(value) < new Date()) {
        throw new Error("Data limită trebuie să fie în viitor.");
      }
      return true;
    }),
];

export const addMemberToProjectValidator = [
  body("projectId")
    .isInt({ min: 1 })
    .withMessage("projectId trebuie să fie un număr întreg pozitiv.")
    .toInt(),

  // MODIFICARE: Se înlocuiește 'newUserId' cu 'newUserEmail' și se adaugă validare de email
  body("newUserEmail") 
    .isEmail()
    .withMessage("newUserEmail trebuie să fie un format de email valid."),

  body("newUserRole")
    .optional()
    .isIn(["member", "manager"])
    .withMessage("newUserRole trebuie să fie 'member' sau 'manager'.")
    .bail(),
];

export const projectDetailsValidator = [
  param("projectId")
    .isInt({ min: 1 })
    .withMessage("projectId trebuie să fie un număr întreg pozitiv.")
    .toInt(),
];