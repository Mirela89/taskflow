import { body, param } from "express-validator";

export const addCommentValidator = [
  body("taskId")
    .exists()
    .withMessage("ID-ul task-ului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul task-ului trebuie să fie un număr întreg."),
  body("content")
    .exists()
    .withMessage("Continutul comentariului este obligatoriu.")
    .isString(),
];

export const getAllCommentsValidator = [
  param("taskId")
    .exists()
    .withMessage("ID-ul comentariului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul comentariului trebuie să fie un număr întreg."),
];

export const deleteCommentValidator = [
  param("commentId")
    .exists()
    .withMessage("ID-ul comentariului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul comentariului trebuie să fie un număr întreg."),
];