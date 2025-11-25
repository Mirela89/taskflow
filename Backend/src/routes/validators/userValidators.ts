import { body } from "express-validator";

export const confirmValidatorMiddleware = [
  body("token")
    .exists()
    .withMessage("Token-ul este necesar.")
    .bail()
    .isUUID()
    .withMessage("Format token invalid."),
];

export const changePasswordValidatorMiddleware = [
  body("currentPassword")
    .exists()
    .withMessage("Parola curentă este necesară.")
    .bail()
    .isString(),
  body("newPassword")
    .exists()
    .withMessage("Parola nouă este necesară.")
    .bail()
    .isString()
    .isStrongPassword({
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
    .withMessage(
      "Parola nouă trebuie să conțină cel puțin 8 caractere, o majusculă, o literă mică, un număr și un simbol."
    ),
];

export const updateProfileValidatorMiddleware = [
  body("firstName")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 3, max: 32 })
    .withMessage("Prenumele trebuie să aibă între 3 și 32 de caractere."),

  body("lastName")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 3, max: 32 })
    .withMessage("Numele trebuie să aibă între 3 și 32 de caractere."),
  
  /* body("email")
    .optional()
    .isEmail()
    .withMessage("Format email invalid.")
    .normalizeEmail(),
  */
];