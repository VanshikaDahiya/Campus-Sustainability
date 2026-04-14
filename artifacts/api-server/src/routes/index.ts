import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sustainabilityRouter from "./sustainability";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sustainabilityRouter);

export default router;
