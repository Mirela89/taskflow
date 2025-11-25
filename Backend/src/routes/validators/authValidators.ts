import { body } from "express-validator";

export const registerValidatorMiddleware = [
  body("email")
    .exists()
    .withMessage("Email-ul trebuie completat.")
    .bail()
    .isEmail()
    .withMessage("Trebuie să fie un email valid.")
    .normalizeEmail({ gmail_remove_dots: false }),

    body("lastName")
    .exists()
    .withMessage("Numele trebuie completat.")
    .bail()
    .isAlphanumeric()
    .withMessage("Doar litere și cifre sunt permise.")
    .isLength({ min: 3, max: 32 })
    .withMessage("Lungimea trebuie să fie între 3 și 32 de caractere.")
    .trim()
    .escape(),

    body("firstName")
    .exists()
    .withMessage("Prenumele trebuie completat.")
    .bail()
    .isAlphanumeric()
    .withMessage("Doar litere și cifre sunt permise.")
    .isLength({ min: 3, max: 32 })
    .withMessage("Lungimea trebuie să fie între 3 și 32 de caractere.")
    .trim()
    .escape(),

  body("password")
    .exists()
    .withMessage("Parola trebuie completată.")
    .bail()
    .isStrongPassword({
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
    .withMessage(
      "Parola trebuie să conțină cel puțin 8 caractere, o majusculă, o literă mică, un număr și un simbol."
    ),
    body("userRole")
    .optional()
    .isIn(["user", "admin", "manager"])
    .withMessage("Rolul trebuie să fie user, admin sau manager.")
    .bail(),
];

export const loginValidationMiddleware = [
  body("email")
    .exists()
    .withMessage("Email-ul trebuie completat.")
    .bail()
    .isEmail()
    .withMessage("Trebuie să fie un email valid.")
    .normalizeEmail({ gmail_remove_dots: false }),

  body("password").exists().withMessage("Parola trebuie completată."),
];

