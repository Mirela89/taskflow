import { body , param, query} from "express-validator";

export const addTaskValidator = [
  body("projectId")
    .exists()
    .withMessage("ID-ul proiectului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul proiectului trebuie să fie un număr întreg."),
  body("title")
    .exists()
    .withMessage("Titlul taskului este obligatoriu.")
    .isString(),
  body("description")
  .exists()
  .withMessage("Descrierea task-ului este obligatorie.")
  .isString()
  .bail(),
  body("status")
    .exists()
    .withMessage("Statusul taskului este obligatoriu.")
    .isIn(["not_started", "in_progress", "stuck", "in_testing", "finished"]),
  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Prioritatea trebuie să fie low, medium sau high."),
  body("storyPointEstimate")
  .optional()
  .isInt({ min: 1, max: 999 })
  .withMessage("Estimarea în puncte de poveste trebuie să fie un număr întreg între 1 și 999.")
  .toInt(),
  body("dueDate")
    .optional()
    .isISO8601()
    .withMessage("Data limită trebuie să fie în format valid (YYYY-MM-DD)."),
  body("assignedTo").optional().isInt().toInt(),
  body("sprintId").optional().isInt().toInt(),
];

export const assignTaskToMemberValidator = [
  body("taskId")
    .isInt({ min: 1 })
    .withMessage("taskId trebuie să fie un număr întreg pozitiv.")
    .toInt(),

  body("memberId")
    .isInt({ min: 0 })
    .withMessage("memberId trebuie să fie un număr întreg pozitiv.")
    .toInt(),
];

const taskStatuses = [
    "not_started",
    "in_progress",
    "stuck",
    "in_testing",
    "completed"
];

const taskPriorities = ["low", "medium", "high"];

export const myTasksFilterValidator = [
    query("status")
    .optional()
    .isIn(taskStatuses)
    .withMessage(`Statusul trebuie să fie unul dintre: ${taskStatuses.join(", ")}`),

    query("priority")
    .optional()
    .isIn(taskPriorities)
    .withMessage(`Prioritatea trebuie să fie una dintre: ${taskPriorities.join(", ")}`),

    query("isFavorite")
    .optional()
    .isBoolean({
        loose: true
    })
    .withMessage("isFavorite trebuie să fie boolean")
    .toBoolean(),
];

export const editTaskValidator = [
  body("title").optional().isString().isLength({ min: 1 }),
  body("description").optional().isString(),
  body("status")
    .optional()
    .isIn(["not_started", "in_progress", "stuck", "in_testing", "completed"]),
  body("priority").optional().isIn(["low", "medium", "high"]),
  body("storyPointEstimate").optional().isNumeric(),
  body("dueDate").optional().isISO8601(),
  body("assignedTo").optional().isNumeric(),
  body("sprintId").optional().isNumeric(),
];

export const taskDetailsValidator = [
  param("taskId")
    .exists()
    .withMessage("ID-ul task-ului este obligatoriu.")
    .isInt()
    .withMessage("ID-ul task-ului trebuie să fie un număr întreg."),
];