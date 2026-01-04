import express from "express";

import { matchedData, validationResult } from "express-validator";
import authMiddleware from "../../middleware/authMiddleware";
import {
  addSprintValidator
} from "../validators/sprintValidators";
import { Project } from "../../models/projects.model";
import { Sprint } from "../../models/sprints.model";
import { ProjectMembership } from "../../models/projectMemberships.model";
const router = express.Router();

router.post(
  "/add-sprint",
  authMiddleware,
  addSprintValidator,
  async(req:any,res:any)=>{
    const errors=validationResult(req);
    if(!errors.isEmpty()){
      return res.status(400).json({errors:errors.array()});
    }

    const{
      projectId,
      name,
      description,
      startDate,
      endDate
    }=matchedData(req,{locations:["body"]});

    const userId=Number(req.user.id);

    try{
      const project=await Project.findByPk(projectId);
      if(!project){
        return res.status(404).json({error:"Proiectul nu există."});
      }

      const isProjectCreator=Number(project.createdBy)===userId;

      const managerMembership=await ProjectMembership.findOne({
        where:{
          projectId:project.id,
          userId:userId,
          userRoleInProject:"manager"
        }
      });

      const isProjectManager=!!managerMembership;

      if(!isProjectCreator&&!isProjectManager){
        return res.status(403).json({
          error:"Doar creatorul proiectului sau un manager pot crea sprinturi."
        });
      }

      const newSprint=await Sprint.create({
        projectId,
        name,
        description,
        startDate,
        endDate,
        createdBy:userId
      });

      return res.status(201).json({
        message:"Sprint creat cu succes",
        sprint:newSprint
      });

    }catch(error:any){
      console.error("Eroare la crearea sprintului:",error);
      return res.status(500).json({error:"Eroare server la crearea sprintului."});
    }
  }
);

// TODO - VIZUALIZARE SPRINTURI IN PAGINA PROIECT
// MODIFICARE ADD-TASK PENTRU A SELECTA SPRINT ?
// FILTRARE TASKURI DUPA SPRINT IN PAGINA PROIECT

export default router;