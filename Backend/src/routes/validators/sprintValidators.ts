import {body} from "express-validator";

export const addSprintValidator=[
  body("projectId")
    .isNumeric()
    .withMessage("Project ID valid este obligatoriu"),

  body("name")
    .isString()
    .notEmpty()
    .withMessage("Numele sprintului este obligatoriu"),

  body("description")
    .isString()
    .notEmpty()
    .withMessage("Descrierea este obligatorie"),

  body("startDate")
    .isISO8601()
    .toDate()
    .withMessage("Data de început validă este obligatorie")
    .custom(value=>{
      const today=new Date();
      today.setHours(0,0,0,0);

      if(value<today){
        throw new Error("Data de început nu poate fi în trecut");
      }
      return true;
    }),

  body("endDate")
    .isISO8601()
    .toDate()
    .withMessage("Data de final validă este obligatorie")
    .custom((value,{req})=>{
      const startDate=new Date(req.body.startDate);
      const now=new Date();

      if(value<=startDate){
        throw new Error("Data de final trebuie să fie strict după data de început");
      }

      if(value<=now){
        throw new Error("Data de final trebuie să fie într-un moment viitor");
      }

      return true;
    })
];
