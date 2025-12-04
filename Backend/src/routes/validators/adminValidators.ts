// validators/userValidators.ts
import { body, query } from "express-validator";

export const manageUserActivationValidator = [
  body("targetEmail")
    .exists()
    .withMessage("Email-ul utilizatorului țintă trebuie completat.")
    .bail()
    .isEmail()
    .withMessage("Email-ul utilizatorului țintă este invalid.")
    .normalizeEmail({ gmail_remove_dots: false }),
];

export const changeUserRoleValidator = [
  body("targetEmail")
    .exists()
    .withMessage("Email-ul utilizatorului țintă trebuie completat.")
    .bail()
    .isEmail()
    .withMessage("Email-ul utilizatorului țintă este invalid.")
    .normalizeEmail({ gmail_remove_dots: false }),

  body("newRole")
    .exists()
    .withMessage("Trebuie să specifici un rol nou.")
    .bail()
    .isIn(["admin", "manager", "user"])
    .withMessage("Rol invalid. Rolurile permise sunt: admin, manager, user."),
];

export const getUserByEmailValidator = [
  query("email")
    .exists()
    .withMessage("Email-ul de căutat trebuie completat.")
    .bail()
    .isEmail()
    .withMessage("Email-ul de căutat este invalid.")
    .normalizeEmail({ gmail_remove_dots: false }),
];

export const getAllProjectsValidator = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page trebuie să fie un număr întreg pozitiv.")
    .toInt(),

  query("limit")
    .optional()
    .isInt({ min: 8, max: 32 })
    .withMessage("limit trebuie să fie între 8 și 32.")
    .toInt(),

  query("creatorEmail")
    .optional()
    .isEmail()
    .withMessage("creatorEmail trebuie să fie o adresă de email validă.")
    .normalizeEmail({ gmail_remove_dots: false }),
];

